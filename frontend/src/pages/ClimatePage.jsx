import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Sun, CloudRain, Trees, Thermometer, Wind, Droplets, AlertTriangle, Info } from 'lucide-react';
import { apiRequest, formatDate } from '../lib/api';
import { useApp } from '../context/AppContext';
import { FacilityCard } from '../components/FacilityCard';
import { ComplaintStatusBadge } from '../components/Badges';

const MODE_META = {
  heat: {
    icon: Sun,
    color: 'var(--heat)',
    soft: 'var(--heat-soft)',
    tips: [
      'Carry a refillable bottle and pause at verified drinking water points.',
      'Use shaded resting plazas or cooling centres between 12 PM and 4 PM.',
      'Prefer recently verified cooling facilities for ORS and active coolers.',
    ],
  },
  rain: {
    icon: CloudRain,
    color: 'var(--rain)',
    soft: 'var(--rain-soft)',
    tips: [
      'Take cover at rainproof public shelters or covered bus shelters.',
      'Check citizen-reported waterlogging zones before crossing low lanes.',
      'Use SOS help points if you need assistance during heavy showers.',
    ],
  },
  green: {
    icon: Trees,
    color: 'var(--green)',
    soft: 'var(--green-soft)',
    tips: [
      'Urban parks reduce local street heat through dense tree canopy.',
      'Support solar charging kiosks and green public spaces.',
      'Verify cleanliness and tree/bench maintenance via QR codes.',
    ],
  },
};

export function ClimatePage() {
  const [params] = useSearchParams();
  const { lang, t } = useApp();
  const [mode, setMode] = useState(['heat', 'rain', 'green'].includes(params.get('mode')) ? params.get('mode') : 'heat');
  const [city, setCity] = useState('Indore');
  const [weather, setWeather] = useState(null);
  const [recs, setRecs] = useState({ facilities: [], waterloggingReports: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiRequest(`/api/climate/weather?city=${city}`),
      apiRequest(`/api/climate/recommendations?mode=${mode}&city=${city}`),
    ])
      .then(([w, r]) => {
        setWeather(w);
        setRecs(r);
      })
      .finally(() => setLoading(false));
  }, [mode, city]);

  const meta = MODE_META[mode];
  const Icon = meta.icon;

  return (
    <div className="page-shell">
      <section className="page-header">
        <div className="container page-header-inner">
          <div>
            <span className="demo-chip" style={{ marginBottom: '0.5rem' }}>FREE WEATHER + DEMO FALLBACK</span>
            <h1>{lang === 'hi' ? 'जलवायु लचीलापन केंद्र' : 'Climate Resilience Hub'}</h1>
            <p>
              {lang === 'hi'
                ? 'गर्मी सुरक्षा, बारिश सुरक्षा और हरित शहर मोड के अनुसार उपलब्ध नागरिक सुविधाएँ देखें।'
                : 'Season-aware recommendations grounded strictly in stored demo facilities — no invented real-time claims.'}
            </p>
          </div>
          <select className="select" style={{ width: 'auto' }} value={city} onChange={(e) => setCity(e.target.value)}>
            <option value="Indore">Indore</option>
            <option value="Ujjain">Ujjain</option>
          </select>
        </div>
      </section>

      <div className="container stack-lg">
        {/* Weather Banner */}
        {weather && (
          <div className="card" style={{ background: meta.soft, borderColor: 'transparent' }}>
            <div className="row-between" style={{ gap: '1.25rem' }}>
              <div className="row" style={{ gap: '1rem' }}>
                <div style={{ width: 54, height: 54, borderRadius: 16, background: '#fff', display: 'grid', placeItems: 'center', color: meta.color, boxShadow: 'var(--shadow-xs)' }}>
                  <Icon size={28} />
                </div>
                <div>
                  <div className="row" style={{ gap: '0.45rem' }}>
                    <h3>{weather.city} Weather</h3>
                    <span className={`badge ${weather.isLive ? 'badge-ok' : 'badge-warn'}`}>
                      {weather.isLive ? 'Live: Open-Meteo' : 'DEMO FALLBACK'}
                    </span>
                  </div>
                  <p style={{ color: 'var(--ink-secondary)', fontSize: '0.9rem', marginTop: 2 }}>
                    {lang === 'hi' ? weather.conditionHi : weather.condition}
                  </p>
                </div>
              </div>
              <div className="row" style={{ gap: '1.5rem' }}>
                <div className="row" style={{ gap: '0.4rem' }}>
                  <Thermometer size={18} color={meta.color} />
                  <strong className="mono" style={{ fontSize: '1.3rem' }}>{weather.temperatureC}°C</strong>
                </div>
                <div className="row" style={{ gap: '0.4rem' }}>
                  <Droplets size={18} color={meta.color} />
                  <strong className="mono">{weather.humidityPct}%</strong>
                </div>
                <div className="row" style={{ gap: '0.4rem' }}>
                  <Wind size={18} color={meta.color} />
                  <strong className="mono">{weather.windKmh} km/h</strong>
                </div>
              </div>
            </div>
            <p className="row" style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: '0.8rem', gap: '0.35rem' }}>
              <Info size={13} /> {weather.note}
            </p>
          </div>
        )}

        {/* Mode Switcher */}
        <div className="grid-3">
          {[
            { id: 'heat', title: t.climate.heat, desc: t.climate.heatDesc, icon: Sun, cls: 'climate-heat', col: 'var(--heat)' },
            { id: 'rain', title: t.climate.rain, desc: t.climate.rainDesc, icon: CloudRain, cls: 'climate-rain', col: 'var(--rain)' },
            { id: 'green', title: t.climate.green, desc: t.climate.greenDesc, icon: Trees, cls: 'climate-green', col: 'var(--green)' },
          ].map((m) => {
            const MIcon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`climate-card ${active ? m.cls : ''}`}
                style={{
                  textAlign: 'left',
                  background: active ? undefined : 'var(--surface)',
                  boxShadow: active ? 'var(--shadow-sm)' : 'var(--shadow-xs)',
                  outline: active ? `2px solid ${m.col}` : 'none',
                }}
              >
                <MIcon size={22} color={m.col} />
                <h3 style={{ color: active ? m.col : 'var(--ink)' }}>{m.title}</h3>
                <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>{m.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Safety tips */}
        <div className="card">
          <h3 style={{ marginBottom: '0.65rem' }}>Citizen Preparedness Tips</h3>
          <div className="grid-3">
            {meta.tips.map((tip, i) => (
              <div key={i} style={{ padding: '0.75rem', borderRadius: 10, background: 'var(--surface-tint)', fontSize: '0.88rem', color: 'var(--ink-secondary)', border: '1px solid var(--border)' }}>
                <strong>0{i + 1}.</strong> {tip}
              </div>
            ))}
          </div>
        </div>

        {/* Waterlogging Reports in Rain mode */}
        {mode === 'rain' && (
          <div className="card stack-sm">
            <div className="row-between">
              <h3 className="row" style={{ gap: '0.45rem' }}>
                <AlertTriangle size={18} color="var(--rain)" /> Waterlogging Reports in {city} ({recs.waterloggingReports.length})
              </h3>
              <Link to="/report" className="btn btn-secondary btn-sm">Report Waterlogging</Link>
            </div>
            {recs.waterloggingReports.length === 0 ? (
              <p style={{ color: 'var(--ink-muted)', fontSize: '0.9rem' }}>No waterlogging complaints recorded for {city} in demo data.</p>
            ) : (
              <div className="grid-2">
                {recs.waterloggingReports.map((rep) => (
                  <div key={rep.id} style={{ padding: '0.9rem', borderRadius: 10, background: 'var(--rain-soft)', border: '1px solid #c7dcf0' }}>
                    <div className="row-between">
                      <strong>{rep.facilityName}</strong>
                      <ComplaintStatusBadge status={rep.status} />
                    </div>
                    <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginTop: 4 }}>{rep.description}</p>
                    <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 4 }}>Reported {formatDate(rep.createdAt)} · Demo report</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Matching Facilities */}
        <div className="stack-md">
          <h2>Recommended Facilities in {city} ({recs.facilities.length})</h2>
          {loading ? (
            <div className="empty-state">Loading recommendations...</div>
          ) : (
            <div className="grid-3">
              {recs.facilities.map((fac) => (
                <FacilityCard key={fac.id} facility={fac} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
