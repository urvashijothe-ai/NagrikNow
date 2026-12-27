import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { Shield, Building2, Users, FileWarning, Activity, Plus, Trash2 } from 'lucide-react';
import { apiRequest, CATEGORIES, COMPLAINT_STATUSES, formatDate } from '../lib/api';
import { useApp } from '../context/AppContext';
import { HealthScoreBadge, StatusBadge, ComplaintStatusBadge } from '../components/Badges';

export function AdminDashboardPage() {
  const { showToast } = useApp();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('overview');
  const [newFac, setNewFac] = useState({
    name: '', category: CATEGORIES[0], city: 'Indore', zone: 'Zone 1', address: '', openingHours: '06:00 AM - 09:00 PM', assignedOperatorId: '',
  });
  const [newOp, setNewOp] = useState({ name: '', email: '', password: '', city: 'Indore', zone: '' });

  const load = useCallback(async () => {
    try {
      const res = await apiRequest('/api/admin/dashboard');
      setData(res);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const addFacility = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/facilities', { method: 'POST', body: newFac });
      setNewFac({ name: '', category: CATEGORIES[0], city: 'Indore', zone: 'Zone 1', address: '', openingHours: '06:00 AM - 09:00 PM', assignedOperatorId: '' });
      showToast('Facility created & persisted to JSON store!', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const deleteFacility = async (id, name) => {
    if (!window.confirm(`Remove "${name}"?`)) return;
    try {
      await apiRequest(`/api/admin/facilities/${id}`, { method: 'DELETE' });
      showToast('Facility deleted.', 'info');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const assignOperator = async (facilityId, assignedOperatorId) => {
    try {
      await apiRequest(`/api/admin/facilities/${facilityId}`, {
        method: 'PUT',
        body: { assignedOperatorId },
      });
      showToast('Operator assignment updated.', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const updateComplaint = async (id, status) => {
    try {
      await apiRequest(`/api/complaints/${id}/status`, {
        method: 'PATCH',
        body: { status, note: `Admin updated status to ${status}.` },
      });
      showToast(`Complaint ${id} updated to ${status}.`, 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const addOperator = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/operators', { method: 'POST', body: newOp });
      setNewOp({ name: '', email: '', password: '', city: 'Indore', zone: '' });
      showToast('Operator account created!', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (!data) {
    return <div className="container" style={{ padding: '4rem 0', textAlign: 'center' }}>Loading admin console...</div>;
  }

  return (
    <div className="page-shell">
      <section className="page-header">
        <div className="container page-header-inner">
          <div>
            <span className="badge badge-bad" style={{ marginBottom: 6 }}><Shield size={12} /> Admin Governance Console · Live JSON Metrics</span>
            <h1>NagrikNow Command Center</h1>
            <p>Every count, chart, and table below is dynamically calculated from persistent local JSON files — zero hardcoded numbers.</p>
          </div>
          <Link to="/gap-analysis" className="btn btn-secondary">Open City Gap Analysis</Link>
        </div>
      </section>

      <div className="container stack-lg">
        <div className="grid-5">
          <div className="kpi-card"><span className="kpi-label">Total Facilities</span><span className="kpi-num">{data.stats.totalFacilities}</span></div>
          <div className="kpi-card"><span className="kpi-label">Citizens</span><span className="kpi-num">{data.stats.totalCitizens}</span></div>
          <div className="kpi-card"><span className="kpi-label">Total Complaints</span><span className="kpi-num">{data.stats.totalComplaints}</span></div>
          <div className="kpi-card"><span className="kpi-label">Pending Complaints</span><span className="kpi-num" style={{ color: 'var(--warn)' }}>{data.stats.pendingComplaints}</span></div>
          <div className="kpi-card"><span className="kpi-label">Resolved</span><span className="kpi-num" style={{ color: 'var(--ok)' }}>{data.stats.resolvedComplaints}</span></div>
        </div>

        <div className="tabs">
          <button type="button" className={`tab-btn ${tab === 'overview' ? 'active' : ''}`} onClick={() => setTab('overview')}>
            <Activity size={14} /> Analytics &amp; Activity
          </button>
          <button type="button" className={`tab-btn ${tab === 'facilities' ? 'active' : ''}`} onClick={() => setTab('facilities')}>
            <Building2 size={14} /> Facilities ({data.facilities.length})
          </button>
          <button type="button" className={`tab-btn ${tab === 'complaints' ? 'active' : ''}`} onClick={() => setTab('complaints')}>
            <FileWarning size={14} /> Complaints ({data.complaints.length})
          </button>
          <button type="button" className={`tab-btn ${tab === 'operators' ? 'active' : ''}`} onClick={() => setTab('operators')}>
            <Users size={14} /> Operators ({data.operators.length})
          </button>
        </div>

        {tab === 'overview' && (
          <div className="stack-lg">
            <div className="grid-2">
              <div className="card stack-sm">
                <h3>Facilities by Category</h3>
                <div style={{ width: '100%', height: 290 }}>
                  <ResponsiveContainer>
                    <BarChart data={data.categoryBreakdown} margin={{ top: 10, right: 12, left: -16, bottom: 58 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e1e5dd" />
                      <XAxis dataKey="category" angle={-34} textAnchor="end" interval={0} tick={{ fontSize: 10 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#115c3e" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="card stack-sm">
                <h3>Complaints by Status</h3>
                <div style={{ width: '100%', height: 290 }}>
                  <ResponsiveContainer>
                    <BarChart data={data.complaintsByStatus} margin={{ top: 10, right: 12, left: -16, bottom: 32 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e1e5dd" />
                      <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#c86419" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="card stack-sm">
              <h3>Recent Platform Activities</h3>
              {data.recentActivities.map((a) => (
                <div key={a.id} className="row-between" style={{ padding: '0.6rem 0', borderBottom: '1px solid var(--border)', fontSize: '0.86rem' }}>
                  <span><strong>{a.userName}</strong> ({a.role}): {a.message}</span>
                  <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>{formatDate(a.createdAt)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'facilities' && (
          <div className="stack-lg">
            <form className="card stack-md" onSubmit={addFacility}>
              <h3 className="row" style={{ gap: '0.4rem' }}><Plus size={18} /> Add New Facility (Demo Store)</h3>
              <div className="grid-3">
                <input className="input" placeholder="Facility Name" value={newFac.name} onChange={(e) => setNewFac({ ...newFac, name: e.target.value })} required />
                <select className="select" value={newFac.category} onChange={(e) => setNewFac({ ...newFac, category: e.target.value })}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select className="select" value={newFac.city} onChange={(e) => setNewFac({ ...newFac, city: e.target.value })}>
                  <option value="Indore">Indore</option>
                  <option value="Ujjain">Ujjain</option>
                </select>
              </div>
              <div className="grid-3">
                <input className="input" placeholder="Address / Landmark" value={newFac.address} onChange={(e) => setNewFac({ ...newFac, address: e.target.value })} required />
                <input className="input" placeholder="Zone (e.g., Zone 2)" value={newFac.zone} onChange={(e) => setNewFac({ ...newFac, zone: e.target.value })} />
                <select className="select" value={newFac.assignedOperatorId} onChange={(e) => setNewFac({ ...newFac, assignedOperatorId: e.target.value })}>
                  <option value="">Assign Operator (optional)</option>
                  {data.operators.map((op) => <option key={op.id} value={op.id}>{op.name} ({op.city})</option>)}
                </select>
              </div>
              <div className="row" style={{ justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary">Create Facility</button>
              </div>
            </form>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Facility</th><th>City</th><th>Status</th><th>Health</th><th>Operator</th><th>Remove</th></tr>
                </thead>
                <tbody>
                  {data.facilities.map((f) => (
                    <tr key={f.id}>
                      <td>
                        <Link to={`/facilities/${f.id}`} style={{ fontWeight: 700, color: 'var(--brand)' }}>{f.name}</Link>
                        <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>{f.category} · {f.qrCode}</div>
                      </td>
                      <td>{f.city}</td>
                      <td><StatusBadge status={f.status} /></td>
                      <td><HealthScoreBadge score={f.healthScore} /></td>
                      <td>
                        <select
                          className="select"
                          style={{ width: 'auto', fontSize: '0.8rem', padding: '0.3rem 0.55rem' }}
                          value={f.assignedOperatorId || ''}
                          onChange={(e) => assignOperator(f.id, e.target.value)}
                        >
                          <option value="">Unassigned</option>
                          {data.operators.map((op) => <option key={op.id} value={op.id}>{op.name}</option>)}
                        </select>
                      </td>
                      <td>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => deleteFacility(f.id, f.name)}>
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'complaints' && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>ID</th><th>Facility</th><th>Citizen</th><th>Issue</th><th>Status</th><th>Change</th></tr>
              </thead>
              <tbody>
                {data.complaints.map((c) => (
                  <tr key={c.id}>
                    <td className="mono"><strong>{c.id}</strong></td>
                    <td>{c.facilityName} ({c.city})</td>
                    <td>{c.userName}</td>
                    <td>{c.issueType}</td>
                    <td><ComplaintStatusBadge status={c.status} /></td>
                    <td>
                      <select
                        className="select"
                        style={{ width: 'auto', fontSize: '0.8rem', padding: '0.3rem 0.55rem' }}
                        value={c.status}
                        onChange={(e) => updateComplaint(c.id, e.target.value)}
                      >
                        {COMPLAINT_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'operators' && (
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card stack-sm">
              <h3>Active Operators</h3>
              {data.operators.map((op) => (
                <div key={op.id} style={{ padding: '0.85rem', borderRadius: 10, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}>
                  <div className="row-between">
                    <strong>{op.name}</strong>
                    <span className="badge badge-brand">{op.assignedCount} facilities</span>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>{op.email}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{op.city} · {op.zone}</div>
                </div>
              ))}
            </div>

            <form className="card stack-md" onSubmit={addOperator}>
              <h3>Create Operator Account (Admin Only)</h3>
              <div className="field">
                <label>Full Name</label>
                <input className="input" value={newOp.name} onChange={(e) => setNewOp({ ...newOp, name: e.target.value })} required />
              </div>
              <div className="field">
                <label>Email</label>
                <input className="input" type="email" value={newOp.email} onChange={(e) => setNewOp({ ...newOp, email: e.target.value })} required />
              </div>
              <div className="grid-2">
                <div className="field">
                  <label>City</label>
                  <select className="select" value={newOp.city} onChange={(e) => setNewOp({ ...newOp, city: e.target.value })}>
                    <option value="Indore">Indore</option>
                    <option value="Ujjain">Ujjain</option>
                  </select>
                </div>
                <div className="field">
                  <label>Zone</label>
                  <input className="input" value={newOp.zone} onChange={(e) => setNewOp({ ...newOp, zone: e.target.value })} placeholder="e.g., West Zone" />
                </div>
              </div>
              <div className="field">
                <label>Initial Password</label>
                <input className="input" type="password" minLength={6} value={newOp.password} onChange={(e) => setNewOp({ ...newOp, password: e.target.value })} required />
              </div>
              <button type="submit" className="btn btn-primary">Create Operator</button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
