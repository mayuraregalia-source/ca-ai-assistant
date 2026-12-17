import React, { useState } from 'react';
import { api } from '../api.js';

export default function Login({ onSignIn }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', company: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e, creds) => {
    e?.preventDefault();
    setBusy(true); setError('');
    try {
      const r = creds ? await api.login(creds.email, creds.password)
        : mode === 'login' ? await api.login(form.email, form.password) : await api.register(form);
      onSignIn(r.token, r.user);
    } catch (err) { setError(err.message); }
    setBusy(false);
  };

  return (
    <div className="login">
      <section className="login-pitch">
        <p className="brand">RSR Technologies</p>
        <p className="tagline">Enterprise AI &amp; Agentic AI Solutions · Build. Automate. Integrate. Scale.</p>
        <h1>AI-Powered Client Support &amp; Practice Management for CA Firms</h1>
        <p>Save 40–60% team effort with 24/7 Web &amp; WhatsApp support, RAG-grounded firm knowledge, intelligent invoice extraction, automated compliance workflows, and TallyPrime/ERP integration.</p>
        <ul className="pitch-list">
          <li>AI Client Support Agent (Web &amp; WhatsApp)</li>
          <li>AI Document Intelligence &amp; Tally XML Export</li>
          <li>Firm Knowledge AI (RAG + Human Escalation)</li>
          <li>Workflow Automation &amp; Enterprise SaaS Dashboard</li>
        </ul>
      </section>
      <section className="login-card">
        <h2>{mode === 'login' ? 'Sign in' : 'Create client account'}</h2>
        <form onSubmit={submit}>
          {mode === 'register' && (<>
            <label>Full name<input value={form.name} onChange={set('name')} required /></label>
            <label>Company<input value={form.company} onChange={set('company')} /></label>
          </>)}
          <label>Email<input type="email" value={form.email} onChange={set('email')} required /></label>
          <label>Password<input type="password" value={form.password} onChange={set('password')} required /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn primary" disabled={busy}>{mode === 'login' ? 'Sign in' : 'Create account'}</button>
        </form>
        <button className="link" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'New client? Create an account' : 'Have an account? Sign in'}
        </button>
        <div className="demo">
          <p>Demo accounts</p>
          <button className="btn" onClick={() => submit(null, { email: 'client@carsr.com', password: 'Client@123' })}>Open as client</button>
          <button className="btn" onClick={() => submit(null, { email: 'admin@carsr.com', password: 'Admin@123' })}>Open as CA admin</button>
          <button className="btn" onClick={() => submit(null, { email: 'staff@carsr.com', password: 'Staff@123' })}>Open as staff</button>
        </div>
      </section>
    </div>
  );
}
