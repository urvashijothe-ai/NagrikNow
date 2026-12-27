import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Award, Bell, Bookmark, CheckCircle2, FileWarning, ShieldCheck, Activity, User } from 'lucide-react';
import { apiRequest, formatDate } from '../lib/api';
import { useApp } from '../context/AppContext';
import { ComplaintStatusBadge, HealthScoreBadge } from '../components/Badges';
import { FacilityCard } from '../components/FacilityCard';

export function CitizenDashboardPage() {
  const { user, refreshUser, showToast } = useApp();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('overview');
  const [profileForm, setProfileForm] = useState({ name: '', city: 'Indore', phone: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiRequest('/api/citizen/dashboard');
      setData(res);
      setProfileForm({
        name: res.profile.name || '',
        city: res.profile.city || 'Indore',
        phone: res.profile.phone || '',
      });
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const markAllRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
    showToast('All notifications marked read.', 'success');
    load();
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/auth/profile', { method: 'PUT', body: profileForm });
      await refreshUser();
      await load();
      showToast('Profile updated!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUnsave = async (facilityId) => {
    await apiRequest(`/api/facilities/${facilityId}/save`, { method: 'POST' });
    showToast('Removed from saved facilities.', 'info');
    load();
  };

  if (!data) {
    return <div className="container" style={{ padding: '4rem 0', textAlign: 'center' }}>Loading dashboard...</div>;
  }

  return (
    <div className="page-shell">
      <section className="page-header">
        <div className="container page-header-inner">
          <div>
            <span className="badge badge-brand" style={{ marginBottom: 6 }}>Citizen Dashboard</span>
            <h1>Welcome, {data.profile.name}</h1>
            <p>{data.profile.city} · {data.profile.email} · All data loaded live from local JSON storage.</p>
          </div>
          <div className="row">
            <Link to="/verify" className="btn btn-secondary"><ShieldCheck size={15} /> Verify Facility</Link>
            <Link to="/report" className="btn btn-primary"><FileWarning size={15} /> Report Issue</Link>
          </div>
        </div>
      </section>

      <div className="container stack-lg">
        <div className="grid-4">
          <div className="kpi-card"><span className="kpi-label">Reward Points</span><span className="kpi-num" style={{ color: 'var(--brand)' }}>{data.points}</span></div>
          <div className="kpi-card"><span className="kpi-label">Saved Facilities</span><span className="kpi-num">{data.savedFacilities.length}</span></div>
          <div className="kpi-card"><span className="kpi-label">Submitted Complaints</span><span className="kpi-num">{data.complaints.length}</span></div>
          <div className="kpi-card"><span className="kpi-label">Verifications</span><span className="kpi-num">{data.verifications.length}</span></div>
        </div>

        <div className="tabs">
          {[
            { id: 'overview', label: 'Overview & Badges', icon: Award },
            { id: 'saved', label: `Saved (${data.savedFacilities.length})`, icon: Bookmark },
            { id: 'complaints', label: `Complaints (${data.complaints.length})`, icon: FileWarning },
            { id: 'verifications', label: `Verifications (${data.verifications.length})`, icon: CheckCircle2 },
            { id: 'notifications', label: `Notifications (${data.unreadCount})`, icon: Bell },
            { id: 'profile', label: 'Profile', icon: User },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.id} type="button" className={`tab-btn ${tab === item.id ? 'active' : ''}`} onClick={() => setTab(item.id)}>
                <Icon size={14} /> {item.label}
              </button>
            );
          })}
        </div>

        {tab === 'overview' && (
          <div className="grid-2">
            <div className="card stack-md">
              <h3>Your Reward Badges</h3>
              <div className="grid-2">
                {data.badges.map((b) => (
                  <div
                    key={b.id}
                    style={{
                      padding: '0.9rem',
                      borderRadius: 12,
                      border: `1px solid ${b.earned ? '#b8e1ca' : 'var(--border)'}`,
                      background: b.earned ? 'var(--ok-soft)' : 'var(--surface-tint)',
                      opacity: b.earned ? 1 : 0.72,
                    }}
                  >
                    <div className="row-between">
                      <Award size={20} color={b.earned ? 'var(--ok)' : 'var(--ink-muted)'} />
                      <span className={`badge ${b.earned ? 'badge-ok' : 'badge-neutral'}`}>
                        {b.earned ? 'Earned' : b.requirement}
                      </span>
                    </div>
                    <strong style={{ display: 'block', marginTop: 8 }}>{b.name}</strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="card stack-sm">
              <h3 className="row" style={{ gap: '0.4rem' }}><Activity size={18} color="var(--brand)" /> Activity History</h3>
              {data.activities.length === 0 ? (
                <p style={{ color: 'var(--ink-muted)' }}>Start verifying or reporting facilities to build your activity log.</p>
              ) : (
                data.activities.slice(0, 10).map((a) => (
                  <div key={a.id} style={{ padding: '0.6rem 0', borderBottom: '1px solid var(--border)', fontSize: '0.86rem' }}>
                    <div>{a.message}</div>
                    <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>{formatDate(a.createdAt)}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'saved' && (
          data.savedFacilities.length === 0 ? (
            <div className="empty-state stack-sm" style={{ alignItems: 'center' }}>
              <p>No saved facilities yet.</p>
              <Link to="/explore" className="btn btn-primary btn-sm">Explore Facilities</Link>
            </div>
          ) : (
            <div className="grid-3">
              {data.savedFacilities.map((f) => (
                <FacilityCard key={f.id} facility={{ ...f, isSaved: true }} onToggleSave={handleUnsave} />
              ))}
            </div>
          )
        )}

        {tab === 'complaints' && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>ID</th><th>Facility</th><th>Issue</th><th>Status</th><th>Updated</th></tr>
              </thead>
              <tbody>
                {data.complaints.length === 0 ? (
                  <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>No complaints submitted yet.</td></tr>
                ) : (
                  data.complaints.map((c) => (
                    <tr key={c.id}>
                      <td className="mono"><strong>{c.id}</strong></td>
                      <td>
                        <Link to={`/facilities/${c.facilityId}`} style={{ fontWeight: 700, color: 'var(--brand)' }}>{c.facilityName}</Link>
                        <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{c.description.slice(0, 72)}...</div>
                      </td>
                      <td>{c.issueType}</td>
                      <td><ComplaintStatusBadge status={c.status} /></td>
                      <td className="mono" style={{ fontSize: '0.8rem' }}>{formatDate(c.updatedAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'verifications' && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>Facility</th><th>QR Code</th><th>Status Observed</th><th>Scores</th><th>Points</th><th>Date</th></tr>
              </thead>
              <tbody>
                {data.verifications.length === 0 ? (
                  <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>No QR verifications submitted yet.</td></tr>
                ) : (
                  data.verifications.map((v) => (
                    <tr key={v.id}>
                      <td><Link to={`/facilities/${v.facilityId}`} style={{ fontWeight: 700, color: 'var(--brand)' }}>{v.facilityName}</Link></td>
                      <td className="mono">{v.qrCode}</td>
                      <td>{v.statusObserved}</td>
                      <td><HealthScoreBadge score={Math.round((v.cleanlinessScore + v.functionalityScore + v.accessibilityScore) / 3)} /></td>
                      <td><span className="badge badge-ok">+{v.pointsAwarded} pts</span></td>
                      <td className="mono" style={{ fontSize: '0.8rem' }}>{formatDate(v.createdAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'notifications' && (
          <div className="card stack-sm">
            <div className="row-between">
              <h3>In-App Notifications</h3>
              {data.unreadCount > 0 && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={markAllRead}>Mark all read</button>
              )}
            </div>
            {data.notifications.length === 0 ? (
              <p style={{ color: 'var(--ink-muted)' }}>No notifications yet.</p>
            ) : (
              data.notifications.map((n) => (
                <div
                  key={n.id}
                  style={{
                    padding: '0.85rem',
                    borderRadius: 10,
                    background: n.read ? 'var(--surface-tint)' : 'var(--brand-soft)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div className="row-between">
                    <strong>{n.title}</strong>
                    <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>{formatDate(n.createdAt)}</span>
                  </div>
                  <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', marginTop: 3 }}>{n.message}</p>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'profile' && (
          <form className="card stack-md" style={{ maxWidth: 520 }} onSubmit={saveProfile}>
            <h3>Profile Settings</h3>
            <div className="field">
              <label>Full Name</label>
              <input className="input" value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} required />
            </div>
            <div className="field">
              <label>Email (read-only)</label>
              <input className="input" value={user?.email || data.profile.email} disabled />
            </div>
            <div className="grid-2">
              <div className="field">
                <label>Preferred City</label>
                <select className="select" value={profileForm.city} onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}>
                  <option value="Indore">Indore</option>
                  <option value="Ujjain">Ujjain</option>
                </select>
              </div>
              <div className="field">
                <label>Phone</label>
                <input className="input" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} />
              </div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
