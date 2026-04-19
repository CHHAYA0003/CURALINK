import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import './AuthPage.css';

// Curalink SVG Logo — DNA helix + medical cross
function CuralinkLogo({ size = 28, color = '#2563eb' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="32" height="32" rx="8" fill={color}/>
      {/* Cross */}
      <rect x="14" y="7" width="4" height="18" rx="2" fill="white"/>
      <rect x="7" y="14" width="18" height="4" rx="2" fill="white"/>
      {/* Small circle accent */}
      <circle cx="16" cy="16" r="3" fill={color}/>
      <circle cx="16" cy="16" r="1.5" fill="white"/>
    </svg>
  );
}

export default function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
      } else {
        if (!form.name.trim()) { setError('Name is required'); setLoading(false); return; }
        await register(form.name, form.email, form.password);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-left">
        <div className="auth-brand">
          <CuralinkLogo size={32} color="#2563eb" />
          <span className="auth-brand-name">Curalink</span>
        </div>
        <div className="auth-hero">
          <div className="auth-badge">✦ AI-powered medical research platform</div>
          <h1 className="auth-hero-title">
            Search the frontiers of<br />
            <span className="auth-hero-blue">medical science</span>
          </h1>
          <p className="auth-hero-sub">
            Access 35M+ publications, 450K+ clinical trials, and AI-generated research insights — all in one place.
          </p>
        </div>
        <div className="auth-stats">
          <div className="auth-stat"><span className="stat-num">35M+</span><span className="stat-label">Publications</span></div>
          <div className="auth-stat"><span className="stat-num">450K+</span><span className="stat-label">Clinical Trials</span></div>
          <div className="auth-stat"><span className="stat-num">3</span><span className="stat-label">Databases</span></div>
          <div className="auth-stat"><span className="stat-num blue">Real-time</span><span className="stat-label">Retrieval</span></div>
        </div>
      </div>

      <div className="auth-right">
        <div className="auth-card">
          <div className="auth-card-header">
            <h2>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
            <p>{mode === 'login' ? 'Sign in to your Curalink account' : 'Start your medical research journey'}</p>
          </div>

          <div className="auth-tabs">
            <button className={`auth-tab ${mode === 'login' ? 'active' : ''}`} onClick={() => { setMode('login'); setError(''); }}>Sign In</button>
            <button className={`auth-tab ${mode === 'register' ? 'active' : ''}`} onClick={() => { setMode('register'); setError(''); }}>Sign Up</button>
          </div>

          {error && <div className="auth-error">⚠️ {error}</div>}

          <form className="auth-form" onSubmit={handleSubmit}>
            {mode === 'register' && (
              <div className="form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  placeholder="John Smith"
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>
            )}
            <div className="form-group">
              <label>Email Address</label>
              <input
                type="email"
                placeholder="john@example.com"
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>Password</label>
              <input
                type="password"
                placeholder={mode === 'register' ? 'Min. 6 characters' : '••••••••'}
                value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                required
                minLength={6}
              />
            </div>
            <button type="submit" className="auth-submit" disabled={loading}>
              {loading ? <span className="btn-spinner" /> : null}
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <p className="auth-switch">
            {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
            <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
              {mode === 'login' ? 'Sign up free' : 'Sign in'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}