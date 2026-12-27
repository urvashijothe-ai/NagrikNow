import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { QrCode, ShieldCheck, Search, CheckCircle2, AlertTriangle, Award } from 'lucide-react';
import { apiRequest, formatDate } from '../lib/api';
import { useApp } from '../context/AppContext';
import { HealthScoreBadge, FreshnessBadge, StatusBadge } from '../components/Badges';

export function VerifyPage() {
  const { code: routeCode } = useParams();
  const navigate = useNavigate();
  const { user, refreshUser, showToast } = useApp();

  const [facilities, setFacilities] = useState([]);
  const [inputCode, setInputCode] = useState(routeCode || 'NN-IND-001');
  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useState([]);
  const [qrImg, setQrImg] = useState('');
  const [loading, setLoading] = useState(false);

  const [statusObserved, setStatusObserved] = useState('open');
  const [cleanliness, setCleanliness] = useState(80);
  const [functionality, setFunctionality] = useState(80);
  const [accessibility, setAccessibility] = useState(75);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resultMsg, setResultMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    apiRequest('/api/facilities')
      .then((d) => setFacilities(d.facilities || []))
      .catch(() => {});
  }, []);

  const lookupCode = useCallback(async (qr) => {
    if (!qr || !qr.trim()) return;
    setLoading(true);
    setErrorMsg('');
    setResultMsg(null);
    try {
      const data = await apiRequest(`/api/qr/${encodeURIComponent(qr.trim())}`);
      setSelected(data.facility);
      setHistory(data.history || []);
      setStatusObserved(data.facility.status || 'open');
      setCleanliness(data.facility.cleanlinessScore);
      setFunctionality(data.facility.functionalityScore);
      setAccessibility(data.facility.accessibilityScore);
      const url = `${window.location.origin}/verify/${data.facility.qrCode}`;
      const img = await QRCode.toDataURL(url, { width: 180, margin: 1 });
      setQrImg(img);
    } catch (err) {
      setSelected(null);
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    lookupCode(routeCode || 'NN-IND-001');
  }, [routeCode, lookupCode]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      showToast('Please log in as a citizen to submit QR verification.', 'error');
      navigate('/login');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    setResultMsg(null);
    try {
      const res = await apiRequest('/api/verifications', {
        method: 'POST',
        body: {
          qrCode: selected.qrCode,
          facilityId: selected.id,
          statusObserved,
          cleanlinessScore: Number(cleanliness),
          functionalityScore: Number(functionality),
          accessibilityScore: Number(accessibility),
          notes,
        },
      });
      setResultMsg(`Verification recorded! +15 points awarded (Total: ${res.points} pts). New Health Score: ${res.facility.healthScore}/100.`);
      setNotes('');
      await refreshUser();
      await lookupCode(selected.qrCode);
      showToast('Facility verified! +15 reward points earned.', 'success');
    } catch (err) {
      setErrorMsg(err.message);
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-shell">
      <section className="page-header">
        <div className="container page-header-inner">
          <div>
            <span className="badge badge-brand" style={{ marginBottom: '0.5rem' }}>
              <ShieldCheck size={12} /> Duplicate Protection Active (24h/facility)
            </span>
            <h1>QR Code Facility Verification</h1>
            <p>
              Scan or pick a demo facility QR code to confirm live cleanliness, working status, and accessibility. Earn +15 reward points per unique verification.
            </p>
          </div>
          {!user && (
            <Link to="/login" className="btn btn-primary">Log in to Verify</Link>
          )}
        </div>
      </section>

      <div className="container stack-lg">
        {/* Selector / Demo scanner */}
        <div className="card">
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              lookupCode(inputCode);
            }}
            style={{ gap: '0.75rem' }}
          >
            <div style={{ flex: 1, minWidth: 220 }}>
              <input
                className="input mono"
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value)}
                placeholder="Enter QR Code (e.g. NN-IND-001)"
              />
            </div>
            <select
              className="select"
              style={{ flex: 1, minWidth: 220 }}
              value={inputCode}
              onChange={(e) => {
                setInputCode(e.target.value);
                lookupCode(e.target.value);
              }}
            >
              <option value="">Quick-pick a demo facility QR...</option>
              {facilities.map((f) => (
                <option key={f.id} value={f.qrCode}>
                  {f.qrCode} — {f.name} ({f.city})
                </option>
              ))}
            </select>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <Search size={15} /> Identify
            </button>
          </form>
        </div>

        {errorMsg && (
          <div style={{ padding: '0.9rem 1.1rem', borderRadius: 12, background: 'var(--bad-soft)', color: 'var(--bad)', border: '1px solid #f4c7c3', fontWeight: 600 }}>
            <AlertTriangle size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            {errorMsg}
          </div>
        )}
        {resultMsg && (
          <div style={{ padding: '0.9rem 1.1rem', borderRadius: 12, background: 'var(--ok-soft)', color: 'var(--ok)', border: '1px solid #b8e1ca', fontWeight: 600 }}>
            <CheckCircle2 size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            {resultMsg}
          </div>
        )}

        {selected && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 340px', gap: '1.5rem', alignItems: 'start' }} className="verify-grid">
            <form className="card stack-md" onSubmit={handleSubmit}>
              <div className="row-between">
                <div>
                  <span className="demo-chip">{selected.qrCode} · DEMO</span>
                  <h2 style={{ marginTop: 6 }}>{selected.name}</h2>
                  <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>{selected.address}</p>
                </div>
                <HealthScoreBadge score={selected.healthScore} size="lg" />
              </div>

              <div className="row">
                <StatusBadge status={selected.status} />
                <FreshnessBadge freshness={selected.freshness} />
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid var(--border)' }} />

              <h3>Submit Citizen Field Verification</h3>

              <div className="field">
                <label>Observed Facility Status</label>
                <div className="row">
                  {['open', 'maintenance', 'closed'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`btn btn-sm ${statusObserved === st ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setStatusObserved(st)}
                    >
                      {st.charAt(0).toUpperCase() + st.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid-3">
                <div className="field">
                  <label>Cleanliness: <strong className="mono">{cleanliness}</strong>/100</label>
                  <input type="range" min="0" max="100" value={cleanliness} onChange={(e) => setCleanliness(e.target.value)} />
                </div>
                <div className="field">
                  <label>Functionality: <strong className="mono">{functionality}</strong>/100</label>
                  <input type="range" min="0" max="100" value={functionality} onChange={(e) => setFunctionality(e.target.value)} />
                </div>
                <div className="field">
                  <label>Accessibility: <strong className="mono">{accessibility}</strong>/100</label>
                  <input type="range" min="0" max="100" value={accessibility} onChange={(e) => setAccessibility(e.target.value)} />
                </div>
              </div>

              <div className="field">
                <label>Verification Notes (optional)</label>
                <textarea
                  className="textarea"
                  style={{ minHeight: 80 }}
                  placeholder="Describe water flow, lighting, cleanliness, or ramp condition..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div className="row-between">
                <span className="row" style={{ fontSize: '0.84rem', color: 'var(--brand)', fontWeight: 600 }}>
                  <Award size={16} /> Awards +15 points (max once per 24h per facility)
                </span>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  <ShieldCheck size={16} /> {submitting ? 'Submitting...' : 'Confirm Verification'}
                </button>
              </div>
            </form>

            <div className="stack-md">
              <div className="card stack-sm" style={{ alignItems: 'center', textAlign: 'center' }}>
                <div className="row" style={{ fontWeight: 700 }}><QrCode size={17} color="var(--brand)" /> Demo Scannable QR</div>
                {qrImg && <img src={qrImg} alt={selected.qrCode} style={{ width: 168, height: 168, borderRadius: 10, border: '1px solid var(--border)' }} />}
                <div className="mono" style={{ fontWeight: 700, color: 'var(--brand)' }}>{selected.qrCode}</div>
                <Link to={`/facilities/${selected.id}`} className="btn btn-secondary btn-sm">Open Facility Page</Link>
              </div>

              <div className="card stack-sm">
                <h3>Verification History ({history.length})</h3>
                {history.length === 0 ? (
                  <p style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>No verifications yet.</p>
                ) : (
                  history.map((h) => (
                    <div key={h.id} style={{ padding: '0.6rem 0', borderBottom: '1px solid var(--border)', fontSize: '0.83rem' }}>
                      <div className="row-between">
                        <strong>{h.userName}</strong>
                        <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>{formatDate(h.createdAt)}</span>
                      </div>
                      <div style={{ color: 'var(--ink-secondary)' }}>
                        Status: {h.statusObserved} · Clean {h.cleanlinessScore} · Func {h.functionalityScore}
                      </div>
                      {h.notes && <p style={{ color: 'var(--ink-muted)', marginTop: 2 }}>{h.notes}</p>}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @media (max-width: 960px) { .verify-grid { grid-template-columns: 1fr !important; } }
      `}</style>
    </div>
  );
}
