import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import Shell from '../components/Shell.jsx';
import Notifications from '../components/Notifications.jsx';
import { DonutChart, AreaChart, GaugeRing, TeamBars } from '../components/Charts.jsx';
import { Workflow, Requests, Billing, Books, Automation } from './Ops.jsx';
import { AgentsHub, IntegrationsHub, SaaSGrowth } from './Enterprise.jsx';

const ago = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '—');

function Dashboard({ go, user }) {
  const [s, setS] = useState(null);
  const [w, setW] = useState(null);
  const [perf, setPerf] = useState([]);
  const [days, setDays] = useState(7);
  const [updatedAt, setUpdatedAt] = useState(null);

  const loadAll = (d = days) => {
    Promise.all([api.stats(d), api.workflowStats(), api.teamPerformance()])
      .then(([st, wf, pf]) => {
        setS(st); setW(wf); setPerf(pf);
        setUpdatedAt(new Date());
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadAll(days);
    const id = setInterval(() => loadAll(days), 15000);
    return () => clearInterval(id);
  }, [days]);

  if (!s || !w) return <p className="muted">Loading…</p>;

  const inr = (n) => '₹ ' + Number(n || 0).toLocaleString('en-IN');
  const kpis = [
    ['Open tasks', w.openTasks, 'blue', () => go('workflow')],
    ['Overdue tasks', w.overdueTasks, w.overdueTasks ? 'red' : 'emerald', () => go('workflow')],
    ['Waiting approval', w.inReview, 'amber', () => go('workflow')],
    ['Documents awaited', w.pendingDocs, w.pendingDocs ? 'amber' : 'emerald', () => go('requests')],
    ['Fees pending', inr(w.feesPending), w.feesOverdue ? 'red' : 'blue', () => go(user.role === 'admin' ? 'billing' : 'workflow')],
    ['ITC tracked', inr(w.itcTracked), 'emerald', () => go('books')],
  ];

  const topicData = (s.byCategory || []).map((c) => ({ label: c.category || 'General', value: c.count }));
  const taskPipeline = [
    { label: 'Active / Open', value: Math.max(0, w.openTasks - w.inReview), color: '#5c111d' },
    { label: 'In Review', value: w.inReview, color: '#c58b3b' },
    { label: 'Completed', value: w.doneTasks, color: '#15803d' },
    { label: 'Overdue', value: w.overdueTasks, color: '#b91c1c' },
  ].filter((x) => x.value > 0);

  const areaData = (s.last7 || []).map((d) => ({
    fullDate: d.date,
    label: new Date(d.date).toLocaleDateString('en-IN', days > 7 ? { day: 'numeric', month: 'short' } : { weekday: 'short' }),
    value: d.count,
  }));

  return (
    <section>
      <div className="overview-head">
        <div>
          <h1>Dashboard Overview</h1>
          <p>{user.company || 'Your CA Practice'} · {s.totalClients} clients · {s.documentsProcessed} documents analyzed {updatedAt ? `· Synced ${updatedAt.toLocaleTimeString('en-IN')}` : ''}</p>
        </div>
        <div className="hero-actions">
          <div className="seg" style={{ marginBottom: 0 }}>
            {[7, 14, 30].map((d) => (
              <button key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{d} Days</button>
            ))}
          </div>
          <button className="btn primary" onClick={() => go('agents')}>AI Agents</button>
          <button className="btn" onClick={() => loadAll(days)}>Refresh</button>
        </div>
      </div>

      <div className="kpi-grid">
        {kpis.map(([k, v, tone, onClick]) => (
          <button key={k} className={`kpi-card tone-${tone}`} onClick={onClick}>
            <span>{k}</span>
            <strong>{v}</strong>
          </button>
        ))}
      </div>

      <div className="two">
        <div className="panel">
          <div className="row">
            <div><h2>Query Volume (Last {days} Days)</h2><p className="muted">Hover points for details · auto-syncs every 15s</p></div>
            <div className="seg" style={{ marginBottom: 0 }}>
              {[7, 14, 30].map((d) => (
                <button key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{d}D</button>
              ))}
            </div>
          </div>
          <AreaChart data={areaData} />
        </div>

        <div className="panel">
          <div className="row">
            <div><h2>Queries by Topic ({days}D)</h2><p className="muted">Click any slice to open Queries</p></div>
            <span className="tag">Avg {(s.avgResponseMs / 1000).toFixed(1)}s</span>
          </div>
          <DonutChart data={topicData} centerLabel="Queries" onSelect={() => go('queries')} />
        </div>
      </div>

      <div className="dash-three">
        <div className="panel">
          <h2>AI Resolution Rate ({days}D)</h2>
          <p className="muted">Instant RAG answers vs. CA escalations</p>
          <GaugeRing percent={s.aiResolutionRate} label="AI Handled" sub={`${s.answeredByAI} AI · ${s.resolved} CA resolved · ${s.unresolved} open`} />
        </div>

        <div className="panel">
          <h2>Compliance Task Pipeline</h2>
          <p className="muted">Click a slice to open Workflow board</p>
          <DonutChart data={taskPipeline} centerLabel="Tasks" size={160} onSelect={() => go('workflow')} />
        </div>

        <div className="panel">
          <h2>Team Workload &amp; Speed</h2>
          <p className="muted">Completed vs. open tasks per member</p>
          <TeamBars perf={perf} />
        </div>
      </div>

      <div className="two" style={{ marginTop: 16 }}>
        <Notifications title="Live Alerts &amp; Reminders" />
        <div className="panel">
          <div className="row"><h2>Waiting for a CA</h2><button className="link" onClick={() => go('queries')}>View all unresolved</button></div>
          {s.recentEscalations.length === 0 ? <p className="muted">Nothing waiting. Escalated questions will appear here.</p> : (
            <ul className="history">{s.recentEscalations.map((q) => (
              <li key={q._id}><div className="row"><strong>{q.question}</strong>{q.priority === 'high' && <span className="status high">Priority</span>}</div>
                <p className="muted">{q.client?.name} · {q.client?.company} · {q.escalationReason}</p></li>))}
            </ul>)}
        </div>
      </div>
    </section>
  );
}

function Queries() {
  const [filter, setFilter] = useState('unresolved');
  const [list, setList] = useState(null);
  const [open, setOpen] = useState(null);
  const [reply, setReply] = useState('');
  const load = () => api.queries(filter === 'all' ? '' : filter).then(setList);
  useEffect(() => { setList(null); load(); }, [filter]);

  const send = async (id) => { if (!reply.trim()) return; await api.reply(id, reply); setReply(''); setOpen(null); load(); };
  const statusLabel = { answered: 'AI answered', escalated: 'Unresolved', resolved: 'Resolved' };

  return (
    <section>
      <header className="page-head"><h1>Queries</h1><p>Every client question, with who handled it.</p></header>
      <div className="seg">{[['unresolved', 'Unresolved'], ['resolved', 'Resolved'], ['answered', 'AI answered'], ['all', 'All']].map(([k, l]) =>
        <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>)}</div>
      {!list ? <p className="muted">Loading…</p> : list.length === 0 ? <p className="muted">No queries in this view.</p> : (
        <table className="grid"><thead><tr><th>Client</th><th>Question</th><th>Topic</th><th>Status</th><th>Date</th></tr></thead>
          <tbody>{list.map((q) => (
            <React.Fragment key={q._id}>
              <tr className="click" onClick={() => { setOpen(open === q._id ? null : q._id); setReply(q.caReply || ''); }}>
                <td><strong>{q.client?.name}</strong><br /><span className="muted">{q.client?.company}</span></td>
                <td>{q.question}</td><td>{q.category}</td>
                <td><span className={`status ${q.status}`}>{statusLabel[q.status]}</span>{q.priority === 'high' && <span className="status high">Priority</span>}</td>
                <td>{ago(q.createdAt)}</td>
              </tr>
              {open === q._id && (
                <tr className="detail"><td colSpan={5}>
                  {q.escalationReason && <p><strong>Why escalated:</strong> {q.escalationReason}</p>}
                  {q.status === 'answered' && <p><strong>Assistant’s answer:</strong> {q.answer}</p>}
                  {q.client?.phone && <p className="muted">Contact: {q.client.email} · {q.client.phone}</p>}
                  <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={3} placeholder="Write your reply to the client" aria-label="Reply to client" />
                  <button className="btn primary" onClick={() => send(q._id)}>{q.status === 'resolved' ? 'Update reply' : 'Send reply and resolve'}</button>
                </td></tr>
              )}
            </React.Fragment>))}
          </tbody></table>
      )}
    </section>
  );
}

function Clients() {
  const [list, setList] = useState(null);
  const [f, setF] = useState({ name: '', company: '', email: '', phone: '', gstin: '' });
  const [created, setCreated] = useState(null);
  const [error, setError] = useState('');
  const load = () => api.clients().then(setList);
  useEffect(() => { load(); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const add = async (e) => {
    e.preventDefault(); setError('');
    try { setCreated(await api.addClient(f)); setF({ name: '', company: '', email: '', phone: '', gstin: '' }); load(); } catch (err) { setError(err.message); }
  };
  return (
    <section>
      <header className="page-head"><h1>Clients</h1><p>Add a client and they get an account, a welcome message and the standard onboarding document requests.</p></header>
      <form className="panel kform" onSubmit={add}>
        <label>Name<input value={f.name} onChange={set('name')} required /></label>
        <label>Company<input value={f.company} onChange={set('company')} /></label>
        <label>Email<input type="email" value={f.email} onChange={set('email')} required /></label>
        <label>WhatsApp number<input value={f.phone} onChange={set('phone')} placeholder="+91 98450 11122" /></label>
        <label className="wide">GSTIN (optional)<input value={f.gstin} onChange={set('gstin')} /></label>
        {error && <p className="error wide" role="alert">{error}</p>}
        {created && <p className="okline wide">{created.client.name} added. Temporary password: <strong>{created.tempPassword}</strong>. Share it with them to sign in.</p>}
        <button className="btn primary">Add client</button>
      </form>
      {!list ? <p className="muted">Loading…</p> : (
        <table className="grid"><thead><tr><th>Client</th><th>GSTIN</th><th>Queries</th><th>Open</th><th>Last active</th><th>Onboarded</th></tr></thead>
          <tbody>{list.map((c) => (
            <tr key={c._id}><td><strong>{c.name}</strong><br /><span className="muted">{c.company} · {c.email}</span></td><td>{c.gstin || '—'}</td>
              <td>{c.totalQueries}</td><td>{c.openQueries ? <span className="status escalated">{c.openQueries}</span> : 0}</td><td>{ago(c.lastActive)}</td><td>{ago(c.onboardedAt)}</td></tr>))}
          </tbody></table>)}
    </section>
  );
}

function Knowledge() {
  const [list, setList] = useState(null);
  const [f, setF] = useState({ title: '', category: 'GST', reference: '', tags: '', content: '' });
  const [impMsg, setImpMsg] = useState('');
  const load = () => api.knowledge().then(setList);
  useEffect(() => { load(); }, []);
  const add = async (e) => { e.preventDefault(); await api.addKnowledge(f); setF({ ...f, title: '', reference: '', tags: '', content: '' }); load(); };
  const importFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImpMsg('Importing document into Knowledge Base…');
    try {
      const r = await api.importKnowledge(file, f.category, f.reference || file.name);
      setImpMsg(`Imported ${r.imported} knowledge entries from ${file.name}.`);
      load();
    } catch (err) { setImpMsg(err.message); }
    e.target.value = '';
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <section>
      <header className="page-head"><h1>Firm knowledge</h1><p>The assistant answers only from these approved entries. Add guidance manually or import a PDF/TXT SOP.</p></header>
      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="row">
          <div><h2>Import PDF / TXT Document to Knowledge Base</h2><p className="muted">Automatically extracts and chunks SOPs, circulars, or FAQs for RAG retrieval.</p></div>
          <label className="btn primary" style={{ cursor: 'pointer' }}>
            Upload PDF / TXT
            <input type="file" accept=".pdf,.txt" onChange={importFile} hidden />
          </label>
        </div>
        {impMsg && <p className="okline">{impMsg}</p>}
      </div>
      <form className="panel kform" onSubmit={add}>
        <label>Title<input value={f.title} onChange={set('title')} required /></label>
        <label>Topic<select value={f.category} onChange={set('category')}>{['GST', 'Income Tax', 'TDS', 'Accounting', 'ROC', 'General'].map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Reference<input value={f.reference} onChange={set('reference')} placeholder="e.g. CGST Act 2017 - Section 16" /></label>
        <label>Keywords<input value={f.tags} onChange={set('tags')} placeholder="comma separated" /></label>
        <label className="wide">Approved answer<textarea rows={4} value={f.content} onChange={set('content')} required /></label>
        <button className="btn primary">Add to knowledge base</button>
      </form>
      {!list ? <p className="muted">Loading…</p> : (
        <ul className="history">{list.map((k) => (
          <li key={k._id}><div className="row"><strong>{k.title}</strong><span className="tag">{k.category}</span></div>
            <p className="muted">{k.reference}</p><p>{k.content.slice(0, 190)}{k.content.length > 190 ? '…' : ''}</p>
            <button className="link" onClick={async () => { await api.deleteKnowledge(k._id); load(); }}>Remove</button></li>))}
        </ul>)}
    </section>
  );
}

export default function Admin({ user, onSignOut }) {
  const [tab, setTab] = useState('dashboard');
  const [open, setOpen] = useState(0);
  useEffect(() => { api.stats().then((s) => setOpen(s.unresolved)).catch(() => {}); }, [tab]);
  const tabs = [['dashboard', 'Dashboard'], ['agents', 'AI Agents'], ['workflow', 'Workflow'], ['requests', 'Documents'], ['books', 'Books'],
    ...(user.role === 'admin' ? [['billing', 'Billing']] : []), ['queries', 'Queries'], ['clients', 'Clients'], ['knowledge', 'Knowledge'], ['integrations', 'Integrations'],
    ...(user.role === 'admin' ? [['saas', 'SaaS & Growth']] : []), ['automation', 'Automation']];
  return (
    <Shell user={user} tabs={tabs} tab={tab} setTab={setTab} onSignOut={onSignOut} badge={{ queries: open }}>
      {tab === 'dashboard' && <Dashboard go={setTab} user={user} />}
      {tab === 'agents' && <AgentsHub />}
      {tab === 'workflow' && <Workflow user={user} />}
      {tab === 'requests' && <Requests />}
      {tab === 'books' && <Books />}
      {tab === 'billing' && user.role === 'admin' && <Billing />}
      {tab === 'automation' && <Automation user={user} />}
      {tab === 'queries' && <Queries />}
      {tab === 'clients' && <Clients />}
      {tab === 'knowledge' && <Knowledge />}
      {tab === 'integrations' && <IntegrationsHub />}
      {tab === 'saas' && user.role === 'admin' && <SaaSGrowth />}
    </Shell>
  );
}
