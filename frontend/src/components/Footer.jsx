import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';

export function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="grid-4" style={{ gap: '2rem' }}>
          <div className="stack-sm">
            <div className="row" style={{ color: '#fff', fontWeight: 800, fontSize: '1.15rem' }}>
              <span className="brand-mark" style={{ width: 32, height: 32 }}>
                <MapPin size={17} />
              </span>
              NagrikNow
            </div>
            <p style={{ fontSize: '0.86rem', color: '#b7c5bd', maxWidth: '30ch' }}>
              Your City. Your Facilities. Your Convenience. Smart public infrastructure discovery, QR verification, and climate resilience platform.
            </p>
          </div>
          <div>
            <h4>Discover</h4>
            <Link to="/explore">Explore Facilities</Link>
            <Link to="/neednow">NeedNow Finder</Link>
            <Link to="/climate">Climate Resilience</Link>
            <Link to="/gap-analysis">City Gap Analysis</Link>
          </div>
          <div>
            <h4>Participate</h4>
            <Link to="/verify">QR Verification</Link>
            <Link to="/report">Report an Issue</Link>
            <Link to="/dashboard">Citizen Dashboard</Link>
            <Link to="/signup">Create Citizen Account</Link>
          </div>
          <div>
            <h4>Governance (Demo)</h4>
            <Link to="/operator">Operator Panel</Link>
            <Link to="/admin">Admin Dashboard</Link>
            <Link to="/login">Demo Credentials & Login</Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 NagrikNow — Built for Hackathon Demonstration</span>
          <span>Sample data for Indore &amp; Ujjain is clearly marked DEMO DATA. Powered by OpenStreetMap, Leaflet &amp; local JSON storage.</span>
        </div>
      </div>
    </footer>
  );
}
