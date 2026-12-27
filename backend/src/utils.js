const CATEGORIES = [
  'Public Toilets',
  'Drinking Water Points',
  'Parks and Green Spaces',
  'Public Resting Spaces',
  'Wheelchair Accessible Facilities',
  'Public Shelters',
  'Bus Shelters',
  'Public Help Points',
  'Public Charging Points',
  'Cooling Centres',
];

const COMPLAINT_STATUSES = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
];

const ISSUE_TYPES = [
  'Broken Facility',
  'Cleanliness Problem',
  'Drinking Water Unavailable',
  'Waterlogging',
  'Accessibility Problem',
  'Safety / Lighting Issue',
  'Other',
];

function computeHealthScore(facility) {
  const cleanliness = clampScore(facility.cleanlinessScore);
  const functionality = clampScore(facility.functionalityScore);
  const accessibility = clampScore(facility.accessibilityScore);
  const maintenance = clampScore(facility.maintenanceScore);
  const total = Math.round(
    cleanliness * 0.3 +
      functionality * 0.3 +
      accessibility * 0.2 +
      maintenance * 0.2
  );
  let label = 'Needs Attention';
  let tier = 'poor';
  if (total >= 80) {
    label = 'Excellent';
    tier = 'excellent';
  } else if (total >= 65) {
    label = 'Good';
    tier = 'good';
  } else if (total >= 45) {
    label = 'Fair';
    tier = 'fair';
  }
  return {
    total,
    label,
    tier,
    breakdown: {
      cleanliness: { score: cleanliness, weight: 30, weighted: Number((cleanliness * 0.3).toFixed(1)) },
      functionality: { score: functionality, weight: 30, weighted: Number((functionality * 0.3).toFixed(1)) },
      accessibility: { score: accessibility, weight: 20, weighted: Number((accessibility * 0.2).toFixed(1)) },
      maintenance: { score: maintenance, weight: 20, weighted: Number((maintenance * 0.2).toFixed(1)) },
    },
  };
}

function clampScore(val) {
  const num = Number(val);
  if (Number.isNaN(num)) return 50;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function computeFreshness(lastVerifiedAt) {
  if (!lastVerifiedAt) {
    return {
      status: 'outdated',
      label: 'Outdated information',
      labelHi: 'पुरानी जानकारी',
      daysSince: null,
    };
  }
  const diffMs = Date.now() - new Date(lastVerifiedAt).getTime();
  const days = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  if (days <= 14) {
    return {
      status: 'recent',
      label: 'Recently verified',
      labelHi: 'हाल ही में सत्यापित',
      daysSince: days,
    };
  }
  if (days <= 45) {
    return {
      status: 'due',
      label: 'Verification due',
      labelHi: 'सत्यापन आवश्यक',
      daysSince: days,
    };
  }
  return {
    status: 'outdated',
    label: 'Outdated information',
    labelHi: 'पुरानी जानकारी',
    daysSince: days,
  };
}

function haversineKm(lat1, lng1, lat2, lng2) {
  if ([lat1, lng1, lat2, lng2].some((v) => v === null || v === undefined || Number.isNaN(Number(v)))) {
    return null;
  }
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(Number(lat2) - Number(lat1));
  const dLng = toRad(Number(lng2) - Number(lng1));
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(Number(lat1))) *
      Math.cos(toRad(Number(lat2))) *
      Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

function enrichFacility(facility, extra = {}) {
  const health = computeHealthScore(facility);
  const freshness = computeFreshness(facility.lastVerifiedAt);
  const reviews = Array.isArray(facility.reviews) ? facility.reviews : [];
  const avgRating =
    reviews.length > 0
      ? Number((reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length).toFixed(1))
      : null;
  const distanceKm =
    extra.lat != null && extra.lng != null
      ? haversineKm(extra.lat, extra.lng, facility.lat, facility.lng)
      : null;
  return {
    ...facility,
    healthScore: health.total,
    health,
    freshness,
    reviewCount: reviews.length,
    averageRating: avgRating,
    distanceKm,
  };
}

function computeBadges(points, verificationCount, complaintCount) {
  const badges = [];
  if (points >= 10) {
    badges.push({ id: 'first-step', name: 'Civic Starter', nameHi: 'नागरिक शुरुआत', icon: 'award', earned: true });
  } else {
    badges.push({ id: 'first-step', name: 'Civic Starter', nameHi: 'नागरिक शुरुआत', icon: 'award', earned: false, requirement: '10 pts' });
  }
  if (verificationCount >= 2) {
    badges.push({ id: 'verifier', name: 'Field Verifier', nameHi: 'फ़ील्ड सत्यापक', icon: 'shield-check', earned: true });
  } else {
    badges.push({ id: 'verifier', name: 'Field Verifier', nameHi: 'फ़ील्ड सत्यापक', icon: 'shield-check', requirement: '2 verifications', earned: false });
  }
  if (complaintCount >= 2) {
    badges.push({ id: 'watchdog', name: 'City Watchdog', nameHi: 'शहर प्रहरी', icon: 'eye', earned: true });
  } else {
    badges.push({ id: 'watchdog', name: 'City Watchdog', nameHi: 'शहर प्रहरी', icon: 'eye', requirement: '2 reports', earned: false });
  }
  if (points >= 100) {
    badges.push({ id: 'champion', name: 'Nagrik Champion', nameHi: 'नागरिक चैंपियन', icon: 'trophy', earned: true });
  } else {
    badges.push({ id: 'champion', name: 'Nagrik Champion', nameHi: 'नागरिक चैंपियन', icon: 'trophy', requirement: '100 pts', earned: false });
  }
  return badges;
}

function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

function generateId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

module.exports = {
  CATEGORIES,
  COMPLAINT_STATUSES,
  ISSUE_TYPES,
  computeHealthScore,
  clampScore,
  computeFreshness,
  haversineKm,
  enrichFacility,
  computeBadges,
  sanitizeUser,
  generateId,
};
