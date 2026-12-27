import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell,
} from 'recharts';
import { AlertCircle } from 'lucide-react';
import { apiRequest, formatDate } from '../lib/api';
import { FreshnessBadge, HealthScoreBadge } from '../components/Badges';

const COLORS = ['#115c3e', '#c86419', '#1a5a96', '#2a8a62', '#b45309', '#6b7c73'];

export function GapAnalysisPage() {
  const [city, setCity] = useState('All');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiRequest(`/api/gap-analysis?city=${city}`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [city]);

  return (
    <div className="page-shell">
      <section className="page-header">
        <div className="container page-header-inner">
          <div>
            <span className="demo-chip" style={{ marginBottom: '0.5rem' }}>
              <AlertCircle size={12} /> ILLUSTRATIVE DEMO ANALYSIS — NOT OFFICIAL CITY DATA
            </span>
            <h1>City Infrastructure Gap Analysis</h1>
            <p>Live analysis computed from stored sample records to highlight low-coverage categories, outdated verifications, maintenance backlogs, and citizen-reported problem zones.</p>
          </div>
          <select className="select" style={{ width: 'auto' }} value={city} onChange={(e) => setCity(e.target.value)}>
            <option value="All">Indore &amp; Ujjain Combined</option>
            <option value="Indore">Indore</option>
            <option value="Ujjain">Ujjain</option>
          </select>
        </div>
      </section>

      <div className="container stack-lg">
        {loading || !data ? (
          <div className="empty-state">Computing gap analysis from JSON records...</div>
        ) : (
          <>
            <div className="grid-4">
              <div className="kpi-card"><span className="kpi-label">Facilities Analyzed</span><span className="kpi-num">{data.summary.totalFacilities}</span></div>
              <div className="kpi-card"><span className="kpi-label">Avg Health Score</span><span className="kpi-num">{data.summary.avgHealth}/100</span></div>
              <div className="kpi-card"><span className="kpi-label">Needs Re-Verification</span><span className="kpi-num" style={{ color: 'var(--warn)' }}>{data.summary.needsVerificationCount}</span></div>
              <div className="kpi-card"><span className="kpi-label">Open Complaints</span><span className="kpi-num" style={{ color: 'var(--bad)' }}>{data.summary.openComplaints}</span></div>
            </div>

            <div className="grid-2">
              <div className="card stack-sm">
                <h3>Facility Coverage by Category</h3>
                <div style={{ width: '100%', height: 300 }}>
                  <ResponsiveContainer>
                    <BarChart data={data.byCategory} margin={{ top: 10, right: 12, left: -16, bottom: 52 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e1e5dd" />
                      <XAxis dataKey="shortName" angle={-32} textAnchor="end" interval={0} tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Facilities" fill="#115c3e" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="card stack-sm">
                <h3>Citizen-Reported Problem Breakdown</h3>
                <div style={{ width: '100%', height: 300 }}>
                  {data.issueBreakdown.length === 0 ? (
                    <div className="empty-state" style={{ marginTop: 40 }}>No complaints in this filter.</div>
                  ) : (
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie
                          data={data.issueBreakdown}
                          dataKey="count"
                          nameKey="issueType"
                          cx="50%"
                          cy="50%"
                          outerRadius={95}
                          label={({ issueType, count }) => `${issueType.split(' ')[0]} (${count})`}
                        >
                          {data.issueBreakdown.map((_, idx) => (
                            <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>

            {/* Underserved & Priority Zones */}
            <div className="card stack-sm">
              <h3>Zone Coverage &amp; Priority Ranking</h3>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Zone</th>
                      <th>Facilities</th>
                      <th>Avg Health</th>
                      <th>Open/Total Issues</th>
                      <th>Outdated</th>
                      <th>Priority Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.zones.map((z) => (
                      <tr key={z.zone}>
                        <td><strong>{z.zone}</strong></td>
                        <td className="mono">{z.facilities}</td>
                        <td><HealthScoreBadge score={z.avgHealth} /></td>
                        <td className="mono">{z.complaints}</td>
                        <td className="mono">{z.outdated}</td>
                        <td>
                          <span className={`badge ${z.priorityScore >= 35 ? 'badge-bad' : z.priorityScore >= 15 ? 'badge-warn' : 'badge-ok'}`}>
                            {z.priorityScore} pts
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Needs Verification & Pending Maintenance */}
            <div className="grid-2">
              <div className="card stack-sm">
                <h3>Unverified / Outdated Facilities ({data.unverifiedFacilities.length})</h3>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Facility</th><th>Freshness</th><th>Action</th></tr>
                    </thead>
                    <tbody>
                      {data.unverifiedFacilities.map((f) => (
                        <tr key={f.id}>
                          <td>
                            <div style={{ fontWeight: 700 }}>{f.name}</div>
                            <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>{f.city} · Last: {formatDate(f.lastVerifiedAt)}</div>
                          </td>
                          <td><FreshnessBadge freshness={f.freshness} /></td>
                          <td><Link to={`/verify/${f.qrCode}`} className="btn btn-secondary btn-sm">Verify</Link></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card stack-sm">
                <h3>Pending Maintenance Backlog ({data.pendingMaintenance.length})</h3>
                {data.pendingMaintenance.length === 0 ? (
                  <p style={{ color: 'var(--ink-muted)' }}>No pending maintenance tasks.</p>
                ) : (
                  data.pendingMaintenance.map((m) => (
                    <div key={m.id} style={{ padding: '0.75rem', borderRadius: 10, background: 'var(--surface-tint)', border: '1px solid var(--border)' }}>
                      <div className="row-between">
                        <strong>{m.title}</strong>
                        <span className="badge badge-warn">{m.status}</span>
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                        {m.facilityName} · Due: {m.dueDate}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
