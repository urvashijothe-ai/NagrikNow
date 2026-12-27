import React from 'react';
import { CheckCircle2, Clock, AlertTriangle, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function HealthScoreBadge({ score, size = 'sm' }) {
  const num = Number(score ?? 0);
  let tier = 'poor';
  if (num >= 80) tier = 'excellent';
  else if (num >= 65) tier = 'good';
  else if (num >= 45) tier = 'fair';

  return (
    <span
      className={`score-pill score-${tier}`}
      style={size === 'lg' ? { fontSize: '1.05rem', padding: '0.45rem 0.9rem' } : undefined}
      title="Health Score = Cleanliness 30% + Functionality 30% + Accessibility 20% + Maintenance 20%"
    >
      <ShieldCheck size={size === 'lg' ? 18 : 14} />
      {num}/100
    </span>
  );
}

export function FreshnessBadge({ freshness }) {
  const { lang } = useApp();
  const status = freshness?.status || 'outdated';
  if (status === 'recent') {
    return (
      <span className="badge badge-ok">
        <CheckCircle2 size={12} />
        {lang === 'hi' ? 'हाल ही में सत्यापित' : 'Recently verified'}
      </span>
    );
  }
  if (status === 'due') {
    return (
      <span className="badge badge-warn">
        <Clock size={12} />
        {lang === 'hi' ? 'सत्यापन आवश्यक' : 'Verification due'}
      </span>
    );
  }
  return (
    <span className="badge badge-bad">
      <AlertTriangle size={12} />
      {lang === 'hi' ? 'पुरानी जानकारी' : 'Outdated information'}
    </span>
  );
}

export function StatusBadge({ status }) {
  const { t } = useApp();
  if (status === 'open') return <span className="badge badge-ok">● {t.common.open}</span>;
  if (status === 'maintenance') return <span className="badge badge-warn">● {t.common.maintenance}</span>;
  return <span className="badge badge-bad">● {t.common.closed}</span>;
}

export function ComplaintStatusBadge({ status }) {
  const map = {
    Submitted: 'badge-neutral',
    'Under Review': 'badge-rain',
    Assigned: 'badge-brand',
    'In Progress': 'badge-warn',
    Resolved: 'badge-ok',
    Rejected: 'badge-bad',
  };
  return <span className={`badge ${map[status] || 'badge-neutral'}`}>{status}</span>;
}
