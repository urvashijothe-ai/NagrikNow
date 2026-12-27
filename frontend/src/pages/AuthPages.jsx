import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, UserPlus, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

const DEMO_ACCOUNTS = [
  { label: 'Citizen (Indore)', email: 'aarav@nagriknow.demo', pass: 'Citizen@123', role: 'citizen' },
  { label: 'Citizen (Ujjain)', email: 'priya@nagriknow.demo', pass: 'Citizen@123', role: 'citizen' },
  { label: 'Operator (Indore)', email: 'indore.operator@nagriknow.demo', pass: 'Operator@123', role: 'operator' },
  { label: 'Operator (Ujjain)', email: 'ujjain.operator@nagriknow.demo', pass: 'Operator@123', role: 'operator' },
  { label: 'Admin', email: 'admin@nagriknow.demo', pass: 'Admin@123', role: 'admin' },
];

export function LoginPage() {
  const { login, showToast } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(email, password);
      showToast(`Welcome back, ${user.name}!`, 'success');
      if (user.role === 'admin') navigate('/admin');
      else if (user.role === 'operator') navigate('/operator');
      else navigate('/dashboard');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 920, padding: '3rem 0' }}>
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <form className="card stack-md" style={{ padding: '1.85rem' }} onSubmit={handleSubmit}>
          <div>
            <h1>Log in to NagrikNow</h1>
            <p style={{ color: 'var(--ink-secondary)', fontSize: '0.92rem', marginTop: 4 }}>
              Access citizen dashboard, QR verification, issue reporting, operator panel, or admin panel.
            </p>
          </div>
          <div className="field">
            <label htmlFor="login-email">Email</label>
            <input id="login-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="login-password">Password</label>
            <input id="login-password" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
            <LogIn size={17} /> {loading ? 'Signing in...' : 'Log in'}
          </button>
          <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', textAlign: 'center' }}>
            New citizen? <Link to="/signup" style={{ color: 'var(--brand)', fontWeight: 700 }}>Create a free account</Link>
          </p>
        </form>

        <div className="card stack-sm" style={{ padding: '1.5rem' }}>
          <div className="row" style={{ gap: '0.4rem' }}>
            <ShieldCheck size={18} color="var(--brand)" />
            <h3>Seeded Demo Accounts</h3>
          </div>
          <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
            Click any card below to autofill credentials for local hackathon demonstration. Operator &amp; Admin accounts cannot be created via public signup.
          </p>
          <div className="stack-sm" style={{ marginTop: 6 }}>
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                className="btn btn-secondary"
                style={{ justifyContent: 'space-between', textAlign: 'left', padding: '0.65rem 0.85rem' }}
                onClick={() => {
                  setEmail(acc.email);
                  setPassword(acc.pass);
                }}
              >
                <span>
                  <strong style={{ display: 'block', fontSize: '0.86rem' }}>{acc.label}</strong>
                  <span className="mono" style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>{acc.email}</span>
                </span>
                <span className="badge badge-brand">{acc.role}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SignupPage() {
  const { register, showToast } = useApp();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [city, setCity] = useState('Indore');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await register({ name, email, password, city, phone });
      showToast(`Account created! Welcome, ${user.name}.`, 'success');
      navigate('/dashboard');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 520, padding: '3rem 0' }}>
      <form className="card stack-md" style={{ padding: '1.85rem' }} onSubmit={handleSubmit}>
        <div>
          <span className="badge badge-brand" style={{ marginBottom: 6 }}>Citizen Registration</span>
          <h1>Create your account</h1>
          <p style={{ color: 'var(--ink-secondary)', fontSize: '0.9rem', marginTop: 4 }}>
            Public signup creates a Citizen account only. Save facilities, verify via QR, earn badges, and report issues.
          </p>
        </div>
        <div className="field">
          <label htmlFor="signup-name">Full Name</label>
          <input id="signup-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="signup-email">Email</label>
          <input id="signup-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="signup-city">City</label>
            <select id="signup-city" className="select" value={city} onChange={(e) => setCity(e.target.value)}>
              <option value="Indore">Indore</option>
              <option value="Ujjain">Ujjain</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="signup-phone">Phone (optional)</label>
            <input id="signup-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="signup-password">Password (min 6 chars)</label>
          <input id="signup-password" type="password" minLength={6} className="input" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
          <UserPlus size={17} /> {loading ? 'Creating account...' : 'Sign up as Citizen'}
        </button>
        <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', textAlign: 'center' }}>
          Already registered? <Link to="/login" style={{ color: 'var(--brand)', fontWeight: 700 }}>Log in</Link>
        </p>
      </form>
    </div>
  );
}
