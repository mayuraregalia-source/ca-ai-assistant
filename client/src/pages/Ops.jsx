import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

const d = (x) => new Date(x).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const inr = (n) => '₹ ' + Number(n || 0).toLocaleString('en-IN');
const isLate = (t) => t.status !== 'done' && new Date(t.dueDate) < new Date(new Date().toDateString());

const COLS = [['todo', 'To do'], ['in_progress', 'In progress'], ['review', 'Waiting for approval'], ['done', 'Done']];

function TaskCard({ t, team, isAdmin, reload }) {
  const [open, setOpen] = useState(false);
  const done = t.checklist.filter((c) => c.done).length;
  const patch = async (body) => { await api.patchTask(t._id, body); reload(); };
  return (
    <div className={`tcard ${isLate(t) ? 'late' : ''}`}>
      <div className="row"><strong>{t.title}</strong>{t.priority === 'high' && <span className="status high">Priority</span>}</div>
      <p className="muted">{t.period ? `${t.period} · ` : ''}Due {d(t.dueDate)}{isLate(t) ? ' · overdue' : ''}{t.source === 'auto' ? ' · auto-created' : ''}</p>
      <select value={t.assignee?._id || ''} onChange={(e) => patch({ assignee: e.target.value })} aria-label="Assign to">
        <option value="">Unassigned</option>{team.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
      </select>
      <button className="prog" onClick={() => setOpen(!open)} aria-expanded={open}>
        <i style={{ width: `${t.checklist.length ? (done / t.checklist.length) * 100 : 0}%` }} /><span>{done} of {t.checklist.length} steps</span>
      </button>
      {open && <ul className="steps">{t.checklist.map((c, i) => (
        <li key={i}><label><input type="checkbox" checked={c.done} disabled={t.status === 'done'} onChange={() => patch({ toggle: i })} />{c.label}</label></li>))}</ul>}
      <div className="acts">
        {t.status === 'todo' && <button className="btn" onClick={() => patch({ status: 'in_progress' })}>Start</button>}
        {t.status === 'in_progress' && <button className="btn" onClick={() => patch({ status: 'review' })}>Send for approval</button>}
        {t.status === 'review' && (isAdmin
          ? <button className="btn primary" onClick={async () => { await api.approveTask(t._id); reload(); }}>Approve and complete</button>
          : <span className="muted">Waiting for a CA admin</span>)}
        {t.status === 'review' && isAdmin && <button className="link" onClick={() => patch({ status: 'in_progress' })}>Send back</button>}
        {t.status === 'done' && <span className="muted">Completed{t.approvedAt ? ` ${d(t.approvedAt)}` : ''}</span>}
      </div>
    </div>
  );
}

export function Workflow({ user }) {
  const [tasks, setTasks] = useState(null);
  const [team, setTeam] = useState([]);
  const [who, setWho] = useState('all');
  const [msg, setMsg] = useState('');
  const load = () => api.tasks().then(setTasks);
  useEffect(() => { load(); api.team().then(setTeam); }, []);
  const gen = async () => { const r = await api.generateTasks(); setMsg(`Created ${r.tasksCreated} tasks and ${r.requestsCreated} document requests from the compliance calendar.`); load(); };
  if (!tasks) return <p className="muted">Loading…</p>;
  const list = tasks.filter((t) => who === 'all' || (who === 'me' ? t.assignee?._id === user.id : who === 'none' ? !t.assignee : t.assignee?._id === who));
  return (
    <section>
      <header className="page-head"><h1>Workflow</h1><p>Filings, client work and queries in one board. Work is created and assigned automatically.</p></header>
      <div className="toolbar">
        <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Filter by person">
          <option value="all">Everyone</option><option value="me">Assigned to me</option><option value="none">Unassigned</option>
          {team.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
        </select>
        <button className="btn primary" onClick={gen}>Create tasks from calendar</button>
      </div>
      {msg && <p className="okline">{msg}</p>}
      <div className="board">
        {COLS.map(([k, label]) => {
          const items = list.filter((t) => t.status === k);
          const shown = k === 'done' ? items.slice(-6).reverse() : items;
          return (
            <div key={k} className={`col col-${k}`}>
              <h2>{label} <span>{items.length}</span></h2>
              {shown.length === 0 ? <p className="muted">Nothing here.</p> : shown.map((t) => <TaskCard key={t._id} t={t} team={team} isAdmin={user.role === 'admin'} reload={load} />)}
            </div>);
        })}
      </div>
    </section>
  );
}

export function Requests() {
  const [list, setList] = useState(null);
  const [clients, setClients] = useState([]);
  const [f, setF] = useState({ client: '', title: '', description: '', dueDate: '' });
  const load = () => api.requests().then(setList);
  useEffect(() => { load(); api.clients().then((c) => { setClients(c); setF((x) => ({ ...x, client: c[0]?._id || '' })); }); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const add = async (e) => { e.preventDefault(); await api.createRequest(f); setF({ ...f, title: '', description: '' }); load(); };
  const pending = list?.filter((r) => r.status === 'requested').length || 0;
  return (
    <section>
      <header className="page-head"><h1>Document requests</h1><p>{pending} waiting on clients. Reminders go out automatically as due dates near.</p></header>
      <form className="panel kform" onSubmit={add}>
        <label>Client<select value={f.client} onChange={set('client')}>{clients.map((c) => <option key={c._id} value={c._id}>{c.company || c.name}</option>)}</select></label>
        <label>Due date<input type="date" value={f.dueDate} onChange={set('dueDate')} required /></label>
        <label className="wide">What do you need?<input value={f.title} onChange={set('title')} placeholder="Bank statements for December" required /></label>
        <button className="btn primary">Request from client</button>
      </form>
      {!list ? <p className="muted">Loading…</p> : (
        <table className="grid"><thead><tr><th>Client</th><th>Request</th><th>Due</th><th>Status</th><th>Reminders</th></tr></thead>
          <tbody>{list.map((r) => {
            const late = r.status === 'requested' && new Date(r.dueDate) < new Date(new Date().toDateString());
            return (<tr key={r._id}><td>{r.client?.company || r.client?.name}</td><td>{r.title}</td><td className={late ? 'lateText' : ''}>{d(r.dueDate)}{late ? ' · overdue' : ''}</td>
              <td><span className={`status ${r.status === 'received' ? 'answered' : 'escalated'}`}>{r.status === 'received' ? 'Received' : 'Waiting'}</span></td><td>{r.reminderCount}</td></tr>);
          })}</tbody></table>)}
    </section>
  );
}

export function Billing() {
  const [list, setList] = useState(null);
  const [clients, setClients] = useState([]);
  const [f, setF] = useState({ client: '', description: '', amount: '', dueDate: '' });
  const load = () => api.billing().then(setList);
  useEffect(() => { load(); api.clients().then((c) => { setClients(c); setF((x) => ({ ...x, client: c[0]?._id || '' })); }); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const add = async (e) => { e.preventDefault(); await api.createBilling(f); setF({ ...f, description: '', amount: '' }); load(); };
  const today = new Date(new Date().toDateString());
  const pend = (list || []).filter((b) => b.status === 'pending');
  const over = pend.filter((b) => new Date(b.dueDate) < today);
  return (
    <section>
      <header className="page-head"><h1>Fees and billing</h1><p>Track what clients owe. Overdue clients are reminded automatically.</p></header>
      <div className="tiles">
        <div className="tile"><span>Pending</span><strong>{inr(pend.reduce((s, b) => s + b.amount, 0))}</strong></div>
        <div className={`tile ${over.length ? 'hot' : ''}`}><span>Overdue</span><strong>{inr(over.reduce((s, b) => s + b.amount, 0))}</strong></div>
        <div className="tile"><span>Collected</span><strong>{inr((list || []).filter((b) => b.status === 'paid').reduce((s, b) => s + b.amount, 0))}</strong></div>
      </div>
      <form className="panel kform" onSubmit={add}>
        <label>Client<select value={f.client} onChange={set('client')}>{clients.map((c) => <option key={c._id} value={c._id}>{c.company || c.name}</option>)}</select></label>
        <label>Amount (₹)<input type="number" min="1" value={f.amount} onChange={set('amount')} required /></label>
        <label>Description<input value={f.description} onChange={set('description')} placeholder="GST compliance, December 2026" required /></label>
        <label>Due date<input type="date" value={f.dueDate} onChange={set('dueDate')} required /></label>
        <button className="btn primary">Create fee invoice</button>
      </form>
      {!list ? <p className="muted">Loading…</p> : (
        <table className="grid"><thead><tr><th>Client</th><th>For</th><th>Amount</th><th>Due</th><th>Status</th><th /></tr></thead>
          <tbody>{list.map((b) => {
            const late = b.status === 'pending' && new Date(b.dueDate) < today;
            return (<tr key={b._id}><td>{b.client?.company || b.client?.name}</td><td>{b.description}</td><td>{inr(b.amount)}</td><td className={late ? 'lateText' : ''}>{d(b.dueDate)}</td>
              <td><span className={`status ${b.status === 'paid' ? 'answered' : 'escalated'}`}>{b.status === 'paid' ? 'Paid' : late ? 'Overdue' : 'Pending'}</span></td>
              <td>{b.status === 'pending' && <button className="link" onClick={async () => { await api.markPaid(b._id); load(); }}>Mark paid</button>}</td></tr>);
          })}</tbody></table>)}
    </section>
  );
}

export function Books() {
  const [data, setData] = useState(null);
  const [clients, setClients] = useState([]);
  const [client, setClient] = useState('');
  useEffect(() => { api.clients().then(setClients); }, []);
  useEffect(() => { setData(null); api.books(client).then(setData); }, [client]);
  return (
    <section>
      <header className="page-head"><h1>Books</h1><p>Every invoice a client uploads is read and posted here, with input tax credit checked.</p></header>
      <div className="toolbar">
        <select value={client} onChange={(e) => setClient(e.target.value)} aria-label="Client">
          <option value="">All clients</option>{clients.map((c) => <option key={c._id} value={c._id}>{c.company || c.name}</option>)}
        </select>
        <button className="btn" onClick={() => api.exportBooks(client)}>Download CSV</button>
        <button className="btn primary" onClick={() => api.exportTallyXml(client)}>Download Tally XML</button>
      </div>
      {!data ? <p className="muted">Loading…</p> : (<>
        <div className="tiles">
          <div className="tile"><span>Purchases (taxable)</span><strong>{inr(data.totals.taxable)}</strong></div>
          <div className="tile"><span>ITC available</span><strong>{inr(data.totals.itcAvailable)}</strong></div>
          <div className={`tile ${data.totals.itcOnHold ? 'hot' : ''}`}><span>ITC on hold</span><strong>{inr(data.totals.itcOnHold)}</strong></div>
        </div>
        {data.entries.length === 0 ? <p className="muted">No entries yet. They appear when a client uploads an invoice.</p> : (
          <table className="grid"><thead><tr><th>Invoice</th><th>Supplier</th><th>Taxable</th><th>Tax</th><th>Total</th><th>ITC</th></tr></thead>
            <tbody>{data.entries.map((e) => (
              <tr key={e._id}><td><strong>{e.invoiceNumber || '—'}</strong><br /><span className="muted">{e.invoiceDate} · {e.client?.company}</span></td>
                <td>{e.party}<br /><span className="muted">{e.partyGstin}</span></td><td>{inr(e.taxable)}</td><td>{inr(e.cgst + e.sgst + e.igst)}</td><td>{inr(e.total)}</td>
                <td><span className={`status ${e.itcEligible ? 'answered' : 'escalated'}`}>{e.itcEligible ? 'Eligible' : 'On hold'}</span>{!e.itcEligible && <p className="muted">{e.holdReason}</p>}</td></tr>))}
            </tbody></table>)}
      </>)}
    </section>
  );
}

export function Automation({ user }) {
  const [log, setLog] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = () => api.automationLog().then(setLog);
  useEffect(() => { load(); }, []);
  const run = async () => { setBusy(true); await api.runAutomation(); await load(); setBusy(false); };
  const rules = [
    ['Compliance calendar to tasks', 'Every GST, TDS, advance tax and ITR due date in the next 30 days becomes a task for each client it applies to, with a checklist, assigned to the staff member with the lightest workload.'],
    ['Document collection', 'GSTR-1 and GSTR-3B tasks automatically ask the client for sales and purchase invoices ahead of the due date.'],
    ['Follow-ups', 'Clients are reminded about documents due within 3 days or overdue, and about unpaid fees. Staff are reminded about tasks due within 2 days. At most one reminder per item per day.'],
    ['Bookkeeping', 'Uploaded invoices are read, checked and posted to the purchase register. Invoices with a bad GSTIN or wrong tax are held back from ITC.'],
    ['Escalations', 'Client questions the assistant cannot answer become tasks for staff, and a CA reply closes the task and notifies the client.'],
  ];
  return (
    <section>
      <header className="page-head"><h1>Automation</h1><p>What now runs without anyone typing a reminder. The schedule runs at startup and every 6 hours.</p></header>
      <ul className="history">{rules.map(([t, b]) => <li key={t}><strong>{t}</strong><p className="muted">{b}</p></li>)}</ul>
      <div className="row" style={{ margin: '22px 0 12px' }}><h2>Recent runs</h2>
        {user.role === 'admin' && <button className="btn primary" onClick={run} disabled={busy}>{busy ? 'Running…' : 'Run now'}</button>}</div>
      {!log ? <p className="muted">Loading…</p> : log.length === 0 ? <p className="muted">No runs yet.</p> : (
        <ul className="history">{log.map((l) => <li key={l._id}><div className="row"><strong>{l.summary}</strong><span className="tag">{l.trigger}</span></div><p className="muted">{new Date(l.createdAt).toLocaleString('en-IN')}</p></li>)}</ul>)}
    </section>
  );
}
