import React, { useEffect, useState } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Upload, CheckCircle2, Award } from 'lucide-react';
import { apiRequest, ISSUE_TYPES } from '../lib/api';
import { useApp } from '../context/AppContext';

export function ReportPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, refreshUser, showToast } = useApp();

  const [facilities, setFacilities] = useState([]);
  const [facilityId, setFacilityId] = useState(params.get('facilityId') || '');
  const [issueType, setIssueType] = useState(ISSUE_TYPES[0]);
  const [priority, setPriority] = useState('Medium');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(null);

  useEffect(() => {
    apiRequest('/api/facilities')
      .then((d) => {
        const list = d.facilities || [];
        setFacilities(list);
        if (!params.get('facilityId') && list.length > 0) {
          setFacilityId(list[0].id);
        }
      })
      .catch(() => {});
  }, [params]);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setImage(null);
      setPreview('');
      return;
    }
    setImage(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      showToast('Please log in to submit a complaint.', 'error');
      navigate('/login');
      return;
    }
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('facilityId', facilityId);
      formData.append('issueType', issueType);
      formData.append('priority', priority);
      formData.append('description', description);
      if (image) formData.append('image', image);

      const res = await apiRequest('/api/complaints', {
        method: 'POST',
        body: formData,
      });
      setSubmitted(res);
      setDescription('');
      setImage(null);
      setPreview('');
      await refreshUser();
      showToast(`Complaint ${res.complaint.id} submitted! (+10 pts)`, 'success');
    } catch (err) {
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
            <h1>Report a Civic Issue</h1>
            <p>
              Help operators fix broken facilities, cleanliness gaps, unavailable drinking water, waterlogging, or accessibility barriers. Every report is persisted locally and tracked end-to-end.
            </p>
          </div>
          {!user && <Link to="/login" className="btn btn-primary">Log in to Report</Link>}
        </div>
      </section>

      <div className="container" style={{ maxWidth: 760 }}>
        {submitted ? (
          <div className="card stack-md" style={{ textAlign: 'center', padding: '2.5rem' }}>
            <CheckCircle2 size={44} color="var(--ok)" style={{ marginInline: 'auto' }} />
            <h2>Complaint Submitted Successfully</h2>
            <p style={{ color: 'var(--ink-secondary)' }}>
              Tracking ID: <strong className="mono" style={{ color: 'var(--brand)' }}>{submitted.complaint.id}</strong>
              <br />
              Status: <strong>{submitted.complaint.status}</strong> · You earned <strong>+10 reward points</strong> (Total: {submitted.points} pts).
            </p>
            <div className="row" style={{ justifyContent: 'center' }}>
              <Link to="/dashboard" className="btn btn-primary">Track in Dashboard</Link>
              <button type="button" className="btn btn-secondary" onClick={() => setSubmitted(null)}>
                Submit Another Report
              </button>
            </div>
          </div>
        ) : (
          <form className="card stack-md" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="report-facility">Select Facility</label>
              <select
                id="report-facility"
                className="select"
                value={facilityId}
                onChange={(e) => setFacilityId(e.target.value)}
                required
              >
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} — {f.city} ({f.category})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid-2">
              <div className="field">
                <label htmlFor="report-type">Issue Type</label>
                <select id="report-type" className="select" value={issueType} onChange={(e) => setIssueType(e.target.value)}>
                  {ISSUE_TYPES.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="report-priority">Priority</label>
                <select id="report-priority" className="select" value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="report-desc">Description</label>
              <textarea
                id="report-desc"
                className="textarea"
                placeholder="Describe what is broken, missing, or unsafe so the assigned operator can resolve it quickly..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="report-image">Optional Photo Evidence (max 4 MB)</label>
              <label
                htmlFor="report-image"
                style={{
                  border: '1.5px dashed var(--border-strong)',
                  borderRadius: 12,
                  padding: '1.25rem',
                  textAlign: 'center',
                  cursor: 'pointer',
                  background: 'var(--surface-tint)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.4rem',
                }}
              >
                <Upload size={22} color="var(--brand)" />
                <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>
                  {image ? image.name : 'Click to attach an image (JPG, PNG, WebP)'}
                </span>
                <input id="report-image" type="file" accept="image/*" onChange={handleFile} className="sr-only" />
              </label>
              {preview && (
                <img src={preview} alt="Preview" style={{ maxHeight: 200, borderRadius: 10, marginTop: 8, objectFit: 'cover' }} />
              )}
            </div>

            <div className="row-between">
              <span className="row" style={{ fontSize: '0.84rem', color: 'var(--brand)', fontWeight: 600 }}>
                <Award size={16} /> Awards +10 citizen points on submission
              </span>
              <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
                <AlertTriangle size={16} /> {submitting ? 'Submitting...' : 'Submit Complaint'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
