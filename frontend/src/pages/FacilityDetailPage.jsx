import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  MapPin, Clock, Navigation, Bookmark, AlertTriangle, CheckCircle2,
  Star, ArrowLeft, Accessibility, ShieldCheck, Wrench,
} from 'lucide-react';
import { apiRequest, CATEGORY_HI, directionsUrl, formatDate } from '../lib/api';
import { useApp } from '../context/AppContext';
import { HealthScoreBadge, FreshnessBadge, StatusBadge, ComplaintStatusBadge } from '../components/Badges';
import { QRCodeCard } from '../components/QRCodeCard';

export function FacilityDetailPage() {
  const { id } = useParams();
  const { user, lang, t, showToast } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/api/facilities/${id}`);
      setData(res);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleSave = async () => {
    if (!user) {
      showToast('Please log in to save facilities.', 'error');
      return;
    }
    try {
      const res = await apiRequest(`/api/facilities/${data.facility.id}/save`, { method: 'POST' });
      setData((prev) => ({
        ...prev,
        facility: { ...prev.facility, isSaved: res.isSaved },
      }));
      showToast(res.isSaved ? 'Facility saved!' : 'Facility removed from saved list.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!user) {
      showToast('Please log in to post a review.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest(`/api/facilities/${data.facility.id}/reviews`, {
        method: 'POST',
        body: { rating, comment },
      });
      setComment('');
      showToast('Thank you! Your review has been saved.', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="container" style={{ padding: '4rem 0', textAlign: 'center' }}>{t.common.loading}</div>;
  }
  if (!data?.facility) {
    return (
      <div className="container" style={{ padding: '4rem 0' }}>
        <div className="empty-state stack-md" style={{ alignItems: 'center' }}>
          <h2>Facility not found</h2>
          <Link to="/explore" className="btn btn-primary">Back to Explore</Link>
        </div>
      </div>
    );
  }

  const { facility, verifications, complaints, maintenance } = data;
  const breakdown = facility.health?.breakdown || {};

  return (
    <div className="page-shell">
      <section className="page-header">
        <div className="container stack-md">
          <Link to="/explore" className="row" style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>
            <ArrowLeft size={15} /> Back to Explore
          </Link>
          <div className="row-between" style={{ alignItems: 'flex-start' }}>
            <div className="stack-sm">
              <div className="row">
                <span className="badge badge-neutral">
                  {lang === 'hi' ? CATEGORY_HI[facility.category] || facility.category : facility.category}
                </span>
                <StatusBadge status={facility.status} />
                <FreshnessBadge freshness={facility.freshness} />
                <span className="demo-chip">DEMO / SAMPLE DATA</span>
              </div>
              <h1>{lang === 'hi' && facility.nameHi ? facility.nameHi : facility.name}</h1>
              <div className="row" style={{ color: 'var(--ink-secondary)', fontSize: '0.92rem', gap: '1.25rem' }}>
                <span className="row" style={{ gap: '0.35rem' }}><MapPin size={15} color="var(--brand)" /> {facility.address}</span>
                <span className="row" style={{ gap: '0.35rem' }}><Clock size={15} color="var(--brand)" /> {facility.openingHours}</span>
              </div>
            </div>

            <div className="row">
              <HealthScoreBadge score={facility.healthScore} size="lg" />
              <button type="button" className={`btn ${facility.isSaved ? 'btn-accent' : 'btn-secondary'}`} onClick={toggleSave}>
                <Bookmark size={15} fill={facility.isSaved ? 'currentColor' : 'none'} />
                {facility.isSaved ? t.common.saved : t.common.save}
              </button>
              <a
                href={directionsUrl(facility.lat, facility.lng, facility.name)}
                target="_blank"
                rel="noreferrer"
                className="btn btn-secondary"
              >
                <Navigation size={15} /> {t.common.directions}
              </a>
              <Link to={`/report?facilityId=${facility.id}`} className="btn btn-primary">
                <AlertTriangle size={15} /> {t.common.reportIssue}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="container">
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: '1.5rem', alignItems: 'start' }} className="detail-grid">
          <div className="stack-lg">
            {/* Transparent Health Score Breakdown */}
            <div className="card stack-md">
              <div className="row-between">
                <div>
                  <h2>Facility Health Score Breakdown</h2>
                  <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                    Transparent weighted formula: Cleanliness (30%) + Functionality (30%) + Accessibility (20%) + Maintenance (20%)
                  </p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="mono" style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--brand)', lineHeight: 1 }}>
                    {facility.healthScore}
                  </div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-muted)' }}>{facility.health?.label}</div>
                </div>
              </div>

              <div className="grid-2">
                {Object.entries(breakdown).map(([key, item]) => (
                  <div key={key} style={{ padding: '0.85rem', borderRadius: 10, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}>
                    <div className="row-between" style={{ marginBottom: 6 }}>
                      <span style={{ fontWeight: 700, textTransform: 'capitalize', fontSize: '0.9rem' }}>
                        {key} <span style={{ color: 'var(--ink-muted)', fontWeight: 500 }}>({item.weight}%)</span>
                      </span>
                      <span className="mono" style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                        {item.score}/100 → +{item.weighted}
                      </span>
                    </div>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${item.score}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="row" style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', gap: '1.5rem' }}>
                <span><strong>Last verified:</strong> {formatDate(facility.lastVerifiedAt)} {facility.freshness?.daysSince != null ? `(${facility.freshness.daysSince}d ago)` : ''}</span>
                <span><strong>Community verifications:</strong> {facility.verifiedByCount || 0}</span>
                <span><strong>Assigned operator:</strong> {facility.operatorName}</span>
              </div>
              {facility.freshness?.status === 'outdated' && (
                <div style={{ padding: '0.7rem 0.95rem', borderRadius: 10, background: 'var(--bad-soft)', color: 'var(--bad)', fontSize: '0.86rem', fontWeight: 600 }}>
                  Notice: This record has outdated verification information (&gt;45 days). Do not treat it as currently verified until re-checked.
                </div>
              )}
            </div>

            {/* Amenities & Accessibility */}
            <div className="grid-2">
              <div className="card stack-sm">
                <h3 className="row" style={{ gap: '0.4rem' }}><CheckCircle2 size={18} color="var(--brand)" /> Available Facilities</h3>
                <div className="fac-tags" style={{ marginTop: 4 }}>
                  {(facility.amenities || []).map((a) => (
                    <span key={a} className="badge badge-brand">{a}</span>
                  ))}
                </div>
                <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', marginTop: 8 }}>{facility.description}</p>
              </div>

              <div className="card stack-sm">
                <h3 className="row" style={{ gap: '0.4rem' }}><Accessibility size={18} color="var(--brand)" /> Accessibility Details</h3>
                <div className="fac-tags" style={{ marginTop: 4 }}>
                  {(facility.accessibilityFeatures || []).map((a) => (
                    <span key={a} className="badge badge-rain">{a}</span>
                  ))}
                </div>
                <div className="mono" style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', marginTop: 8 }}>
                  Coordinates: {facility.lat.toFixed(4)}, {facility.lng.toFixed(4)}
                </div>
              </div>
            </div>

            {/* Reviews */}
            <div className="card stack-md">
              <div className="row-between">
                <h3>Citizen Reviews ({facility.reviews?.length || 0})</h3>
                {facility.averageRating && (
                  <span className="badge badge-warn">
                    <Star size={13} fill="currentColor" /> {facility.averageRating} / 5
                  </span>
                )}
              </div>

              <form onSubmit={submitReview} className="stack-sm" style={{ padding: '1rem', borderRadius: 10, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}>
                <div className="row-between">
                  <strong style={{ fontSize: '0.88rem' }}>Add a review {user ? '' : '(Login required)'}</strong>
                  <select className="select" style={{ width: 'auto', padding: '0.3rem 0.6rem' }} value={rating} onChange={(e) => setRating(Number(e.target.value))}>
                    {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}
                  </select>
                </div>
                <textarea
                  className="textarea"
                  style={{ minHeight: 72 }}
                  placeholder="Share usability, cleanliness, or accessibility feedback..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  required
                />
                <div className="row" style={{ justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
                    {submitting ? 'Posting...' : 'Post Review'}
                  </button>
                </div>
              </form>

              {(facility.reviews || []).length === 0 ? (
                <p style={{ color: 'var(--ink-muted)', fontSize: '0.9rem' }}>No citizen reviews yet.</p>
              ) : (
                <div className="stack-sm">
                  {facility.reviews.map((r) => (
                    <div key={r.id} style={{ padding: '0.85rem', borderBottom: '1px solid var(--border)' }}>
                      <div className="row-between">
                        <strong>{r.userName}</strong>
                        <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                          {'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)} · {formatDate(r.createdAt)}
                        </span>
                      </div>
                      <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', marginTop: 4 }}>{r.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Verification History & Complaints */}
            <div className="grid-2">
              <div className="card stack-sm">
                <h3 className="row" style={{ gap: '0.4rem' }}><ShieldCheck size={17} color="var(--brand)" /> Recent Verifications</h3>
                {verifications.length === 0 ? (
                  <p style={{ color: 'var(--ink-muted)', fontSize: '0.88rem' }}>No verification records yet.</p>
                ) : (
                  verifications.map((v) => (
                    <div key={v.id} style={{ padding: '0.65rem 0', borderBottom: '1px solid var(--border)', fontSize: '0.86rem' }}>
                      <div className="row-between">
                        <strong>{v.userName}</strong>
                        <span className="mono" style={{ color: 'var(--ink-muted)', fontSize: '0.76rem' }}>{formatDate(v.createdAt)}</span>
                      </div>
                      <p style={{ color: 'var(--ink-secondary)' }}>{v.notes || `Observed status: ${v.statusObserved}`}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="card stack-sm">
                <h3 className="row" style={{ gap: '0.4rem' }}><Wrench size={17} color="var(--accent)" /> Issues &amp; Maintenance</h3>
                {complaints.length === 0 && maintenance.length === 0 ? (
                  <p style={{ color: 'var(--ink-muted)', fontSize: '0.88rem' }}>No reported issues or active maintenance.</p>
                ) : (
                  <>
                    {complaints.map((c) => (
                      <div key={c.id} style={{ padding: '0.65rem 0', borderBottom: '1px solid var(--border)', fontSize: '0.85rem' }}>
                        <div className="row-between">
                          <strong>{c.issueType}</strong>
                          <ComplaintStatusBadge status={c.status} />
                        </div>
                        <p style={{ color: 'var(--ink-secondary)', marginTop: 2 }}>{c.description}</p>
                      </div>
                    ))}
                    {maintenance.map((m) => (
                      <div key={m.id} style={{ padding: '0.65rem 0', borderBottom: '1px solid var(--border)', fontSize: '0.85rem' }}>
                        <div className="row-between">
                          <strong>{m.title}</strong>
                          <span className="badge badge-warn">{m.status}</span>
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>
          </div>

          <aside className="stack-md">
            <QRCodeCard facility={facility} />
            <div className="card stack-sm">
              <h4>Quick Actions</h4>
              <Link to={`/verify/${facility.qrCode}`} className="btn btn-primary">
                <ShieldCheck size={15} /> Verify Facility Condition
              </Link>
              <Link to={`/report?facilityId=${facility.id}`} className="btn btn-secondary">
                <AlertTriangle size={15} /> Report Problem
              </Link>
            </div>
          </aside>
        </div>
      </div>

      <style>{`
        @media (max-width: 960px) {
          .detail-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}
