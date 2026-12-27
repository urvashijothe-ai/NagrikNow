import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Navigation, ArrowRight, Bookmark } from 'lucide-react';
import { HealthScoreBadge, FreshnessBadge, StatusBadge } from './Badges';
import { useApp } from '../context/AppContext';
import { CATEGORY_HI, directionsUrl } from '../lib/api';

export function FacilityCard({ facility, onToggleSave, extraBadge, matchReasons }) {
  const { lang, t } = useApp();
  const displayName = lang === 'hi' && facility.nameHi ? facility.nameHi : facility.name;
  const displayCat = lang === 'hi' ? CATEGORY_HI[facility.category] || facility.category : facility.category;

  return (
    <article className="card card-hover fac-card">
      <div className="fac-card-top">
        <div>
          <div className="row" style={{ gap: '0.35rem', marginBottom: '0.35rem' }}>
            <span className="badge badge-neutral">{displayCat}</span>
            <span className="demo-chip">{t.common.demoTag}</span>
            {extraBadge}
          </div>
          <Link to={`/facilities/${facility.id}`} className="fac-title">
            {displayName}
          </Link>
        </div>
        <HealthScoreBadge score={facility.healthScore} />
      </div>

      <p className="fac-meta">
        <MapPin size={14} style={{ flexShrink: 0, color: 'var(--brand)' }} />
        <span>
          {facility.city} · {facility.zone}
          {facility.distanceKm != null ? ` · ${facility.distanceKm} km` : ''}
        </span>
      </p>

      <div className="row" style={{ gap: '0.4rem' }}>
        <StatusBadge status={facility.status} />
        <FreshnessBadge freshness={facility.freshness} />
      </div>

      {Array.isArray(matchReasons) && matchReasons.length > 0 && (
        <div className="fac-tags">
          {matchReasons.slice(0, 3).map((r) => (
            <span key={r} className="badge badge-brand">✓ {r}</span>
          ))}
        </div>
      )}

      <div className="fac-tags">
        {(facility.amenities || []).slice(0, 3).map((a) => (
          <span key={a} style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)', background: 'var(--bg-subtle)', padding: '0.18rem 0.5rem', borderRadius: 6 }}>
            {a}
          </span>
        ))}
      </div>

      <div className="fac-footer">
        <div className="row" style={{ gap: '0.35rem' }}>
          <Link to={`/facilities/${facility.id}`} className="btn btn-primary btn-sm">
            {t.common.viewDetails}
            <ArrowRight size={13} />
          </Link>
          <a
            href={directionsUrl(facility.lat, facility.lng, facility.name)}
            target="_blank"
            rel="noreferrer"
            className="btn btn-secondary btn-sm"
          >
            <Navigation size={13} />
            {t.common.directions}
          </a>
        </div>
        {onToggleSave && (
          <button
            type="button"
            className={`btn btn-sm ${facility.isSaved ? 'btn-accent' : 'btn-ghost'}`}
            onClick={() => onToggleSave(facility.id)}
            title={facility.isSaved ? t.common.saved : t.common.save}
            aria-label={facility.isSaved ? t.common.saved : t.common.save}
          >
            <Bookmark size={14} fill={facility.isSaved ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>
    </article>
  );
}
