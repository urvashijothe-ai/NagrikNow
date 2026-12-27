const API_BASE = import.meta.env.VITE_API_URL || '';

export function getToken() {
  return localStorage.getItem('nn_token');
}

export function setToken(token) {
  if (token) localStorage.setItem('nn_token', token);
  else localStorage.removeItem('nn_token');
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    body: isFormData ? options.body : options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const CATEGORIES = [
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

export const CATEGORY_HI = {
  'Public Toilets': 'सार्वजनिक शौचालय',
  'Drinking Water Points': 'पेयजल बिंदु',
  'Parks and Green Spaces': 'पार्क और हरित क्षेत्र',
  'Public Resting Spaces': 'विश्राम स्थल',
  'Wheelchair Accessible Facilities': 'व्हीलचेयर सुगम सुविधाएँ',
  'Public Shelters': 'सार्वजनिक आश्रय',
  'Bus Shelters': 'बस शेल्टर',
  'Public Help Points': 'नागरिक सहायता केंद्र',
  'Public Charging Points': 'चार्जिंग पॉइंट',
  'Cooling Centres': 'कूलिंग सेंटर',
};

export const ISSUE_TYPES = [
  'Broken Facility',
  'Cleanliness Problem',
  'Drinking Water Unavailable',
  'Waterlogging',
  'Accessibility Problem',
  'Safety / Lighting Issue',
  'Other',
];

export const COMPLAINT_STATUSES = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
];

export function formatDate(iso) {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function directionsUrl(lat, lng, label) {
  return `https://www.openstreetmap.org/directions?to=${lat},${lng}#map=16/${lat}/${lng}`;
}
