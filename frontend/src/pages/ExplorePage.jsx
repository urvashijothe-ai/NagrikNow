import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Map, List, Search, Navigation, WifiOff, SlidersHorizontal } from 'lucide-react';
import { apiRequest, CATEGORIES, CATEGORY_HI, directionsUrl } from '../lib/api';
import { useApp } from '../context/AppContext';
import { FacilityCard } from '../components/FacilityCard';
import { HealthScoreBadge, FreshnessBadge, StatusBadge } from '../components/Badges';

function makeMarkerIcon(facility) {
  const color =
    facility.status === 'closed'
      ? '#b42318'
      : facility.status === 'maintenance'
      ? '#a65c00'
      : facility.healthScore >= 80
      ? '#115c3e'
      : '#1f7a55';
  return L.divIcon({
    className: 'nn-custom-marker',
    html: `<div style="
      width: 30px; height: 30px; border-radius: 50% 50% 50% 0;
      background: ${color}; transform: rotate(-45deg);
      border: 2.5px solid #fff; box-shadow: 0 3px 10px rgba(0,0,0,0.28);
      display: grid; place-items: center;
    "><span style="transform: rotate(45deg); color: #fff; font-size: 10px; font-weight: 800; font-family: 'JetBrains Mono', monospace;">${facility.healthScore}</span></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30],
    popupAnchor: [0, -28],
  });
}

function RecenterMap({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom, { animate: true });
  }, [center, zoom, map]);
  return null;
}

export function ExplorePage() {
  const [params, setParams] = useSearchParams();
  const { user, lang, t, showToast } = useApp();

  const [city, setCity] = useState(params.get('city') || 'All');
  const [category, setCategory] = useState(params.get('category') || 'All');
  const [freshness, setFreshness] = useState(params.get('freshness') || 'All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState(params.get('search') || '');
  const [sort, setSort] = useState('health');
  const [view, setView] = useState('split'); // split | map | list
  const [facilities, setFacilities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tileError, setTileError] = useState(false);

  const loadFacilities = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (city !== 'All') qs.set('city', city);
      if (category !== 'All') qs.set('category', category);
      if (freshness !== 'All') qs.set('freshness', freshness);
      if (statusFilter !== 'All') qs.set('status', statusFilter);
      if (search.trim()) qs.set('search', search.trim());
      qs.set('sort', sort);
      const data = await apiRequest(`/api/facilities?${qs.toString()}`);
      setFacilities(data.facilities || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [city, category, freshness, statusFilter, search, sort, showToast]);

  useEffect(() => {
    loadFacilities();
  }, [loadFacilities]);

  const handleToggleSave = async (facilityId) => {
    if (!user) {
      showToast(lang === 'hi' ? 'सुविधा सहेजने के लिए लॉगिन करें।' : 'Please log in to save facilities.', 'error');
      return;
    }
    try {
      const data = await apiRequest(`/api/facilities/${facilityId}/save`, { method: 'POST' });
      setFacilities((prev) =>
        prev.map((f) => (f.id === facilityId ? { ...f, isSaved: data.isSaved } : f))
      );
      showToast(data.isSaved ? 'Saved to your dashboard!' : 'Removed from saved list.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const resetFilters = () => {
    setCity('All');
    setCategory('All');
    setFreshness('All');
    setStatusFilter('All');
    setSearch('');
    setSort('health');
    setParams({});
  };

  const mapCenter =
    city === 'Ujjain'
      ? [23.1765, 75.7785]
      : city === 'Indore'
      ? [22.712, 75.864]
      : [22.94, 75.82];
  const mapZoom = city === 'All' ? 9 : 13;

  return (
    <div className="page-shell">
      <section className="page-header">
        <div className="container page-header-inner">
          <div>
            <span className="demo-chip" style={{ marginBottom: '0.5rem' }}>DEMO / SAMPLE DATA</span>
            <h1>{lang === 'hi' ? 'सार्वजनिक सुविधाएँ खोजें' : 'Explore Public Facilities'}</h1>
            <p>
              {lang === 'hi'
                ? 'इंदौर और उज्जैन में हेल्थ स्कोर, स्वच्छता और सत्यापन तिथि के साथ मानचित्र या सूची में सुविधाएँ देखें।'
                : 'Interactive OpenStreetMap explorer with Health Score markers, verification freshness, and usability filters for Indore & Ujjain.'}
            </p>
          </div>
          <div className="tabs">
            <button type="button" className={`tab-btn ${view === 'split' ? 'active' : ''}`} onClick={() => setView('split')}>
              <SlidersHorizontal size={14} /> Split
            </button>
            <button type="button" className={`tab-btn ${view === 'map' ? 'active' : ''}`} onClick={() => setView('map')}>
              <Map size={14} /> Map
            </button>
            <button type="button" className={`tab-btn ${view === 'list' ? 'active' : ''}`} onClick={() => setView('list')}>
              <List size={14} /> List
            </button>
          </div>
        </div>
      </section>

      <div className="container stack-lg">
        {/* Filter bar */}
        <div className="card">
          <div className="grid-4" style={{ gap: '0.85rem' }}>
            <div className="field">
              <label htmlFor="explore-search">{t.common.search}</label>
              <div style={{ position: 'relative' }}>
                <Search size={15} color="var(--ink-muted)" style={{ position: 'absolute', left: 10, top: 12 }} />
                <input
                  id="explore-search"
                  className="input"
                  style={{ paddingLeft: '2rem' }}
                  placeholder="Name, zone, amenity..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="explore-city">City</label>
              <select id="explore-city" className="select" value={city} onChange={(e) => setCity(e.target.value)}>
                <option value="All">All Cities (Indore &amp; Ujjain)</option>
                <option value="Indore">{t.common.indore}</option>
                <option value="Ujjain">{t.common.ujjain}</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="explore-category">Category</label>
              <select id="explore-category" className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="All">All 10 Categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{lang === 'hi' ? CATEGORY_HI[c] || c : c}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="explore-freshness">Verification Freshness</label>
              <select id="explore-freshness" className="select" value={freshness} onChange={(e) => setFreshness(e.target.value)}>
                <option value="All">All Freshness Levels</option>
                <option value="recent">{t.common.recent}</option>
                <option value="due">{t.common.due}</option>
                <option value="outdated">{t.common.outdated}</option>
              </select>
            </div>
          </div>

          <div className="row-between" style={{ marginTop: '0.9rem' }}>
            <div className="row">
              <select className="select" style={{ width: 'auto', padding: '0.4rem 0.7rem', fontSize: '0.84rem' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="All">Any Status</option>
                <option value="open">Open Only</option>
                <option value="maintenance">Maintenance</option>
                <option value="closed">Closed</option>
              </select>
              <select className="select" style={{ width: 'auto', padding: '0.4rem 0.7rem', fontSize: '0.84rem' }} value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="health">Sort: Highest Health Score</option>
                <option value="recent">Sort: Most Recently Verified</option>
                <option value="name">Sort: Name (A-Z)</option>
              </select>
              <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
                {t.common.reset}
              </button>
            </div>
            <span style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', fontWeight: 600 }}>
              {loading ? t.common.loading : `${facilities.length} facilities shown`}
            </span>
          </div>
        </div>

        {/* Map + List */}
        {(view === 'map' || view === 'split') && (
          <div className="map-shell">
            {tileError && (
              <div
                style={{
                  position: 'absolute',
                  top: 10,
                  left: 10,
                  right: 10,
                  zIndex: 500,
                  background: '#fef6e6',
                  border: '1px solid #eed6a4',
                  color: '#7a4200',
                  borderRadius: 10,
                  padding: '0.55rem 0.85rem',
                  fontSize: '0.82rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                }}
              >
                <WifiOff size={15} />
                Map tiles could not load offline. Facility markers &amp; the full list view remain usable below.
              </div>
            )}
            <MapContainer center={mapCenter} zoom={mapZoom} scrollWheelZoom={true}>
              <RecenterMap center={mapCenter} zoom={mapZoom} />
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                eventHandlers={{ tileerror: () => setTileError(true) }}
              />
              {facilities.map((fac) => (
                <Marker key={fac.id} position={[fac.lat, fac.lng]} icon={makeMarkerIcon(fac)}>
                  <Popup>
                    <div style={{ minWidth: 210, fontFamily: 'var(--font-sans)' }}>
                      <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#6b7c73', marginBottom: 2 }}>
                        {fac.category} · DEMO
                      </div>
                      <div style={{ fontWeight: 800, fontSize: '0.94rem', marginBottom: 6 }}>
                        {lang === 'hi' && fac.nameHi ? fac.nameHi : fac.name}
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                        <HealthScoreBadge score={fac.healthScore} />
                        <StatusBadge status={fac.status} />
                      </div>
                      <div style={{ marginBottom: 8 }}>
                        <FreshnessBadge freshness={fac.freshness} />
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Link to={`/facilities/${fac.id}`} className="btn btn-primary btn-sm" style={{ color: '#fff' }}>
                          Details
                        </Link>
                        <a
                          href={directionsUrl(fac.lat, fac.lng, fac.name)}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-secondary btn-sm"
                        >
                          <Navigation size={12} /> Go
                        </a>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        )}

        {(view === 'list' || view === 'split') && (
          loading ? (
            <div className="empty-state">{t.common.loading}</div>
          ) : facilities.length === 0 ? (
            <div className="empty-state stack-sm" style={{ alignItems: 'center' }}>
              <h3>No facilities match your filters</h3>
              <p>Try clearing search keywords or switching to All Cities.</p>
              <button type="button" className="btn btn-secondary" onClick={resetFilters}>Reset Filters</button>
            </div>
          ) : (
            <div className="grid-3">
              {facilities.map((fac) => (
                <FacilityCard key={fac.id} facility={fac} onToggleSave={handleToggleSave} />
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
}
