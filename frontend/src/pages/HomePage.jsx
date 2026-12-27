import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Search, ArrowRight, Compass, ShieldCheck, Wrench, Droplets, Trees,
  Armchair, Accessibility, Home as HomeIcon, Bus, HelpCircle, BatteryCharging,
  ThermometerSnowflake, CloudRain, Sun, Sparkles, Bath,
} from 'lucide-react';
import { apiRequest, CATEGORIES, CATEGORY_HI } from '../lib/api';
import { useApp } from '../context/AppContext';

const CAT_ICONS = {
  'Public Toilets': Bath,
  'Drinking Water Points': Droplets,
  'Parks and Green Spaces': Trees,
  'Public Resting Spaces': Armchair,
  'Wheelchair Accessible Facilities': Accessibility,
  'Public Shelters': HomeIcon,
  'Bus Shelters': Bus,
  'Public Help Points': HelpCircle,
  'Public Charging Points': BatteryCharging,
  'Cooling Centres': ThermometerSnowflake,
};

export function HomePage() {
  const { lang, t } = useApp();
  const [query, setQuery] = useState('');
  const [stats, setStats] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    apiRequest('/api/meta/stats').then(setStats).catch(() => setStats(null));
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    navigate(`/explore${query.trim() ? `?search=${encodeURIComponent(query.trim())}` : ''}`);
  };

  return (
    <div className="page-shell" style={{ paddingBottom: 0 }}>
      {/* Hero */}
      <section className="hero">
        <div className="container hero-grid">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
            <span className="hero-tagline">{t.hero.kicker}</span>
            <h1 className="hero-title">{t.hero.title}</h1>
            <p className="hero-lead">{t.hero.lead}</p>

            <form className="hero-search" onSubmit={handleSearch}>
              <Search size={18} color="var(--ink-muted)" style={{ marginLeft: '0.5rem', flexShrink: 0 }} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.hero.searchPlaceholder}
                aria-label="Search facilities"
              />
              <button type="submit" className="btn btn-primary">
                {t.hero.searchBtn}
              </button>
            </form>

            <div className="hero-ctas">
              <Link to="/explore" className="btn btn-primary btn-lg">
                <Compass size={18} />
                {t.hero.exploreBtn}
              </Link>
              <Link to="/neednow" className="btn btn-accent btn-lg">
                <Sparkles size={18} />
                {t.hero.needBtn}
              </Link>
              <Link to="/verify" className="btn btn-secondary btn-lg">
                <ShieldCheck size={18} />
                {t.nav.verify}
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="hero-visual"
          >
            <img
              src="/images/hero-civic.jpg"
              alt="Shaded public transit pavilion, accessible walkway, and drinking water kiosk in a green Indian smart city park"
            />
            <div className="hero-float-card">
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.94rem', color: 'var(--ink)' }}>{t.hero.floatTitle}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>{t.hero.floatSub}</div>
              </div>
              <span className="score-pill score-excellent" style={{ fontSize: '0.95rem', padding: '0.4rem 0.75rem' }}>
                {stats ? `${stats.avgHealthScore}/100` : '--'}
              </span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Live Demo Stats Strip */}
      <section className="stats-strip">
        <div className="container">
          <div className="row-between" style={{ marginBottom: '1rem' }}>
            <span style={{ fontSize: '0.76rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#9db0a6', fontWeight: 700 }}>
              Live Stats from Persistent Local JSON Store · Demo Data (Indore &amp; Ujjain)
            </span>
          </div>
          <div className="grid-5">
            <div>
              <div className="stat-value">{stats ? stats.totalFacilities : '—'}</div>
              <div className="stat-label">{t.stats.facilities}</div>
            </div>
            <div>
              <div className="stat-value">{stats ? stats.categoriesCount : '10'}</div>
              <div className="stat-label">{t.stats.categories}</div>
            </div>
            <div>
              <div className="stat-value">{stats ? `${stats.avgHealthScore}` : '—'}</div>
              <div className="stat-label">{t.stats.avgHealth}</div>
            </div>
            <div>
              <div className="stat-value">{stats ? stats.totalVerifications : '—'}</div>
              <div className="stat-label">{t.stats.verifications}</div>
            </div>
            <div>
              <div className="stat-value">{stats ? stats.resolvedComplaints : '—'}</div>
              <div className="stat-label">{t.stats.resolved}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Pillars: Discover / Verify / Improve */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="section-kicker">{t.pillars.kicker}</div>
              <h2>{t.pillars.title}</h2>
              <p>{t.pillars.subtitle}</p>
            </div>
          </div>

          <div className="grid-3">
            {[
              { icon: Compass, title: t.pillars.discoverTitle, desc: t.pillars.discoverDesc, to: '/explore', cta: t.nav.explore },
              { icon: ShieldCheck, title: t.pillars.verifyTitle, desc: t.pillars.verifyDesc, to: '/verify', cta: t.nav.verify },
              { icon: Wrench, title: t.pillars.improveTitle, desc: t.pillars.improveDesc, to: '/report', cta: t.nav.report },
            ].map((p, idx) => {
              const Icon = p.icon;
              return (
                <motion.div
                  key={p.title}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.08 }}
                  className="card stack-md"
                  style={{ padding: '1.65rem' }}
                >
                  <div style={{ width: 46, height: 46, borderRadius: 12, background: 'var(--brand-soft)', color: 'var(--brand)', display: 'grid', placeItems: 'center' }}>
                    <Icon size={22} />
                  </div>
                  <h3>{p.title}</h3>
                  <p style={{ color: 'var(--ink-secondary)', fontSize: '0.94rem' }}>{p.desc}</p>
                  <Link to={p.to} className="row" style={{ marginTop: 'auto', fontWeight: 700, color: 'var(--brand)', fontSize: '0.9rem' }}>
                    {p.cta} <ArrowRight size={15} />
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Facility Categories */}
      <section className="section section-alt">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="section-kicker">10 Essential Civic Categories</div>
              <h2>Find what you actually need</h2>
              <p>Every facility includes open/closed status, cleanliness, accessibility, freshness date, and QR verification.</p>
            </div>
            <Link to="/explore" className="btn btn-secondary">
              View All on Map <ArrowRight size={15} />
            </Link>
          </div>

          <div className="grid-5">
            {CATEGORIES.map((cat) => {
              const Icon = CAT_ICONS[cat] || Compass;
              const count = stats?.categoryCounts?.[cat] ?? 0;
              return (
                <Link
                  key={cat}
                  to={`/explore?category=${encodeURIComponent(cat)}`}
                  className="card card-hover stack-sm"
                  style={{ padding: '1.1rem' }}
                >
                  <div className="row-between">
                    <span style={{ width: 38, height: 38, borderRadius: 10, background: 'var(--bg-subtle)', color: 'var(--brand)', display: 'grid', placeItems: 'center' }}>
                      <Icon size={19} />
                    </span>
                    <span className="mono" style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                      {count}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', lineHeight: 1.3 }}>
                    {lang === 'hi' ? CATEGORY_HI[cat] || cat : cat}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Climate Resilience Preview */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <div className="section-kicker">Climate Resilience Modes</div>
              <h2>Adaptive public infrastructure for every season</h2>
              <p>Switch between Heat Safety, Rain Safety, and Green City guidance backed by available facility records and live Open-Meteo weather with demo fallback.</p>
            </div>
            <Link to="/climate" className="btn btn-primary">
              Open Climate Hub <ArrowRight size={15} />
            </Link>
          </div>

          <div className="grid-3">
            <Link to="/climate?mode=heat" className="climate-card climate-heat card-hover">
              <Sun size={26} color="var(--heat)" />
              <h3 style={{ color: 'var(--heat)' }}>{t.climate.heat}</h3>
              <p style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>{t.climate.heatDesc}</p>
              <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--heat)' }}>Explore Heat Safety →</span>
            </Link>
            <Link to="/climate?mode=rain" className="climate-card climate-rain card-hover">
              <CloudRain size={26} color="var(--rain)" />
              <h3 style={{ color: 'var(--rain)' }}>{t.climate.rain}</h3>
              <p style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>{t.climate.rainDesc}</p>
              <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--rain)' }}>Explore Rain Safety →</span>
            </Link>
            <Link to="/climate?mode=green" className="climate-card climate-green card-hover">
              <Trees size={26} color="var(--green)" />
              <h3 style={{ color: 'var(--green)' }}>{t.climate.green}</h3>
              <p style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>{t.climate.greenDesc}</p>
              <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--green)' }}>Explore Green City →</span>
            </Link>
          </div>
        </div>
      </section>

      {/* CTA Strip */}
      <section className="section section-alt">
        <div className="container">
          <div className="card" style={{ background: 'var(--brand)', color: '#fff', padding: '2.25rem', borderRadius: 20 }}>
            <div className="row-between" style={{ gap: '1.5rem' }}>
              <div style={{ maxWidth: '58ch' }}>
                <h2 style={{ color: '#fff', fontSize: 'clamp(1.4rem, 2.5vw, 1.95rem)' }}>
                  See how clean and verified your city’s public infrastructure really is.
                </h2>
                <p style={{ color: '#d4e8de', marginTop: '0.5rem' }}>
                  Inspect Health Score calculations, identify underserved zones in our Gap Analysis dashboard, or try QR verification in seconds.
                </p>
              </div>
              <div className="row">
                <Link to="/gap-analysis" className="btn btn-secondary btn-lg">City Gap Analysis</Link>
                <Link to="/signup" className="btn btn-accent btn-lg">Join as Citizen</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
