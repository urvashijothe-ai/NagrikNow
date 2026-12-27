import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { MapPin, Globe, Menu, X, LogOut, LayoutDashboard, Shield, Wrench, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Navbar() {
  const { user, logout, lang, toggleLang, t } = useApp();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    setOpen(false);
    navigate('/');
  };

  const links = [
    { to: '/explore', label: t.nav.explore },
    { to: '/neednow', label: t.nav.neednow },
    { to: '/climate', label: t.nav.climate },
    { to: '/verify', label: t.nav.verify },
    { to: '/gap-analysis', label: t.nav.gap },
    { to: '/report', label: t.nav.report },
  ];

  const dashboardPath =
    user?.role === 'admin' ? '/admin' : user?.role === 'operator' ? '/operator' : '/dashboard';
  const dashboardLabel =
    user?.role === 'admin' ? t.nav.admin : user?.role === 'operator' ? t.nav.operator : t.nav.dashboard;

  return (
    <>
      <div className="demo-banner">
        <AlertCircle size={14} />
        <span>{t.demoBanner}</span>
      </div>
      <header className="navbar">
        <div className="container navbar-inner">
          <Link to="/" className="brand" onClick={() => setOpen(false)}>
            <span className="brand-mark">
              <MapPin size={20} strokeWidth={2.4} />
            </span>
            <span>
              NagrikNow
              <span className="brand-sub">{t.brandSub}</span>
            </span>
          </Link>

          <nav className="nav-links" aria-label="Main navigation">
            {links.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="nav-actions">
            <button
              type="button"
              id="lang-toggle-btn"
              className="lang-toggle"
              onClick={toggleLang}
              title="Switch language / भाषा बदलें"
            >
              <Globe size={14} />
              <span>{lang === 'en' ? 'हिंदी' : 'EN'}</span>
            </button>

            {user ? (
              <>
                <Link to={dashboardPath} className="btn btn-secondary btn-sm">
                  {user.role === 'admin' ? <Shield size={14} /> : user.role === 'operator' ? <Wrench size={14} /> : <LayoutDashboard size={14} />}
                  <span style={{ display: 'inline' }}>{dashboardLabel}</span>
                </Link>
                <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout} title={t.nav.logout}>
                  <LogOut size={15} />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm">
                  {t.nav.login}
                </Link>
                <Link to="/signup" className="btn btn-primary btn-sm">
                  {t.nav.signup}
                </Link>
              </>
            )}

            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div className="mobile-drawer">
          {links.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setOpen(false)}
              style={{ fontSize: '1rem', padding: '0.8rem 1rem' }}
            >
              {item.label}
            </NavLink>
          ))}
          <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '0.5rem 0' }} />
          {user ? (
            <>
              <Link to={dashboardPath} className="btn btn-primary" onClick={() => setOpen(false)}>
                {dashboardLabel} ({user.name})
              </Link>
              <button type="button" className="btn btn-secondary" onClick={handleLogout}>
                {t.nav.logout}
              </button>
            </>
          ) : (
            <div className="grid-2">
              <Link to="/login" className="btn btn-secondary" onClick={() => setOpen(false)}>
                {t.nav.login}
              </Link>
              <Link to="/signup" className="btn btn-primary" onClick={() => setOpen(false)}>
                {t.nav.signup}
              </Link>
            </div>
          )}
        </div>
      )}
    </>
  );
}
