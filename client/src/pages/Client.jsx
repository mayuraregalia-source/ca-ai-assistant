import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import Shell from '../components/Shell.jsx';
import { DeadlineList } from '../components/Deadlines.jsx';
import Notifications from '../components/Notifications.jsx';


const MENU = [
  ['GST queries', 'ti', ['What is the late fee for filing GSTR-3B late?', 'Can I claim ITC on a car bought for my business?', 'When is an e-way bill required?', 'What is reverse charge?']],
  ['Income tax', 'ti', ['What is the due date for filing my income tax return?', 'How does advance tax work?', 'Old vs new tax regime: which is better?']],
  ['TDS and compliance', 'ti', ['What is the TDS rate on contractor payments?', 'When must TDS be deposited?', 'What documents should I keep for audit?']],
];

function Assistant({ user, go }) {
  const [msgs, setMsgs] = useState([{ role: 'ai', type: 'welcome', answer: `Hello ${user.name.split(' ')[0]}. Ask me about GST, TDS, income tax or your filing dates. If something needs a CA, I will pass it to the team.` }]);
  const [text, setText] = useState('');
  const [language, setLanguage] = useState('en');
  const [busy, setBusy] = useState(false);
  const [topic, setTopic] = useState(null);
  const end = useRef();
  useEffect(() => end.current?.scrollIntoView({ behavior: 'smooth' }), [msgs, busy]);

  const send = async (q) => {
    const message = (q ?? text).trim();
    if (!message || busy) return;
    setText(''); setBusy(true);
    setMsgs((m) => [...m, { role: 'me', answer: message }]);
    try { const r = await api.chat(message, 'web', language); setMsgs((m) => [...m, { role: 'ai', ...r }]); }
    catch (e) { setMsgs((m) => [...m, { role: 'ai', type: 'error', answer: e.message }]); }
    setBusy(false);
  };

  return (
    <section className="chat">
      <header className="page-head"><h1>Ask the assistant</h1><p>Answers come from your CA firm’s approved knowledge base.</p></header>
      <div className="thread">
        {msgs.map((m, i) => (
          <div key={i} className={`bubble ${m.role} ${m.type || ''}`}>
            {m.type === 'escalation' && <p className="tag amber">Sent to your CA team{m.priority === 'high' ? ' · priority' : ''}</p>}
            <p className="text">{m.answer}</p>
            {m.type === 'deadlines' && <DeadlineList items={m.deadlines} compact />}
            {m.type === 'escalation' && <p className="why">Why: {m.reason}</p>}
            {m.references?.length > 0 && (
              <div className="refs">
                {m.references.map((r) => <div key={r.title}><span>Reference</span><strong>{r.reference}</strong><em>{r.title}</em></div>)}
                <p className="conf">Match confidence {Math.round(m.confidence * 100)}%</p>
              </div>
            )}
            {m.disclaimer && <p className="fine">{m.disclaimer}</p>}
          </div>
        ))}
        {busy && <div className="bubble ai"><p className="text typing">Looking through the knowledge base…</p></div>}
        <div ref={end} />
      </div>
      {msgs.length < 3 && (
        <div className="menu">
          <p className="muted">How can I help you today?</p>
          <div className="menu-grid">
            {MENU.map(([label, , qs]) => <button key={label} className={topic === label ? 'on' : ''} onClick={() => setTopic(topic === label ? null : label)}>{label}</button>)}
            <button onClick={() => go('documents')}>Upload document and analyze</button>
            <button onClick={() => send('What are my upcoming compliance deadlines?')}>Filing deadlines and reminders</button>
          </div>
          {topic && <div className="chips">{MENU.find((m) => m[0] === topic)[2].map((q) => <button key={q} onClick={() => { setTopic(null); send(q); }}>{q}</button>)}</div>}
        </div>)}
      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <select value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language" style={{ width: 115 }}>
          <option value="en">English</option>
          <option value="hi">Hindi</option>
          <option value="kn">Kannada</option>
          <option value="ta">Tamil</option>
        </select>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your question" aria-label="Your question" />
        <button className="btn primary" disabled={busy || !text.trim()}>Send</button>
      </form>
    </section>
  );
}

const money = (n) => (n == null ? '—' : '₹ ' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2 }));

function Documents() {
  const [docs, setDocs] = useState([]);
  const [current, setCurrent] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);
  const load = () => api.myDocs().then(setDocs).catch(() => {});
  useEffect(() => { load(); }, []);

  const upload = async (file) => {
    if (!file) return;
    setBusy(true); setError(''); setCurrent(null);
    try { setCurrent(await api.uploadDoc(file)); load(); } catch (e) { setError(e.message); }
    setBusy(false);
  };
  const escalate = async (id) => { await api.escalateDoc(id); setCurrent({ ...current, escalated: true }); load(); };

  const f = current?.extracted || {};
  const invoiceRows = [
    ['Invoice number', f.invoiceNumber], ['Invoice date', f.invoiceDate], ['Supplier', f.vendorName], ['Supplier GSTIN', f.vendorGstin],
    ['Buyer', f.buyerName], ['Buyer GSTIN', f.buyerGstin], ['HSN / SAC', f.hsnSac], ['GST rate', f.gstRate != null ? `${f.gstRate}%` : null],
    ['Taxable value', f.taxableValue != null ? money(f.taxableValue) : null], ['CGST', f.cgst != null ? money(f.cgst) : null],
    ['SGST', f.sgst != null ? money(f.sgst) : null], ['IGST', f.igst != null ? money(f.igst) : null], ['Total', f.totalAmount != null ? money(f.totalAmount) : null],
  ];
  const bankRows = [
    ['Bank name', f.bankName], ['Account number', f.accountNumber], ['IFSC', f.ifsc], ['Statement period', f.statementPeriod],
    ['Opening balance', f.openingBalance != null ? money(f.openingBalance) : null],
    ['Total credits', f.totalCredits != null ? money(f.totalCredits) : null],
    ['Total debits', f.totalDebits != null ? money(f.totalDebits) : null],
    ['Closing balance', f.closingBalance != null ? money(f.closingBalance) : null],
  ];
  const tdsRows = [
    ['Deductor', f.deductor], ['TAN', f.tan], ['PAN', f.pan], ['Assessment Year', f.assessmentYear],
    ['Total TDS Deducted', f.totalTds != null ? money(f.totalTds) : null],
  ];
  const finRows = [
    ['Period', f.period], ['Revenue', f.revenue != null ? money(f.revenue) : null],
    ['Net Profit', f.netProfit != null ? money(f.netProfit) : null],
    ['Total Assets', f.totalAssets != null ? money(f.totalAssets) : null],
    ['Total Liabilities', f.totalLiabilities != null ? money(f.totalLiabilities) : null],
  ];
  const rows = current?.docType === 'Bank Statement' ? bankRows
    : current?.docType === 'TDS Document' ? tdsRows
    : current?.docType === 'Financial Statement' ? finRows
    : invoiceRows;
  const supported = ['Tax Invoice', 'Bank Statement', 'TDS Document', 'Financial Statement'].includes(current?.docType);

  return (
    <section>
      <header className="page-head"><h1>Documents</h1><p>Upload an invoice and the assistant reads it for you. PDF, image or text file, up to 10 MB.</p></header>
      <label className={`drop ${drag ? 'on' : ''}`} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files[0]); }}>
        <input type="file" accept=".pdf,.png,.jpg,.jpeg,.txt" onChange={(e) => upload(e.target.files[0])} hidden />
        <strong>{busy ? 'Reading your document…' : 'Drop an invoice here or choose a file'}</strong>
        <span>Try the files in server/samples</span>
      </label>
      {error && <p className="error" role="alert">{error}</p>}

      {current && (
        <div className="result">
          <div className="result-head"><h2>{current.originalName}</h2><span className="tag">{current.docType}</span></div>
          {supported ? (
            <table className="kv"><tbody>{rows.map(([k, v]) => <tr key={k}><th>{k}</th><td className={v ? '' : 'missing'}>{v || 'Not found'}</td></tr>)}</tbody></table>
          ) : <p className="muted">This document was classified as {current.docType}. A CA can review it directly.</p>}
          {current.warnings.length > 0 && (
            <div className="warn"><strong>Needs attention</strong><ul>{current.warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>
          )}
          {current.warnings.length === 0 && supported && <p className="okline">All checks passed ({current.docType === 'Bank Statement' ? 'balance reconciliation verified' : 'GSTIN checksum, tax arithmetic and tax type'}).</p>}
          <button className="btn" disabled={current.escalated} onClick={() => escalate(current._id)}>{current.escalated ? 'Sent to your CA' : 'Send to my CA for review'}</button>
        </div>
      )}

      <h2 className="sub">Your uploads</h2>
      {docs.length === 0 ? <p className="muted">No documents yet. Upload your first invoice above.</p> : (
        <table className="grid"><thead><tr><th>File</th><th>Type</th><th>Checks</th><th>Uploaded</th></tr></thead>
          <tbody>{docs.map((d) => <tr key={d._id}><td>{d.originalName}</td><td>{d.docType}</td><td>{d.warnings.length ? `${d.warnings.length} to review` : 'Clear'}</td><td>{new Date(d.createdAt).toLocaleDateString('en-IN')}</td></tr>)}</tbody></table>
      )}
    </section>
  );
}

function Deadlines() {
  const [data, setData] = useState(null);
  useEffect(() => { api.deadlines().then(setData); }, []);
  return (
    <section>
      <header className="page-head"><h1>Compliance deadlines</h1><p>Next 90 days.</p></header>
      {!data ? <p className="muted">Loading…</p> : <><DeadlineList items={data.deadlines} /><p className="fine">{data.note}</p></>}
    </section>
  );
}

function MyQueries() {
  const [list, setList] = useState(null);
  useEffect(() => { api.myQueries().then(setList); }, []);
  const label = { answered: 'Answered by assistant', escalated: 'With your CA team', resolved: 'Answered by your CA' };
  return (
    <section>
      <header className="page-head"><h1>My questions</h1><p>Everything you have asked, and who answered.</p></header>
      {!list ? <p className="muted">Loading…</p> : list.length === 0 ? <p className="muted">You have not asked anything yet. Open Assistant to start.</p> : (
        <ul className="history">{list.map((q) => (
          <li key={q._id}>
            <div className="row"><strong>{q.question}</strong><span className={`status ${q.status}`}>{label[q.status]}</span></div>
            <p className="muted">{new Date(q.createdAt).toLocaleString('en-IN')} · {q.category}</p>
            {q.caReply && <blockquote><strong>CA reply</strong>{q.caReply}</blockquote>}
          </li>))}
        </ul>
      )}
    </section>
  );
}

function Todo({ onChange }) {
  const [list, setList] = useState(null);
  const [busy, setBusy] = useState('');
  const [done, setDone] = useState({});
  const load = () => api.myRequests().then((r) => { setList(r); onChange(r.filter((x) => x.status === 'requested').length); });
  useEffect(() => { load(); }, []);
  const upload = async (r, file) => {
    if (!file) return;
    setBusy(r._id);
    try { const res = await api.uploadRequest(r._id, file); setDone((x) => ({ ...x, [r._id]: res })); await load(); }
    catch (e) { setDone((x) => ({ ...x, [r._id]: { error: e.message } })); }
    setBusy('');
  };
  const late = (r) => r.status === 'requested' && new Date(r.dueDate) < new Date(new Date().toDateString());
  return (
    <section>
      <header className="page-head"><h1>To do</h1><p>What your CA team needs from you, so your filings are not delayed.</p></header>
      {!list ? <p className="muted">Loading…</p> : list.length === 0 ? <p className="muted">Nothing needed from you right now.</p> : (
        <ul className="history">{list.map((r) => (
          <li key={r._id}>
            <div className="row"><strong>{r.title}</strong><span className={`status ${r.status === 'received' ? 'answered' : late(r) ? 'high' : 'escalated'}`}>{r.status === 'received' ? 'Sent' : late(r) ? 'Overdue' : 'Needed'}</span></div>
            <p className="muted">{r.description} Due {new Date(r.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}.</p>
            {r.status === 'requested' && (
              <label className="btn upl">{busy === r._id ? 'Reading…' : 'Upload file'}<input type="file" accept=".pdf,.png,.jpg,.jpeg,.txt" hidden onChange={(e) => upload(r, e.target.files[0])} /></label>)}
            {done[r._id]?.error && <p className="error">{done[r._id].error}</p>}
            {done[r._id]?.document && (<p className="okline">Received and read{done[r._id].postedToBooks ? ' and added to your books' : ''}.{done[r._id].document.warnings?.length ? ` Your CA will check: ${done[r._id].document.warnings[0]}` : ''}</p>)}
          </li>))}
        </ul>)}
      <div style={{ marginTop: 22 }}><Notifications title="Updates from your CA" /></div>
    </section>
  );
}

function MyBilling() {
  const [list, setList] = useState(null);
  useEffect(() => { api.myBilling().then(setList); }, []);
  const today = new Date(new Date().toDateString());
  return (
    <section>
      <header className="page-head"><h1>Billing</h1><p>Fees for the services your CA firm provides.</p></header>
      {!list ? <p className="muted">Loading…</p> : list.length === 0 ? <p className="muted">No fee invoices yet.</p> : (
        <table className="grid"><thead><tr><th>For</th><th>Amount</th><th>Due</th><th>Status</th></tr></thead>
          <tbody>{list.map((b) => { const late = b.status === 'pending' && new Date(b.dueDate) < today; return (
            <tr key={b._id}><td>{b.description}</td><td>₹ {b.amount.toLocaleString('en-IN')}</td><td>{new Date(b.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</td>
              <td><span className={`status ${b.status === 'paid' ? 'answered' : late ? 'high' : 'escalated'}`}>{b.status === 'paid' ? 'Paid' : late ? 'Overdue' : 'Due'}</span></td></tr>); })}</tbody></table>)}
    </section>
  );
}

export default function Client({ user, onSignOut }) {
  const [tab, setTab] = useState('todo');
  const [pending, setPending] = useState(0);
  useEffect(() => { api.myRequests().then((r) => setPending(r.filter((x) => x.status === 'requested').length)).catch(() => {}); }, []);
  const tabs = [['todo', 'To do'], ['assistant', 'Assistant'], ['documents', 'Documents'], ['deadlines', 'Deadlines'], ['billing', 'Billing'], ['history', 'My questions']];
  return (
    <Shell user={user} tabs={tabs} tab={tab} setTab={setTab} onSignOut={onSignOut} badge={{ todo: pending }}>
      {tab === 'todo' && <Todo onChange={setPending} />}
      {tab === 'billing' && <MyBilling />}
      {tab === 'assistant' && <Assistant user={user} go={setTab} />}
      {tab === 'documents' && <Documents />}
      {tab === 'deadlines' && <Deadlines />}
      {tab === 'history' && <MyQueries />}
    </Shell>
  );
}
