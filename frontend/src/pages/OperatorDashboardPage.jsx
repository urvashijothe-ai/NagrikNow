import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Wrench, Building2, FileWarning, CheckCircle2, Plus } from 'lucide-react';
import { apiRequest, COMPLAINT_STATUSES, formatDate } from '../lib/api';
import { useApp } from '../context/AppContext';
import { HealthScoreBadge, FreshnessBadge, StatusBadge, ComplaintStatusBadge } from '../components/Badges';

export function OperatorDashboardPage() {
  const { showToast } = useApp();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('facilities');
  const [editingFac, setEditingFac] = useState(null);
  const [newTask, setNewTask] = useState({ facilityId: '', title: '', priority: 'Medium', notes: '' });

  const load = useCallback(async () => {
    try {
      const res = await apiRequest('/api/operator/dashboard');
      setData(res);
      if (res.facilities.length > 0 && !newTask.facilityId) {
        setNewTask((t) => ({ ...t, facilityId: res.facilities[0].id }));
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
  }, [load]);

  const updateFacility = async (e) => {
    e.preventDefault();
    try {
      await apiRequest(`/api/operator/facilities/${editingFac.id}`, {
        method: 'PATCH',
        body: {
          status: editingFac.status,
          cleanlinessScore: editingFac.cleanlinessScore,
          functionalityScore: editingFac.functionalityScore,
          accessibilityScore: editingFac.accessibilityScore,
          maintenanceScore: editingFac.maintenanceScore,
          openingHours: editingFac.openingHours,
        },
      });
      setEditingFac(null);
      showToast('Facility status & condition updated!', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const updateComplaint = async (id, status) => {
    try {
      await apiRequest(`/api/complaints/${id}/status`, {
        method: 'PATCH',
        body: { status, note: `Updated by operator to ${status}.` },
      });
      showToast(`Complaint ${id} marked ${status}.`, 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const createMaintenance = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/api/operator/maintenance', { method: 'POST', body: newTask });
      setNewTask({ ...newTask, title: '', notes: '' });
      showToast('Maintenance request added.', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const updateMaintenanceStatus = async (id, status) => {
    try {
      await apiRequest(`/api/operator/maintenance/${id}`, { method: 'PATCH', body: { status } });
      showToast(`Maintenance task set to ${status}.`, 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (!data) {
    return <div className="container" style={{ padding: '4rem 0', textAlign: 'center' }}>Loading operator panel...</div>;
  }

  return (
    <div className="page-shell">
      <section className="page-header">
        <div className="container page-header-inner">
          <div>
            <span className="badge badge-warn" style={{ marginBottom: 6 }}>Operator Panel · Scoped Access</span>
            <h1>{data.operator.name} — {data.operator.city}</h1>
            <p>{data.operator.zone || 'Assigned Zone'} · You can only view and manage facilities assigned to your operator account.</p>
          </div>
        </div>
      </section>

      <div className="container stack-lg">
        <div className="grid-4">
          <div className="kpi-card"><span className="kpi-label">Assigned Facilities</span><span className="kpi-num">{data.stats.assignedCount}</span></div>
          <div className="kpi-card"><span className="kpi-label">Open Facilities</span><span className="kpi-num" style={{ color: 'var(--ok)' }}>{data.stats.openCount}</span></div>
          <div className="kpi-card"><span className="kpi-label">Pending Complaints</span><span className="kpi-num" style={{ color: 'var(--bad)' }}>{data.stats.pendingComplaints}</span></div>
          <div className="kpi-card"><span className="kpi-label">Pending Maintenance</span><span className="kpi-num" style={{ color: 'var(--warn)' }}>{data.stats.pendingMaintenance}</span></div>
        </div>

        <div className="tabs">
          <button type="button" className={`tab-btn ${tab === 'facilities' ? 'active' : ''}`} onClick={() => setTab('facilities')}>
            <Building2 size={14} /> Assigned Facilities
          </button>
          <button type="button" className={`tab-btn ${tab === 'complaints' ? 'active' : ''}`} onClick={() => setTab('complaints')}>
            <FileWarning size={14} /> Complaints ({data.complaints.length})
          </button>
          <button type="button" className={`tab-btn ${tab === 'maintenance' ? 'active' : ''}`} onClick={() => setTab('maintenance')}>
            <Wrench size={14} /> Maintenance ({data.maintenance.length})
          </button>
          <button type="button" className={`tab-btn ${tab === 'verifications' ? 'active' : ''}`} onClick={() => setTab('verifications')}>
            <CheckCircle2 size={14} /> Verification History
          </button>
        </div>

        {tab === 'facilities' && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>Facility</th><th>Status</th><th>Health</th><th>Freshness</th><th>Action</th></tr>
              </thead>
              <tbody>
                {data.facilities.map((f) => (
                  <tr key={f.id}>
                    <td>
                      <Link to={`/facilities/${f.id}`} style={{ fontWeight: 700, color: 'var(--brand)' }}>{f.name}</Link>
                      <div style={{ fontSize: '0.77rem', color: 'var(--ink-muted)' }}>{f.category} · {f.zone}</div>
                    </td>
                    <td><StatusBadge status={f.status} /></td>
                    <td><HealthScoreBadge score={f.healthScore} /></td>
                    <td><FreshnessBadge freshness={f.freshness} /></td>
                    <td>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingFac({ ...f })}>
                        Update Condition
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'complaints' && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>ID</th><th>Facility</th><th>Issue</th><th>Status</th><th>Update Status</th></tr>
              </thead>
              <tbody>
                {data.complaints.map((c) => (
                  <tr key={c.id}>
                    <td className="mono"><strong>{c.id}</strong></td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{c.facilityName}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>{c.description}</div>
                    </td>
                    <td>{c.issueType}</td>
                    <td><ComplaintStatusBadge status={c.status} /></td>
                    <td>
                      <select
                        className="select"
                        style={{ width: 'auto', fontSize: '0.82rem', padding: '0.35rem 0.6rem' }}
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

        {tab === 'maintenance' && (
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card stack-sm">
              <h3>Maintenance Requests</h3>
              {data.maintenance.map((m) => (
                <div key={m.id} style={{ padding: '0.85rem', borderRadius: 10, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}>
                  <div className="row-between">
                    <strong>{m.title}</strong>
                    <select
                      className="select"
                      style={{ width: 'auto', fontSize: '0.8rem', padding: '0.28rem 0.55rem' }}
                      value={m.status}
                      onChange={(e) => updateMaintenanceStatus(m.id, e.target.value)}
                    >
                      <option value="Pending">Pending</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                    {m.facilityName} · Priority: {m.priority} · Due: {m.dueDate}
                  </div>
                  {m.notes && <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 3 }}>{m.notes}</div>}
                </div>
              ))}
            </div>

            <form className="card stack-md" onSubmit={createMaintenance}>
              <h3 className="row" style={{ gap: '0.4rem' }}><Plus size={18} /> Log Maintenance Task</h3>
              <div className="field">
                <label>Assigned Facility</label>
                <select className="select" value={newTask.facilityId} onChange={(e) => setNewTask({ ...newTask, facilityId: e.target.value })} required>
                  {data.facilities.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Task Title</label>
                <input className="input" value={newTask.title} onChange={(e) => setNewTask({ ...newTask, title: e.target.value })} placeholder="e.g., Replace broken tap valve" required />
              </div>
              <div className="field">
                <label>Priority</label>
                <select className="select" value={newTask.priority} onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>
              <div className="field">
                <label>Notes</label>
                <textarea className="textarea" style={{ minHeight: 72 }} value={newTask.notes} onChange={(e) => setNewTask({ ...newTask, notes: e.target.value })} />
              </div>
              <button type="submit" className="btn btn-primary">Create Task</button>
            </form>
          </div>
        )}

        {tab === 'verifications' && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>Facility</th><th>Citizen</th><th>Observed</th><th>Scores</th><th>Date</th></tr>
              </thead>
              <tbody>
                {data.verifications.map((v) => (
                  <tr key={v.id}>
                    <td><strong>{v.facilityName}</strong></td>
                    <td>{v.userName}</td>
                    <td>{v.statusObserved}</td>
                    <td className="mono" style={{ fontSize: '0.82rem' }}>C:{v.cleanlinessScore} F:{v.functionalityScore} A:{v.accessibilityScore}</td>
                    <td className="mono" style={{ fontSize: '0.8rem' }}>{formatDate(v.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Facility Modal */}
      {editingFac && (
        <div className="modal-backdrop" onClick={() => setEditingFac(null)}>
          <form className="modal-card stack-md" onClick={(e) => e.stopPropagation()} onSubmit={updateFacility}>
            <h3>Update Condition: {editingFac.name}</h3>
            <div className="grid-2">
              <div className="field">
                <label>Status</label>
                <select className="select" value={editingFac.status} onChange={(e) => setEditingFac({ ...editingFac, status: e.target.value })}>
                  <option value="open">Open</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
              <div className="field">
                <label>Opening Hours</label>
                <input className="input" value={editingFac.openingHours} onChange={(e) => setEditingFac({ ...editingFac, openingHours: e.target.value })} />
              </div>
            </div>
            <div className="grid-2">
              {['cleanlinessScore', 'functionalityScore', 'accessibilityScore', 'maintenanceScore'].map((field) => (
                <div key={field} className="field">
                  <label>{field.replace('Score', '')}: <strong className="mono">{editingFac[field]}</strong></label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={editingFac[field]}
                    onChange={(e) => setEditingFac({ ...editingFac, [field]: Number(e.target.value) })}
                  />
                </div>
              ))}
            </div>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setEditingFac(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save Condition</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
