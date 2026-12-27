import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Droplets, Bath, Accessibility, Armchair, ThermometerSnowflake, CloudRain, LocateFixed, Sparkles } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useApp } from '../context/AppContext';
import { FacilityCard } from '../components/FacilityCard';

const NEEDS = [
  { id: 'water', label: 'I need drinking water', labelHi: 'मुझे पीने का पानी चाहिए', icon: Droplets },
  { id: 'toilet', label: 'I need a clean public toilet', labelHi: 'मुझे साफ़ सार्वजनिक शौचालय चाहिए', icon: Bath },
  { id: 'accessible', label: 'I need a wheelchair-accessible place', labelHi: 'मुझे व्हीलचेयर सुगम स्थान चाहिए', icon: Accessibility },
  { id: 'shade', label: 'I need a shaded resting place', labelHi: 'मुझे छायादार विश्राम स्थल चाहिए', icon: Armchair },
  { id: 'cooling', label: 'I need a cooling centre', labelHi: 'मुझे कूलिंग सेंटर चाहिए', icon: ThermometerSnowflake },
  { id: 'rain', label: 'I need a safe shelter during rain', labelHi: 'मुझे बारिश में सुरक्षित आश्रय चाहिए', icon: CloudRain },
];

export function NeedNowPage() {
  const [params] = useSearchParams();
  const { lang, user, showToast } = useApp();
  const [need, setNeed] = useState(params.get('need') || 'water');
  const [city, setCity] = useState('All');
  const [coords, setCoords] = useState(null);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchMatches = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ need, city });
      if (coords) {
        qs.set('lat', String(coords.lat));
        qs.set('lng', String(coords.lng));
      }
      const data = await apiRequest(`/api/neednow?${qs.toString()}`);
      setResults(data.results || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [need, city, coords, showToast]);

  useEffect(() => {
    fetchMatches();
  }, [fetchMatches]);

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation not supported in this browser.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        showToast('Location applied! Sorting matches by distance & freshness.', 'success');
      },
      () => {
        showToast('Location access declined. Ranking by status, health score & freshness.', 'info');
      }
    );
  };

  const handleToggleSave = async (facilityId) => {
    if (!user) {
      showToast('Please log in to save facilities.', 'error');
      return;
    }
    try {
      const res = await apiRequest(`/api/facilities/${facilityId}/save`, { method: 'POST' });
      setResults((prev) => prev.map((f) => (f.id === facilityId ? { ...f, isSaved: res.isSaved } : f)));
      showToast(res.isSaved ? 'Saved!' : 'Removed from saved list.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="page-shell">
      <section className="page-header">
        <div className="container page-header-inner">
          <div>
            <span className="badge badge-brand" style={{ marginBottom: '0.5rem' }}>
              <Sparkles size={12} /> Rule-Based Engine · Zero Paid API
            </span>
            <h1>{lang === 'hi' ? 'NeedNow — तुरंत सुविधा खोजें' : 'NeedNow Facility Finder'}</h1>
            <p>
              {lang === 'hi'
                ? 'अपनी आवश्यकता चुनें। हम स्थिति, हेल्थ स्कोर, दूरी और सत्यापन ताज़गी के आधार पर सर्वोत्तम विकल्प रैंक करते हैं।'
                : 'Select what you need right now. Matches are ranked transparently using open status, Health Score, verification freshness, and optional distance.'}
            </p>
          </div>
          <div className="row">
            <select className="select" style={{ width: 'auto' }} value={city} onChange={(e) => setCity(e.target.value)}>
              <option value="All">Indore &amp; Ujjain</option>
              <option value="Indore">Indore</option>
              <option value="Ujjain">Ujjain</option>
            </select>
            <button type="button" className="btn btn-secondary" onClick={useMyLocation}>
              <LocateFixed size={15} /> {coords ? 'Location Active' : 'Use My Location'}
            </button>
          </div>
        </div>
      </section>

      <div className="container stack-lg">
        <div className="grid-3">
          {NEEDS.map((item) => {
            const Icon = item.icon;
            const active = need === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setNeed(item.id)}
                className="card card-hover"
                style={{
                  textAlign: 'left',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.9rem',
                  borderColor: active ? 'var(--brand)' : 'var(--border)',
                  background: active ? 'var(--brand-soft)' : 'var(--surface)',
                }}
              >
                <span
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    background: active ? 'var(--brand)' : 'var(--bg-subtle)',
                    color: active ? '#fff' : 'var(--brand)',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Icon size={20} />
                </span>
                <span style={{ fontWeight: 700, fontSize: '0.95rem', color: active ? 'var(--brand)' : 'var(--ink)' }}>
                  {lang === 'hi' ? item.labelHi : item.label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="row-between">
          <h2>Ranked Recommendations ({results.length})</h2>
          <span className="demo-chip">DEMO DATA · Rule-Based Fallback</span>
        </div>

        {loading ? (
          <div className="empty-state">Finding best matching facilities...</div>
        ) : (
          <div className="grid-3">
            {results.map((fac) => (
              <FacilityCard
                key={fac.id}
                facility={fac}
                matchReasons={fac.matchReasons}
                onToggleSave={handleToggleSave}
                extraBadge={<span className="badge badge-brand mono">Match {fac.matchScore}</span>}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
