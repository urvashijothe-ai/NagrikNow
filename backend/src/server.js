const express = require('express');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const fs = require('fs');

const { readCollection, writeCollectionSync, UPLOAD_DIR, ensureDirs } = require('./db');
const { seedIfNeeded } = require('./seed');
const { signToken, optionalAuth, requireAuth, requireRole } = require('./auth');
const {
  CATEGORIES,
  COMPLAINT_STATUSES,
  ISSUE_TYPES,
  clampScore,
  enrichFacility,
  computeBadges,
  sanitizeUser,
  generateId,
} = require('./utils');
const { answerQuery } = require('./assistant');

ensureDirs();
seedIfNeeded(false);

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use('/uploads', express.static(UPLOAD_DIR));

// Safe image upload config (max 4MB, images only)
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ? ext : '.png';
    cb(null, `issue-${Date.now()}-${Math.random().toString(36).slice(2, 7)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed.'));
    }
  },
});

// Helpers to append notifications & activities
function pushNotification(userId, title, message, type = 'info') {
  const notifications = readCollection('notifications', []);
  notifications.unshift({
    id: generateId('NTF'),
    userId,
    title,
    message,
    type,
    read: false,
    createdAt: new Date().toISOString(),
  });
  writeCollectionSync('notifications', notifications.slice(0, 200));
}

function pushActivity({ userId, userName, role, type, message, facilityId = null }) {
  const activities = readCollection('activities', []);
  activities.unshift({
    id: generateId('ACT'),
    userId,
    userName,
    role,
    type,
    message,
    facilityId,
    createdAt: new Date().toISOString(),
  });
  writeCollectionSync('activities', activities.slice(0, 200));
}

function canOperatorManageFacility(user, facility) {
  if (!user || !facility) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'operator') {
    const assigned = Array.isArray(user.assignedFacilityIds) ? user.assignedFacilityIds : [];
    return facility.assignedOperatorId === user.id || assigned.includes(facility.id);
  }
  return false;
}

// ---------- HEALTH & META ----------
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'NagrikNow API',
    timestamp: new Date().toISOString(),
    storage: 'local-json',
    demoMode: true,
  });
});

app.get('/api/meta/constants', (_req, res) => {
  res.json({
    categories: CATEGORIES,
    cities: ['Indore', 'Ujjain'],
    complaintStatuses: COMPLAINT_STATUSES,
    issueTypes: ISSUE_TYPES,
  });
});

app.get('/api/meta/stats', (_req, res) => {
  const facilities = readCollection('facilities', []).map((f) => enrichFacility(f));
  const complaints = readCollection('complaints', []);
  const verifications = readCollection('verifications', []);
  const users = readCollection('users', []);

  const avgHealthScore =
    facilities.length > 0
      ? Math.round(facilities.reduce((sum, f) => sum + f.healthScore, 0) / facilities.length)
      : 0;

  const categoryCounts = {};
  CATEGORIES.forEach((c) => { categoryCounts[c] = 0; });
  facilities.forEach((f) => {
    categoryCounts[f.category] = (categoryCounts[f.category] || 0) + 1;
  });

  const freshnessCounts = { recent: 0, due: 0, outdated: 0 };
  facilities.forEach((f) => {
    freshnessCounts[f.freshness.status] = (freshnessCounts[f.freshness.status] || 0) + 1;
  });

  res.json({
    isDemo: true,
    totalFacilities: facilities.length,
    openFacilities: facilities.filter((f) => f.status === 'open').length,
    citiesCovered: new Set(facilities.map((f) => f.city)).size,
    categoriesCount: CATEGORIES.length,
    avgHealthScore,
    totalVerifications: verifications.length,
    totalComplaints: complaints.length,
    resolvedComplaints: complaints.filter((c) => c.status === 'Resolved').length,
    totalCitizens: users.filter((u) => u.role === 'citizen').length,
    categoryCounts,
    freshnessCounts,
    cityCounts: {
      Indore: facilities.filter((f) => f.city === 'Indore').length,
      Ujjain: facilities.filter((f) => f.city === 'Ujjain').length,
    },
  });
});

// ---------- AUTH ----------
app.post('/api/auth/register', (req, res) => {
  const { name, email, password, city = 'Indore', phone = '' } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const users = readCollection('users', []);
  if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  // Strictly enforce citizen role for public signup
  const newUser = {
    id: generateId('usr-cit'),
    name: String(name).trim(),
    email: normalizedEmail,
    passwordHash: bcrypt.hashSync(String(password), 10),
    role: 'citizen',
    city: ['Indore', 'Ujjain'].includes(city) ? city : 'Indore',
    phone: String(phone || '').trim(),
    points: 0,
    savedFacilities: [],
    assignedFacilityIds: [],
    createdAt: new Date().toISOString(),
  };

  users.push(newUser);
  writeCollectionSync('users', users);
  pushNotification(
    newUser.id,
    'Welcome to NagrikNow!',
    'Explore public facilities, verify conditions via QR, and report civic issues to earn points.',
    'info'
  );
  pushActivity({
    userId: newUser.id,
    userName: newUser.name,
    role: 'citizen',
    type: 'signup',
    message: `Joined NagrikNow as a citizen in ${newUser.city}`,
  });

  const token = signToken(newUser);
  res.status(201).json({ token, user: sanitizeUser(newUser) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const users = readCollection('users', []);
  const user = users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (!user || !bcrypt.compareSync(String(password), user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  const token = signToken(user);
  res.json({ token, user: sanitizeUser(user) });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

app.put('/api/auth/profile', requireAuth, (req, res) => {
  const { name, city, phone } = req.body || {};
  const users = readCollection('users', []);
  const idx = users.findIndex((u) => u.id === req.user.id);
  if (idx === -1) return res.status(404).json({ error: 'User not found.' });
  if (name && String(name).trim()) users[idx].name = String(name).trim();
  if (city && ['Indore', 'Ujjain'].includes(city)) users[idx].city = city;
  if (phone !== undefined) users[idx].phone = String(phone).trim();
  writeCollectionSync('users', users);
  res.json({ user: sanitizeUser(users[idx]) });
});

// ---------- FACILITIES ----------
app.get('/api/facilities', optionalAuth, (req, res) => {
  const { city, category, search, status, freshness, climate, minScore, sort = 'health', lat, lng } = req.query;
  const userLat = lat !== undefined && lat !== '' ? Number(lat) : null;
  const userLng = lng !== undefined && lng !== '' ? Number(lng) : null;

  let list = readCollection('facilities', []).map((f) => enrichFacility(f, { lat: userLat, lng: userLng }));

  if (city && city !== 'All') {
    list = list.filter((f) => f.city.toLowerCase() === String(city).toLowerCase());
  }
  if (category && category !== 'All') {
    list = list.filter((f) => f.category === String(category));
  }
  if (status && status !== 'All') {
    list = list.filter((f) => f.status === String(status));
  }
  if (freshness && freshness !== 'All') {
    list = list.filter((f) => f.freshness.status === String(freshness));
  }
  if (climate && climate !== 'All') {
    list = list.filter((f) => Array.isArray(f.climateModes) && f.climateModes.includes(String(climate)));
  }
  if (minScore) {
    const min = Number(minScore);
    if (!Number.isNaN(min)) list = list.filter((f) => f.healthScore >= min);
  }
  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    list = list.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        (f.nameHi && f.nameHi.toLowerCase().includes(q)) ||
        f.category.toLowerCase().includes(q) ||
        f.address.toLowerCase().includes(q) ||
        f.city.toLowerCase().includes(q) ||
        (f.zone && f.zone.toLowerCase().includes(q)) ||
        (f.amenities || []).some((a) => a.toLowerCase().includes(q))
    );
  }

  if (sort === 'distance' && userLat !== null && userLng !== null) {
    list.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
  } else if (sort === 'recent') {
    list.sort((a, b) => new Date(b.lastVerifiedAt || 0) - new Date(a.lastVerifiedAt || 0));
  } else if (sort === 'name') {
    list.sort((a, b) => a.name.localeCompare(b.name));
  } else {
    list.sort((a, b) => b.healthScore - a.healthScore);
  }

  const savedSet = new Set(req.user?.savedFacilities || []);
  res.json({
    isDemo: true,
    count: list.length,
    facilities: list.map((f) => ({ ...f, isSaved: savedSet.has(f.id) })),
  });
});

app.get('/api/facilities/:id', optionalAuth, (req, res) => {
  const facilities = readCollection('facilities', []);
  const facility = facilities.find((f) => f.id === req.params.id || f.qrCode === req.params.id);
  if (!facility) return res.status(404).json({ error: 'Facility not found.' });

  const verifications = readCollection('verifications', []).filter((v) => v.facilityId === facility.id);
  const complaints = readCollection('complaints', [])
    .filter((c) => c.facilityId === facility.id)
    .map(({ userId, ...pub }) => pub);
  const maintenance = readCollection('maintenance', []).filter((m) => m.facilityId === facility.id);
  const users = readCollection('users', []);
  const operator = users.find((u) => u.id === facility.assignedOperatorId);

  const enriched = enrichFacility(facility);
  const isSaved = req.user ? (req.user.savedFacilities || []).includes(facility.id) : false;

  res.json({
    facility: {
      ...enriched,
      isSaved,
      operatorName: operator ? operator.name : 'Unassigned',
    },
    verifications: verifications.slice(0, 15),
    complaints: complaints.slice(0, 10),
    maintenance: maintenance.slice(0, 10),
  });
});

app.post('/api/facilities/:id/reviews', requireAuth, (req, res) => {
  const { rating, comment } = req.body || {};
  const rNum = Number(rating);
  if (Number.isNaN(rNum) || rNum < 1 || rNum > 5 || !comment || !String(comment).trim()) {
    return res.status(400).json({ error: 'Please provide a rating (1-5) and a comment.' });
  }
  const facilities = readCollection('facilities', []);
  const idx = facilities.findIndex((f) => f.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Facility not found.' });

  const review = {
    id: generateId('rev'),
    userId: req.user.id,
    userName: req.user.name,
    rating: Math.round(rNum),
    comment: String(comment).trim(),
    createdAt: new Date().toISOString(),
  };

  facilities[idx].reviews = [review, ...(facilities[idx].reviews || [])];
  facilities[idx].updatedAt = new Date().toISOString();
  writeCollectionSync('facilities', facilities);

  pushActivity({
    userId: req.user.id,
    userName: req.user.name,
    role: req.user.role,
    type: 'review',
    message: `Reviewed ${facilities[idx].name} (${review.rating}/5)`,
    facilityId: facilities[idx].id,
  });

  res.status(201).json({ review, facility: enrichFacility(facilities[idx]) });
});

app.post('/api/facilities/:id/save', requireAuth, (req, res) => {
  const facilities = readCollection('facilities', []);
  const facility = facilities.find((f) => f.id === req.params.id);
  if (!facility) return res.status(404).json({ error: 'Facility not found.' });

  const users = readCollection('users', []);
  const idx = users.findIndex((u) => u.id === req.user.id);
  if (idx === -1) return res.status(404).json({ error: 'User not found.' });

  const saved = new Set(users[idx].savedFacilities || []);
  let isSaved;
  if (saved.has(facility.id)) {
    saved.delete(facility.id);
    isSaved = false;
  } else {
    saved.add(facility.id);
    isSaved = true;
  }
  users[idx].savedFacilities = Array.from(saved);
  writeCollectionSync('users', users);

  res.json({ isSaved, savedFacilities: users[idx].savedFacilities });
});

// ---------- NEEDNOW (RULE-BASED FINDER) ----------
const NEED_RULES = {
  water: {
    label: 'Drinking Water',
    categories: ['Drinking Water Points', 'Cooling Centres'],
    keywords: ['water', 'ro', 'chilled', 'hydration', 'ors'],
  },
  toilet: {
    label: 'Clean Public Toilet',
    categories: ['Public Toilets'],
    keywords: ['soap', 'handwash', 'washroom', 'sanitary', 'clean'],
  },
  accessible: {
    label: 'Wheelchair-Accessible Place',
    categories: ['Wheelchair Accessible Facilities'],
    minAccessibility: 76,
    keywords: ['ramp', 'wheelchair', 'tactile', 'braille', 'elevator', 'step-free'],
  },
  shade: {
    label: 'Shaded Resting Place',
    categories: ['Public Resting Spaces', 'Parks and Green Spaces', 'Cooling Centres'],
    keywords: ['shade', 'canopy', 'bench', 'tree', 'gazebo', 'fan'],
  },
  cooling: {
    label: 'Cooling Centre',
    categories: ['Cooling Centres', 'Parks and Green Spaces', 'Public Resting Spaces'],
    keywords: ['cool', 'mist', 'ors', 'desert cooler', 'water'],
  },
  rain: {
    label: 'Safe Shelter During Rain',
    categories: ['Public Shelters', 'Bus Shelters', 'Public Help Points'],
    keywords: ['rainproof', 'covered', 'roof', 'shelter', 'seating'],
  },
  charging: {
    label: 'Public Charging Point',
    categories: ['Public Charging Points', 'Bus Shelters'],
    keywords: ['usb', 'charging', 'solar', 'socket'],
  },
};

app.get('/api/neednow', optionalAuth, (req, res) => {
  const { need = 'water', city = 'All', lat, lng } = req.query;
  const rule = NEED_RULES[need] || NEED_RULES.water;
  const userLat = lat !== undefined && lat !== '' ? Number(lat) : null;
  const userLng = lng !== undefined && lng !== '' ? Number(lng) : null;

  let list = readCollection('facilities', []).map((f) => enrichFacility(f, { lat: userLat, lng: userLng }));
  if (city && city !== 'All') {
    list = list.filter((f) => f.city.toLowerCase() === String(city).toLowerCase());
  }

  const scored = list
    .map((f) => {
      let matchScore = 0;
      const reasons = [];

      if (rule.categories.includes(f.category)) {
        matchScore += 50;
        reasons.push(`Matches ${f.category}`);
      }
      if (rule.minAccessibility && f.accessibilityScore >= rule.minAccessibility) {
        matchScore += 30;
        reasons.push(`High accessibility (${f.accessibilityScore}/100)`);
      }
      const textBlob = [...(f.amenities || []), ...(f.accessibilityFeatures || []), f.description || '']
        .join(' ')
        .toLowerCase();
      const hits = (rule.keywords || []).filter((k) => textBlob.includes(k));
      if (hits.length > 0) {
        matchScore += Math.min(20, hits.length * 6);
        reasons.push(`Features: ${hits.slice(0, 2).join(', ')}`);
      }
      if (matchScore === 0) return null;

      if (f.status === 'open') {
        matchScore += 18;
        reasons.push('Currently open');
      } else if (f.status === 'maintenance') {
        matchScore -= 12;
        reasons.push('Under maintenance');
      } else {
        matchScore -= 25;
        reasons.push('Currently closed');
      }

      if (f.freshness.status === 'recent') {
        matchScore += 10;
        reasons.push('Recently verified');
      } else if (f.freshness.status === 'outdated') {
        matchScore -= 6;
        reasons.push('Outdated verification');
      }

      matchScore += Math.round(f.healthScore * 0.15);

      if (f.distanceKm !== null) {
        matchScore += Math.max(0, 15 - f.distanceKm * 1.5);
        reasons.push(`${f.distanceKm} km away`);
      }

      return { ...f, matchScore: Math.round(matchScore), matchReasons: reasons };
    })
    .filter(Boolean)
    .sort((a, b) => b.matchScore - a.matchScore);

  res.json({
    engine: 'rule-based-fallback',
    need,
    label: rule.label,
    city,
    isDemo: true,
    results: scored,
  });
});

// ---------- CLIMATE RESILIENCE ----------
const CITY_COORDS = {
  Indore: { lat: 22.7196, lng: 75.8577 },
  Ujjain: { lat: 23.1765, lng: 75.7885 },
};

const DEMO_WEATHER = {
  Indore: {
    temperatureC: 31.4,
    humidityPct: 38,
    windKmh: 11.2,
    condition: 'Clear & Warm (Demo Fallback)',
    conditionHi: 'साफ़ और हल्की गर्मी (डेमो फ़ॉलबैक)',
    source: 'demo-fallback',
    isLive: false,
    note: 'Live Open-Meteo weather service was unavailable. Showing illustrative demo weather conditions.',
  },
  Ujjain: {
    temperatureC: 30.8,
    humidityPct: 40,
    windKmh: 9.8,
    condition: 'Sunny & Mild Breeze (Demo Fallback)',
    conditionHi: 'धूप और हल्की हवा (डेमो फ़ॉलबैक)',
    source: 'demo-fallback',
    isLive: false,
    note: 'Live Open-Meteo weather service was unavailable. Showing illustrative demo weather conditions.',
  },
};

function weatherCodeLabel(code) {
  if (code === 0) return { en: 'Clear Sky', hi: 'साफ़ आसमान' };
  if (code >= 1 && code <= 3) return { en: 'Partly Cloudy', hi: 'आंशिक बादल' };
  if (code >= 45 && code <= 48) return { en: 'Fog / Mist', hi: 'कोहरा / धुंध' };
  if (code >= 51 && code <= 67) return { en: 'Light to Moderate Rain', hi: 'हल्की से मध्यम बारिश' };
  if (code >= 80 && code <= 82) return { en: 'Rain Showers', hi: 'बारिश की बौछारें' };
  if (code >= 95) return { en: 'Thunderstorm', hi: 'आंधी-तूफ़ान' };
  return { en: 'Fair Weather', hi: 'सामान्य मौसम' };
}

app.get('/api/climate/weather', async (req, res) => {
  const city = req.query.city === 'Ujjain' ? 'Ujjain' : 'Indore';
  const coords = CITY_COORDS[city];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lng}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=Asia%2FKolkata`;
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!response.ok) throw new Error('Weather API status ' + response.status);
    const data = await response.json();
    const cur = data.current || {};
    const label = weatherCodeLabel(cur.weather_code ?? 0);
    return res.json({
      city,
      temperatureC: cur.temperature_2m,
      humidityPct: cur.relative_humidity_2m,
      windKmh: cur.wind_speed_10m,
      condition: label.en,
      conditionHi: label.hi,
      source: 'open-meteo',
      isLive: true,
      observedAt: cur.time || new Date().toISOString(),
      note: 'Live data fetched from Open-Meteo (free, no API key required).',
    });
  } catch {
    clearTimeout(timeout);
    return res.json({ city, ...DEMO_WEATHER[city], observedAt: new Date().toISOString() });
  }
});

app.get('/api/climate/recommendations', (req, res) => {
  const mode = ['heat', 'rain', 'green'].includes(req.query.mode) ? req.query.mode : 'heat';
  const city = req.query.city || 'All';

  let list = readCollection('facilities', []).map((f) => enrichFacility(f));
  if (city !== 'All') {
    list = list.filter((f) => f.city.toLowerCase() === String(city).toLowerCase());
  }

  const modeCategories = {
    heat: ['Cooling Centres', 'Drinking Water Points', 'Public Resting Spaces', 'Parks and Green Spaces'],
    rain: ['Public Shelters', 'Bus Shelters', 'Public Help Points'],
    green: ['Parks and Green Spaces', 'Public Charging Points', 'Cooling Centres'],
  };

  const recommended = list
    .filter(
      (f) =>
        (Array.isArray(f.climateModes) && f.climateModes.includes(mode)) ||
        modeCategories[mode].includes(f.category)
    )
    .sort((a, b) => (a.status === 'open' ? -1 : 1) - (b.status === 'open' ? -1 : 1) || b.healthScore - a.healthScore);

  const complaints = readCollection('complaints', []);
  const waterloggingReports =
    mode === 'rain'
      ? complaints
          .filter((c) => c.issueType === 'Waterlogging' && (city === 'All' || c.city === city))
          .map(({ userId, ...pub }) => pub)
      : [];

  res.json({
    mode,
    city,
    isDemo: true,
    count: recommended.length,
    facilities: recommended,
    waterloggingReports,
  });
});

// ---------- QR VERIFICATION ----------
app.get('/api/qr/:code', (req, res) => {
  const code = String(req.params.code).trim().toUpperCase();
  const facilities = readCollection('facilities', []);
  const facility = facilities.find(
    (f) => f.qrCode.toUpperCase() === code || f.id.toUpperCase() === code
  );
  if (!facility) {
    return res.status(404).json({ error: 'No facility found for this QR code.' });
  }
  const verifications = readCollection('verifications', []).filter((v) => v.facilityId === facility.id);
  res.json({ facility: enrichFacility(facility), history: verifications.slice(0, 10) });
});

app.get('/api/verifications/my', requireAuth, (req, res) => {
  const list = readCollection('verifications', []).filter((v) => v.userId === req.user.id);
  res.json({ verifications: list });
});

app.post('/api/verifications', requireAuth, (req, res) => {
  const {
    qrCode,
    facilityId,
    statusObserved = 'open',
    cleanlinessScore,
    functionalityScore,
    accessibilityScore,
    notes = '',
  } = req.body || {};

  const facilities = readCollection('facilities', []);
  const idx = facilities.findIndex(
    (f) =>
      (facilityId && f.id === facilityId) ||
      (qrCode && f.qrCode.toUpperCase() === String(qrCode).trim().toUpperCase())
  );
  if (idx === -1) {
    return res.status(404).json({ error: 'Facility not found for verification.' });
  }
  const facility = facilities[idx];

  // Duplicate verification protection: 1 verification per user per facility within 24 hours
  const verifications = readCollection('verifications', []);
  const oneDayMs = 24 * 60 * 60 * 1000;
  const recentDup = verifications.find(
    (v) =>
      v.facilityId === facility.id &&
      v.userId === req.user.id &&
      Date.now() - new Date(v.createdAt).getTime() < oneDayMs
  );
  if (recentDup) {
    return res.status(409).json({
      error: 'Duplicate verification blocked: You have already verified this facility within the last 24 hours.',
      lastVerifiedAt: recentDup.createdAt,
    });
  }

  const cScore = clampScore(cleanlinessScore ?? facility.cleanlinessScore);
  const fScore = clampScore(functionalityScore ?? facility.functionalityScore);
  const aScore = clampScore(accessibilityScore ?? facility.accessibilityScore);
  const validStatus = ['open', 'closed', 'maintenance'].includes(statusObserved) ? statusObserved : facility.status;

  const record = {
    id: generateId('VER'),
    facilityId: facility.id,
    facilityName: facility.name,
    qrCode: facility.qrCode,
    city: facility.city,
    userId: req.user.id,
    userName: req.user.name,
    statusObserved: validStatus,
    cleanlinessScore: cScore,
    functionalityScore: fScore,
    accessibilityScore: aScore,
    notes: String(notes || '').trim(),
    pointsAwarded: 15,
    createdAt: new Date().toISOString(),
  };

  verifications.unshift(record);
  writeCollectionSync('verifications', verifications);

  // Smoothly blend citizen observation with existing score (weighted 40% new, 60% prior)
  facilities[idx].cleanlinessScore = Math.round(facility.cleanlinessScore * 0.6 + cScore * 0.4);
  facilities[idx].functionalityScore = Math.round(facility.functionalityScore * 0.6 + fScore * 0.4);
  facilities[idx].accessibilityScore = Math.round(facility.accessibilityScore * 0.6 + aScore * 0.4);
  facilities[idx].status = validStatus;
  facilities[idx].lastVerifiedAt = record.createdAt;
  facilities[idx].verifiedByCount = (facility.verifiedByCount || 0) + 1;
  facilities[idx].updatedAt = record.createdAt;
  writeCollectionSync('facilities', facilities);

  // Award reward points
  const users = readCollection('users', []);
  const uIdx = users.findIndex((u) => u.id === req.user.id);
  let newPoints = req.user.points || 0;
  if (uIdx !== -1) {
    users[uIdx].points = (users[uIdx].points || 0) + 15;
    newPoints = users[uIdx].points;
    writeCollectionSync('users', users);
  }

  pushNotification(
    req.user.id,
    '+15 Reward Points Earned',
    `Verified ${facility.name} (${facility.qrCode}). Thanks for keeping NagrikNow accurate!`,
    'reward'
  );
  pushActivity({
    userId: req.user.id,
    userName: req.user.name,
    role: req.user.role,
    type: 'verification',
    message: `Verified ${facility.name} via QR ${facility.qrCode} (+15 pts)`,
    facilityId: facility.id,
  });

  res.status(201).json({
    verification: record,
    facility: enrichFacility(facilities[idx]),
    points: newPoints,
  });
});

// ---------- COMPLAINTS ----------
app.post('/api/complaints', requireAuth, upload.single('image'), (req, res) => {
  const { facilityId, issueType, description, priority = 'Medium' } = req.body || {};
  if (!facilityId || !issueType || !description || !String(description).trim()) {
    return res.status(400).json({ error: 'Facility, issue type, and description are required.' });
  }
  const facilities = readCollection('facilities', []);
  const facility = facilities.find((f) => f.id === facilityId);
  if (!facility) return res.status(404).json({ error: 'Selected facility not found.' });

  const now = new Date().toISOString();
  const complaint = {
    id: generateId('CMP'),
    facilityId: facility.id,
    facilityName: facility.name,
    city: facility.city,
    userId: req.user.id,
    userName: req.user.name,
    issueType: String(issueType),
    description: String(description).trim(),
    imageUrl: req.file ? `/uploads/${req.file.filename}` : null,
    status: 'Submitted',
    priority: ['Low', 'Medium', 'High'].includes(priority) ? priority : 'Medium',
    assignedOperatorId: facility.assignedOperatorId || null,
    statusHistory: [
      { status: 'Submitted', note: 'Issue reported by citizen.', at: now, by: req.user.name },
    ],
    createdAt: now,
    updatedAt: now,
  };

  const complaints = readCollection('complaints', []);
  complaints.unshift(complaint);
  writeCollectionSync('complaints', complaints);

  // Award +10 points for civic reporting
  const users = readCollection('users', []);
  const uIdx = users.findIndex((u) => u.id === req.user.id);
  let newPoints = req.user.points || 0;
  if (uIdx !== -1) {
    users[uIdx].points = (users[uIdx].points || 0) + 10;
    newPoints = users[uIdx].points;
    writeCollectionSync('users', users);
  }

  pushNotification(
    req.user.id,
    `Complaint ${complaint.id} Submitted`,
    `Reported "${complaint.issueType}" at ${facility.name}. (+10 pts)`,
    'status'
  );
  if (facility.assignedOperatorId) {
    pushNotification(
      facility.assignedOperatorId,
      `New Issue: ${facility.name}`,
      `${req.user.name} reported "${complaint.issueType}" (${complaint.id}).`,
      'alert'
    );
  }
  pushActivity({
    userId: req.user.id,
    userName: req.user.name,
    role: req.user.role,
    type: 'complaint',
    message: `Reported ${complaint.issueType} at ${facility.name} (${facility.city})`,
    facilityId: facility.id,
  });

  res.status(201).json({ complaint, points: newPoints });
});

app.get('/api/complaints/my', requireAuth, (req, res) => {
  const complaints = readCollection('complaints', []).filter((c) => c.userId === req.user.id);
  res.json({ complaints });
});

app.get('/api/complaints', requireRole('operator', 'admin'), (req, res) => {
  let complaints = readCollection('complaints', []);
  if (req.user.role === 'operator') {
    const facilities = readCollection('facilities', []);
    const assignedSet = new Set(
      facilities.filter((f) => canOperatorManageFacility(req.user, f)).map((f) => f.id)
    );
    complaints = complaints.filter((c) => assignedSet.has(c.facilityId) || c.assignedOperatorId === req.user.id);
  }
  res.json({ complaints });
});

app.patch('/api/complaints/:id/status', requireRole('operator', 'admin'), (req, res) => {
  const { status, note = '' } = req.body || {};
  if (!COMPLAINT_STATUSES.includes(status)) {
    return res.status(400).json({ error: `Invalid status. Allowed: ${COMPLAINT_STATUSES.join(', ')}` });
  }
  const complaints = readCollection('complaints', []);
  const idx = complaints.findIndex((c) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Complaint not found.' });

  const complaint = complaints[idx];
  const facilities = readCollection('facilities', []);
  const facility = facilities.find((f) => f.id === complaint.facilityId);
  if (req.user.role === 'operator' && !canOperatorManageFacility(req.user, facility)) {
    return res.status(403).json({ error: 'You can only update complaints for facilities assigned to you.' });
  }

  const now = new Date().toISOString();
  complaint.status = status;
  complaint.updatedAt = now;
  complaint.statusHistory = [
    ...(complaint.statusHistory || []),
    {
      status,
      note: String(note || `Status changed to ${status}.`).trim(),
      at: now,
      by: req.user.name,
    },
  ];
  complaints[idx] = complaint;
  writeCollectionSync('complaints', complaints);

  pushNotification(
    complaint.userId,
    `Complaint ${complaint.id} is now ${status}`,
    `${complaint.facilityName}: ${note || `Status updated by ${req.user.name}.`}`,
    'status'
  );
  pushActivity({
    userId: req.user.id,
    userName: req.user.name,
    role: req.user.role,
    type: 'complaint-update',
    message: `Updated complaint ${complaint.id} (${complaint.facilityName}) to ${status}`,
    facilityId: complaint.facilityId,
  });

  res.json({ complaint });
});

// ---------- CITIZEN DASHBOARD ----------
app.get('/api/citizen/dashboard', requireAuth, (req, res) => {
  const facilities = readCollection('facilities', []).map((f) => enrichFacility(f));
  const savedSet = new Set(req.user.savedFacilities || []);
  const savedFacilities = facilities.filter((f) => savedSet.has(f.id));
  const complaints = readCollection('complaints', []).filter((c) => c.userId === req.user.id);
  const verifications = readCollection('verifications', []).filter((v) => v.userId === req.user.id);
  const notifications = readCollection('notifications', []).filter((n) => n.userId === req.user.id);
  const activities = readCollection('activities', []).filter((a) => a.userId === req.user.id);

  const points = req.user.points || 0;
  const badges = computeBadges(points, verifications.length, complaints.length);

  res.json({
    profile: sanitizeUser(req.user),
    savedFacilities,
    complaints,
    verifications,
    points,
    badges,
    notifications,
    unreadCount: notifications.filter((n) => !n.read).length,
    activities,
  });
});

app.patch('/api/notifications/:id/read', requireAuth, (req, res) => {
  const notifications = readCollection('notifications', []);
  const idx = notifications.findIndex((n) => n.id === req.params.id && n.userId === req.user.id);
  if (idx === -1) return res.status(404).json({ error: 'Notification not found.' });
  notifications[idx].read = true;
  writeCollectionSync('notifications', notifications);
  res.json({ notification: notifications[idx] });
});

app.patch('/api/notifications/read-all', requireAuth, (req, res) => {
  const notifications = readCollection('notifications', []);
  notifications.forEach((n) => {
    if (n.userId === req.user.id) n.read = true;
  });
  writeCollectionSync('notifications', notifications);
  res.json({ ok: true });
});

// ---------- OPERATOR PANEL ----------
app.get('/api/operator/dashboard', requireRole('operator', 'admin'), (req, res) => {
  const allFacilities = readCollection('facilities', []);
  const assignedFacilities =
    req.user.role === 'admin'
      ? allFacilities
      : allFacilities.filter((f) => canOperatorManageFacility(req.user, f));
  const assignedIds = new Set(assignedFacilities.map((f) => f.id));

  const complaints = readCollection('complaints', []).filter((c) => assignedIds.has(c.facilityId));
  const maintenance = readCollection('maintenance', []).filter((m) => assignedIds.has(m.facilityId));
  const verifications = readCollection('verifications', []).filter((v) => assignedIds.has(v.facilityId));

  res.json({
    operator: sanitizeUser(req.user),
    facilities: assignedFacilities.map((f) => enrichFacility(f)),
    complaints,
    maintenance,
    verifications: verifications.slice(0, 30),
    stats: {
      assignedCount: assignedFacilities.length,
      openCount: assignedFacilities.filter((f) => f.status === 'open').length,
      maintenanceCount: assignedFacilities.filter((f) => f.status === 'maintenance').length,
      pendingComplaints: complaints.filter((c) => !['Resolved', 'Rejected'].includes(c.status)).length,
      pendingMaintenance: maintenance.filter((m) => m.status !== 'Completed').length,
    },
  });
});

app.patch('/api/operator/facilities/:id', requireRole('operator', 'admin'), (req, res) => {
  const facilities = readCollection('facilities', []);
  const idx = facilities.findIndex((f) => f.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Facility not found.' });
  if (!canOperatorManageFacility(req.user, facilities[idx])) {
    return res.status(403).json({ error: 'Access denied: facility is not assigned to you.' });
  }

  const { status, cleanlinessScore, functionalityScore, accessibilityScore, maintenanceScore, openingHours } = req.body || {};
  if (status && ['open', 'closed', 'maintenance'].includes(status)) facilities[idx].status = status;
  if (cleanlinessScore !== undefined) facilities[idx].cleanlinessScore = clampScore(cleanlinessScore);
  if (functionalityScore !== undefined) facilities[idx].functionalityScore = clampScore(functionalityScore);
  if (accessibilityScore !== undefined) facilities[idx].accessibilityScore = clampScore(accessibilityScore);
  if (maintenanceScore !== undefined) facilities[idx].maintenanceScore = clampScore(maintenanceScore);
  if (openingHours !== undefined) facilities[idx].openingHours = String(openingHours).trim();
  facilities[idx].updatedAt = new Date().toISOString();
  writeCollectionSync('facilities', facilities);

  pushActivity({
    userId: req.user.id,
    userName: req.user.name,
    role: req.user.role,
    type: 'facility-update',
    message: `Updated status/condition of ${facilities[idx].name} (${facilities[idx].status})`,
    facilityId: facilities[idx].id,
  });

  res.json({ facility: enrichFacility(facilities[idx]) });
});

app.post('/api/operator/maintenance', requireRole('operator', 'admin'), (req, res) => {
  const { facilityId, title, priority = 'Medium', dueDate, notes = '' } = req.body || {};
  if (!facilityId || !title) {
    return res.status(400).json({ error: 'Facility and title are required.' });
  }
  const facilities = readCollection('facilities', []);
  const facility = facilities.find((f) => f.id === facilityId);
  if (!facility) return res.status(404).json({ error: 'Facility not found.' });
  if (!canOperatorManageFacility(req.user, facility)) {
    return res.status(403).json({ error: 'You can only create maintenance logs for your assigned facilities.' });
  }
  const now = new Date().toISOString();
  const record = {
    id: generateId('MNT'),
    facilityId: facility.id,
    facilityName: facility.name,
    city: facility.city,
    assignedOperatorId: facility.assignedOperatorId || req.user.id,
    title: String(title).trim(),
    status: 'Pending',
    priority: ['Low', 'Medium', 'High'].includes(priority) ? priority : 'Medium',
    notes: String(notes || '').trim(),
    dueDate: dueDate || new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
    createdAt: now,
    updatedAt: now,
  };
  const maintenance = readCollection('maintenance', []);
  maintenance.unshift(record);
  writeCollectionSync('maintenance', maintenance);

  pushActivity({
    userId: req.user.id,
    userName: req.user.name,
    role: req.user.role,
    type: 'maintenance',
    message: `Scheduled maintenance "${record.title}" for ${facility.name}`,
    facilityId: facility.id,
  });

  res.status(201).json({ maintenance: record });
});

app.patch('/api/operator/maintenance/:id', requireRole('operator', 'admin'), (req, res) => {
  const maintenance = readCollection('maintenance', []);
  const idx = maintenance.findIndex((m) => m.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Maintenance task not found.' });

  const facilities = readCollection('facilities', []);
  const facility = facilities.find((f) => f.id === maintenance[idx].facilityId);
  if (req.user.role === 'operator' && !canOperatorManageFacility(req.user, facility)) {
    return res.status(403).json({ error: 'Access denied to this maintenance task.' });
  }

  const { status, notes } = req.body || {};
  if (status && ['Pending', 'In Progress', 'Completed'].includes(status)) {
    maintenance[idx].status = status;
  }
  if (notes !== undefined) maintenance[idx].notes = String(notes).trim();
  maintenance[idx].updatedAt = new Date().toISOString();
  writeCollectionSync('maintenance', maintenance);

  pushActivity({
    userId: req.user.id,
    userName: req.user.name,
    role: req.user.role,
    type: 'maintenance',
    message: `Maintenance "${maintenance[idx].title}" set to ${maintenance[idx].status}`,
    facilityId: maintenance[idx].facilityId,
  });

  res.json({ maintenance: maintenance[idx] });
});

// ---------- ADMIN PANEL ----------
app.get('/api/admin/dashboard', requireRole('admin'), (_req, res) => {
  const facilities = readCollection('facilities', []).map((f) => enrichFacility(f));
  const users = readCollection('users', []);
  const complaints = readCollection('complaints', []);
  const maintenance = readCollection('maintenance', []);
  const verifications = readCollection('verifications', []);
  const activities = readCollection('activities', []);

  const categoryBreakdown = CATEGORIES.map((cat) => {
    const items = facilities.filter((f) => f.category === cat);
    const avgHealth = items.length
      ? Math.round(items.reduce((s, f) => s + f.healthScore, 0) / items.length)
      : 0;
    return { category: cat, count: items.length, avgHealth };
  });

  const complaintsByStatus = COMPLAINT_STATUSES.map((status) => ({
    status,
    count: complaints.filter((c) => c.status === status).length,
  }));

  const operators = users
    .filter((u) => u.role === 'operator')
    .map((u) => ({
      ...sanitizeUser(u),
      assignedCount: facilities.filter((f) => f.assignedOperatorId === u.id).length,
    }));

  res.json({
    isDemo: true,
    stats: {
      totalFacilities: facilities.length,
      totalCitizens: users.filter((u) => u.role === 'citizen').length,
      totalOperators: operators.length,
      totalComplaints: complaints.length,
      pendingComplaints: complaints.filter((c) => !['Resolved', 'Rejected'].includes(c.status)).length,
      resolvedComplaints: complaints.filter((c) => c.status === 'Resolved').length,
      totalVerifications: verifications.length,
      pendingMaintenance: maintenance.filter((m) => m.status !== 'Completed').length,
      avgHealthScore: facilities.length
        ? Math.round(facilities.reduce((s, f) => s + f.healthScore, 0) / facilities.length)
        : 0,
    },
    categoryBreakdown,
    complaintsByStatus,
    facilities,
    operators,
    complaints,
    maintenance,
    recentActivities: activities.slice(0, 25),
  });
});

app.post('/api/admin/facilities', requireRole('admin'), (req, res) => {
  const {
    name,
    nameHi = '',
    category,
    city = 'Indore',
    zone = 'Zone 1',
    address,
    lat,
    lng,
    openingHours = '06:00 AM - 09:00 PM',
    amenities = [],
    assignedOperatorId = null,
    climateModes = [],
    description = '',
  } = req.body || {};

  if (!name || !category || !address) {
    return res.status(400).json({ error: 'Name, category, and address are required.' });
  }
  const facilities = readCollection('facilities', []);
  const cityPrefix = city === 'Ujjain' ? 'UJJ' : 'IND';
  const id = `fac-${cityPrefix.toLowerCase()}-${Date.now().toString(36)}`;
  const qrCode = `NN-${cityPrefix}-${String(facilities.length + 1).padStart(3, '0')}`;
  const defaultCoords = CITY_COORDS[city] || CITY_COORDS.Indore;

  const newFacility = {
    id,
    qrCode,
    name: String(name).trim(),
    nameHi: String(nameHi || '').trim(),
    category,
    city,
    zone: String(zone).trim(),
    address: String(address).trim(),
    lat: lat !== undefined && lat !== '' ? Number(lat) : defaultCoords.lat + (Math.random() - 0.5) * 0.02,
    lng: lng !== undefined && lng !== '' ? Number(lng) : defaultCoords.lng + (Math.random() - 0.5) * 0.02,
    status: 'open',
    openingHours: String(openingHours).trim(),
    amenities: Array.isArray(amenities) ? amenities : String(amenities).split(',').map((s) => s.trim()).filter(Boolean),
    accessibilityFeatures: ['Standard access'],
    cleanlinessScore: 75,
    functionalityScore: 75,
    accessibilityScore: 70,
    maintenanceScore: 75,
    lastVerifiedAt: new Date().toISOString(),
    verifiedByCount: 0,
    assignedOperatorId: assignedOperatorId || null,
    climateModes: Array.isArray(climateModes) ? climateModes : [],
    description: String(description || 'Added via Admin Panel.').trim(),
    isDemo: true,
    reviews: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  facilities.push(newFacility);
  writeCollectionSync('facilities', facilities);

  if (assignedOperatorId) {
    const users = readCollection('users', []);
    const opIdx = users.findIndex((u) => u.id === assignedOperatorId);
    if (opIdx !== -1) {
      users[opIdx].assignedFacilityIds = Array.from(new Set([...(users[opIdx].assignedFacilityIds || []), id]));
      writeCollectionSync('users', users);
    }
  }

  pushActivity({
    userId: req.user.id,
    userName: req.user.name,
    role: 'admin',
    type: 'facility-create',
    message: `Added new facility "${newFacility.name}" (${newFacility.city})`,
    facilityId: newFacility.id,
  });

  res.status(201).json({ facility: enrichFacility(newFacility) });
});

app.put('/api/admin/facilities/:id', requireRole('admin'), (req, res) => {
  const facilities = readCollection('facilities', []);
  const idx = facilities.findIndex((f) => f.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Facility not found.' });

  const updates = req.body || {};
  const allowedFields = [
    'name', 'nameHi', 'category', 'city', 'zone', 'address', 'status',
    'openingHours', 'description', 'assignedOperatorId',
  ];
  allowedFields.forEach((field) => {
    if (updates[field] !== undefined) facilities[idx][field] = updates[field];
  });
  if (updates.cleanlinessScore !== undefined) facilities[idx].cleanlinessScore = clampScore(updates.cleanlinessScore);
  if (updates.functionalityScore !== undefined) facilities[idx].functionalityScore = clampScore(updates.functionalityScore);
  if (updates.accessibilityScore !== undefined) facilities[idx].accessibilityScore = clampScore(updates.accessibilityScore);
  if (updates.maintenanceScore !== undefined) facilities[idx].maintenanceScore = clampScore(updates.maintenanceScore);
  if (updates.assignedOperatorId) {
    const users = readCollection('users', []);
    users.forEach((u) => {
      if (u.role === 'operator') {
        const set = new Set(u.assignedFacilityIds || []);
        if (u.id === updates.assignedOperatorId) set.add(facilities[idx].id);
        else set.delete(facilities[idx].id);
        u.assignedFacilityIds = Array.from(set);
      }
    });
    writeCollectionSync('users', users);
  }
  facilities[idx].updatedAt = new Date().toISOString();
  writeCollectionSync('facilities', facilities);

  res.json({ facility: enrichFacility(facilities[idx]) });
});

app.delete('/api/admin/facilities/:id', requireRole('admin'), (req, res) => {
  const facilities = readCollection('facilities', []);
  const idx = facilities.findIndex((f) => f.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Facility not found.' });
  const [removed] = facilities.splice(idx, 1);
  writeCollectionSync('facilities', facilities);

  pushActivity({
    userId: req.user.id,
    userName: req.user.name,
    role: 'admin',
    type: 'facility-delete',
    message: `Removed facility "${removed.name}"`,
  });

  res.json({ ok: true, removedId: removed.id });
});

app.post('/api/admin/operators', requireRole('admin'), (req, res) => {
  const { name, email, password, city = 'Indore', zone = 'Assigned Zone', phone = '' } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  const users = readCollection('users', []);
  const normalizedEmail = String(email).trim().toLowerCase();
  if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }
  const newOp = {
    id: generateId('usr-op'),
    name: String(name).trim(),
    email: normalizedEmail,
    passwordHash: bcrypt.hashSync(String(password), 10),
    role: 'operator',
    city,
    zone: String(zone).trim(),
    phone: String(phone).trim(),
    points: 0,
    savedFacilities: [],
    assignedFacilityIds: [],
    createdAt: new Date().toISOString(),
  };
  users.push(newOp);
  writeCollectionSync('users', users);

  pushActivity({
    userId: req.user.id,
    userName: req.user.name,
    role: 'admin',
    type: 'operator-create',
    message: `Created operator account for ${newOp.name} (${newOp.city})`,
  });

  res.status(201).json({ operator: sanitizeUser(newOp) });
});

// ---------- CITY GAP ANALYSIS ----------
app.get('/api/gap-analysis', (req, res) => {
  const city = req.query.city || 'All';
  let facilities = readCollection('facilities', []).map((f) => enrichFacility(f));
  let complaints = readCollection('complaints', []);
  let maintenance = readCollection('maintenance', []);

  if (city !== 'All') {
    facilities = facilities.filter((f) => f.city.toLowerCase() === String(city).toLowerCase());
    complaints = complaints.filter((c) => c.city.toLowerCase() === String(city).toLowerCase());
    maintenance = maintenance.filter((m) => m.city.toLowerCase() === String(city).toLowerCase());
  }

  const byCategory = CATEGORIES.map((category) => {
    const items = facilities.filter((f) => f.category === category);
    const avgHealth = items.length ? Math.round(items.reduce((s, f) => s + f.healthScore, 0) / items.length) : 0;
    const outdated = items.filter((f) => f.freshness.status !== 'recent').length;
    return {
      category,
      shortName: category.replace(' Facilities', '').replace(' and Green Spaces', '').replace('Public ', ''),
      count: items.length,
      avgHealth,
      outdated,
      gapFlag: items.length <= 1 ? 'Low coverage' : avgHealth < 65 ? 'Quality gap' : 'Adequate (demo)',
    };
  });

  const zoneMap = {};
  facilities.forEach((f) => {
    const key = `${f.city} · ${f.zone || 'Unzoned'}`;
    if (!zoneMap[key]) {
      zoneMap[key] = { zone: key, city: f.city, facilities: 0, healthTotal: 0, complaints: 0, outdated: 0 };
    }
    zoneMap[key].facilities += 1;
    zoneMap[key].healthTotal += f.healthScore;
    if (f.freshness.status === 'outdated') zoneMap[key].outdated += 1;
  });
  complaints.forEach((c) => {
    const fac = facilities.find((f) => f.id === c.facilityId);
    if (fac) {
      const key = `${fac.city} · ${fac.zone || 'Unzoned'}`;
      if (zoneMap[key]) zoneMap[key].complaints += 1;
    }
  });

  const zones = Object.values(zoneMap)
    .map((z) => ({
      ...z,
      avgHealth: z.facilities ? Math.round(z.healthTotal / z.facilities) : 0,
      priorityScore: (z.facilities <= 1 ? 30 : 0) + z.complaints * 15 + z.outdated * 20,
    }))
    .sort((a, b) => b.priorityScore - a.priorityScore);

  const issueCounts = {};
  complaints.forEach((c) => {
    issueCounts[c.issueType] = (issueCounts[c.issueType] || 0) + 1;
  });

  const unverifiedFacilities = facilities.filter((f) => f.freshness.status !== 'recent');
  const pendingMaintenance = maintenance.filter((m) => m.status !== 'Completed');

  res.json({
    isDemo: true,
    disclaimer: 'Illustrative demo analysis generated from sample Indore & Ujjain records — not official municipal statistics.',
    city,
    summary: {
      totalFacilities: facilities.length,
      avgHealth: facilities.length ? Math.round(facilities.reduce((s, f) => s + f.healthScore, 0) / facilities.length) : 0,
      needsVerificationCount: unverifiedFacilities.length,
      outdatedCount: facilities.filter((f) => f.freshness.status === 'outdated').length,
      openComplaints: complaints.filter((c) => !['Resolved', 'Rejected'].includes(c.status)).length,
      pendingMaintenance: pendingMaintenance.length,
      lowCoverageCategories: byCategory.filter((c) => c.count <= 1).length,
    },
    byCategory,
    zones,
    issueBreakdown: Object.entries(issueCounts).map(([issueType, count]) => ({ issueType, count })),
    unverifiedFacilities,
    pendingMaintenance,
  });
});

// ---------- NAGRIK AI ASSISTANT ----------
app.post('/api/assistant', (req, res) => {
  const { message, language = 'en', city = null } = req.body || {};
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: 'Please enter a message.' });
  }
  const facilities = readCollection('facilities', []);
  const complaints = readCollection('complaints', []);
  const result = answerQuery(message, { facilities, complaints, preferredLang: language, cityHint: city });
  res.json({
    ...result,
    engine: 'rule-based-local',
    disclaimer: 'Powered by local NagrikNow demo data (no external AI API key required).',
  });
});

// Error handler (including multer file errors)
app.use((err, _req, res, _next) => {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Uploaded image must be smaller than 4 MB.' });
  }
  if (err) {
    return res.status(400).json({ error: err.message || 'Request failed.' });
  }
});

app.listen(PORT, () => {
  console.log(`\n  NagrikNow API server running at http://localhost:${PORT}`);
  console.log(`  Persistent JSON data directory: ${path.join(__dirname, '..', 'data')}`);
  console.log(`  Demo mode active — Indore & Ujjain sample records loaded.\n`);
});
