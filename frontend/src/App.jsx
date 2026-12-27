import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { NagrikAI } from './components/NagrikAI';

import { HomePage } from './pages/HomePage';
import { ExplorePage } from './pages/ExplorePage';
import { FacilityDetailPage } from './pages/FacilityDetailPage';
import { NeedNowPage } from './pages/NeedNowPage';
import { ClimatePage } from './pages/ClimatePage';
import { VerifyPage } from './pages/VerifyPage';
import { ReportPage } from './pages/ReportPage';
import { GapAnalysisPage } from './pages/GapAnalysisPage';
import { LoginPage, SignupPage } from './pages/AuthPages';
import { CitizenDashboardPage } from './pages/CitizenDashboardPage';
import { OperatorDashboardPage } from './pages/OperatorDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

function ProtectedRoute({ children, roles }) {
  const { user, authLoading } = useApp();
  if (authLoading) {
    return <div className="container" style={{ padding: '4rem 0', textAlign: 'center' }}>Checking session...</div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="container" style={{ padding: '4rem 0' }}>
        <div className="empty-state stack-sm" style={{ alignItems: 'center' }}>
          <h2>Access Restricted</h2>
          <p>This area requires role: <strong>{roles.join(' or ')}</strong>. You are signed in as <strong>{user.role}</strong>.</p>
        </div>
      </div>
    );
  }
  return children;
}

export default function App() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Navbar />
      <main style={{ flex: 1 }}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/facilities/:id" element={<FacilityDetailPage />} />
          <Route path="/neednow" element={<NeedNowPage />} />
          <Route path="/climate" element={<ClimatePage />} />
          <Route path="/verify" element={<VerifyPage />} />
          <Route path="/verify/:code" element={<VerifyPage />} />
          <Route path="/report" element={<ReportPage />} />
          <Route path="/gap-analysis" element={<GapAnalysisPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <CitizenDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/operator"
            element={
              <ProtectedRoute roles={['operator', 'admin']}>
                <OperatorDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={['admin']}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
      <NagrikAI />
    </div>
  );
}
