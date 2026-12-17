import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

const inr = (n) => '₹ ' + Number(n || 0).toLocaleString('en-IN');
const fmt = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');

export function AgentsHub() {
  const [agents, setAgents] = useState(null);
  const [clients, setClients] = useState([]);
  const [logs, setLogs] = useState([]);
  const [sim, setSim] = useState({ clientId: '', message: 'What is the late fee for GSTR-3B?' });
  const [out, setOut] = useState({ clientId: '', templateName: 'doc_reminder', message: 'Reminder: Please upload your GSTR-3B purchase invoices before the 20th.' });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const load = async () => {
    const [a, l] = await Promise.all([api.agents(), api.whatsappLogs()]);
    setAgents(a);
    setLogs(l);
  };

  useEffect(() => {
    load();
    api.clients().then((c) => {
      setClients(c);
      if (c[0]?._id) {
        setSim((x) => ({ ...x, clientId: c[0]._id }));
        setOut((x) => ({ ...x, clientId: c[0]._id }));
      }
    });
  }, []);

  const runSim = async (e) => {
    e.preventDefault();
    if (!sim.clientId || !sim.message.trim()) return;
    setBusy(true); setNotice('');
    try {
      const r = await api.simulateWhatsApp(sim);
      setNotice(`WhatsApp AI replied (${r.result.status}): ${r.outbound.message.slice(0, 110)}…`);
      await load();
    } catch (err) { setNotice(err.message); }
    setBusy(false);
  };

  const sendTemplate = async (e) => {
    e.preventDefault();
    if (!out.clientId || !out.message.trim()) return;
    setBusy(true); setNotice('');
    try {
      await api.sendWhatsApp(out);
      setNotice('Outbound WhatsApp template logged & queued.');
      await load();
    } catch (err) { setNotice(err.message); }
    setBusy(false);
  };

  return (
    <section>
      <header className="page-head">
        <h1>RSR Enterprise AI Agent Portfolio</h1>
        <p>Five specialized AI agents working together across client support, document intelligence, firm knowledge, workflow automation, and executive telemetry.</p>
      </header>

      {!agents ? <p className="muted">Loading agents…</p> : (
        <div className="agent-grid">
          {agents.map((a) => (
            <div key={a.id} className="panel agent-card">
              <div className="row">
                <strong>{a.name}</strong>
                <span className="status answered">Active</span>
              </div>
              <p className="muted">{a.description}</p>
              <div className="agent-metrics">
                {a.metrics.map(([k, v]) => (
                  <div key={k}><span>{k}</span><b>{v}</b></div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <h2 className="sub">WhatsApp Omnichannel Console (24/7 Client Support)</h2>
      {notice && <p className="okline" style={{ marginBottom: 12 }}>{notice}</p>}
      <div className="two">
        <form className="panel" onSubmit={runSim}>
          <h2>Simulate Inbound WhatsApp Query</h2>
          <p className="muted">Test how the AI Assistant responds to a client on WhatsApp using your live Knowledge Base & escalation rules.</p>
          <label>Client<select value={sim.clientId} onChange={(e) => setSim({ ...sim, clientId: e.target.value })}>{clients.map((c) => <option key={c._id} value={c._id}>{c.company || c.name} ({c.phone || 'no phone'})</option>)}</select></label>
          <label>Incoming WhatsApp message<input value={sim.message} onChange={(e) => setSim({ ...sim, message: e.target.value })} required /></label>
          <button className="btn primary" disabled={busy}>Run WhatsApp AI Reply</button>
        </form>

        <form className="panel" onSubmit={sendTemplate}>
          <h2>Send Outbound WhatsApp Reminder</h2>
          <p className="muted">Dispatch compliance, document, or fee reminders using approved Meta/Twilio templates.</p>
          <label>Client<select value={out.clientId} onChange={(e) => setOut({ ...out, clientId: e.target.value })}>{clients.map((c) => <option key={c._id} value={c._id}>{c.company || c.name}</option>)}</select></label>
          <label>Template
            <select value={out.templateName} onChange={(e) => setOut({ ...out, templateName: e.target.value })}>
              <option value="doc_reminder">Document Collection Reminder</option>
              <option value="gstr3b_due">GSTR-3B Due Date Alert</option>
              <option value="fee_overdue">Fee Invoice Reminder</option>
            </select>
          </label>
          <label>Message<textarea rows={2} value={out.message} onChange={(e) => setOut({ ...out, message: e.target.value })} required /></label>
          <button className="btn" disabled={busy}>Send WhatsApp Template</button>
        </form>
      </div>

      <div className="panel">
        <h2>Recent WhatsApp Interactions</h2>
        {logs.length === 0 ? <p className="muted">No WhatsApp messages yet.</p> : (
          <table className="grid">
            <thead><tr><th>Direction</th><th>Client</th><th>Message</th><th>Status</th><th>Time</th></tr></thead>
            <tbody>
              {logs.map((m) => (
                <tr key={m._id}>
                  <td><span className={`status ${m.direction === 'inbound' ? 'escalated' : 'answered'}`}>{m.direction}</span></td>
                  <td><strong>{m.client?.company || m.client?.name || 'Client'}</strong><br /><span className="muted">{m.phone}</span></td>
                  <td>{m.message}</td>
                  <td><span className="tag">{m.status}</span></td>
                  <td>{fmt(m.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

export function IntegrationsHub() {
  const [logs, setLogs] = useState(null);
  const [provider, setProvider] = useState('TallyPrime');
  const [msg, setMsg] = useState('');
  const load = () => api.integrationLogs().then(setLogs);
  useEffect(() => { load(); }, []);

  const sync = async () => {
    const r = await api.syncErp(provider);
    setMsg(r.summary);
    load();
  };

  return (
    <section>
      <header className="page-head">
        <h1>Integrations &amp; Connectors</h1>
        <p>Connect your CA practice with TallyPrime, Zoho Books, ERP/CRM systems, and WhatsApp Business.</p>
      </header>

      {msg && <p className="okline" style={{ marginBottom: 12 }}>{msg}</p>}

      <div className="agent-grid">
        <div className="panel">
          <div className="row"><strong>TallyPrime XML Import</strong><span className="status answered">Ready</span></div>
          <p className="muted">Export ITC-eligible purchase invoices directly as TallyPrime Purchase Vouchers (XML) with CGST, SGST &amp; IGST ledger mapping.</p>
          <div className="acts">
            <button className="btn primary" onClick={async () => { await api.exportTallyXml(''); load(); }}>Download Tally XML</button>
            <button className="btn" onClick={async () => { await api.exportBooks(''); load(); }}>Download CSV</button>
          </div>
        </div>

        <div className="panel">
          <div className="row"><strong>ERP / Accounting Sync</strong><span className="status answered">Connected</span></div>
          <p className="muted">Sync verified purchase register entries and vendor GSTINs to your firm's accounting software.</p>
          <label>Target ERP / Accounting
            <select value={provider} onChange={(e) => setProvider(e.target.value)}>
              <option value="TallyPrime">TallyPrime</option>
              <option value="Zoho Books">Zoho Books</option>
              <option value="SAP Business One">SAP Business One</option>
            </select>
          </label>
          <button className="btn primary" onClick={sync}>Run Sync Now</button>
        </div>

        <div className="panel">
          <div className="row"><strong>WhatsApp Business / Twilio</strong><span className="status answered">Webhook Live</span></div>
          <p className="muted">Inbound webhook active at <code>POST /api/whatsapp/webhook</code>. Clients are auto-matched by profile phone number.</p>
        </div>
      </div>

      <h2 className="sub">Integration Activity Log</h2>
      {!logs ? <p className="muted">Loading…</p> : logs.length === 0 ? <p className="muted">No integration activity yet.</p> : (
        <ul className="history">
          {logs.map((l) => (
            <li key={l._id}>
              <div className="row"><strong>{l.summary}</strong><span className="tag">{l.type}</span></div>
              {l.details && <p className="muted">{l.details}</p>}
              <p className="muted">{fmt(l.createdAt)}{l.triggeredBy?.name ? ` · by ${l.triggeredBy.name}` : ''}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function SaaSGrowth() {
  const [firms, setFirms] = useState(null);
  const [selectedId, setSelectedId] = useState('');
  const [subTab, setSubTab] = useState('firms');
  const [newFirm, setNewFirm] = useState({ name: '', partnerName: '', email: '', phone: '', city: '', plan: 'Growth' });
  const [createdInfo, setCreatedInfo] = useState(null);
  const [savedMsg, setSavedMsg] = useState('');

  const load = async () => {
    const list = await api.firms();
    setFirms(list);
    if (!selectedId && list[0]?._id) setSelectedId(list[0]._id);
  };
  useEffect(() => { load(); }, []);

  const activeFirm = firms?.find((f) => f._id === selectedId) || firms?.[0];

  const addFirm = async (e) => {
    e.preventDefault();
    const r = await api.createFirm(newFirm);
    setCreatedInfo(r);
    setNewFirm({ name: '', partnerName: '', email: '', phone: '', city: '', plan: 'Growth' });
    await load();
    setSelectedId(r.firm._id);
  };

  const saveFirmPatch = async (patch) => {
    if (!activeFirm) return;
    await api.updateFirm(activeFirm._id, patch);
    setSavedMsg('Saved changes to MongoDB.');
    setTimeout(() => setSavedMsg(''), 3000);
    load();
  };

  if (!firms) return <p className="muted">Loading SaaS &amp; Growth console…</p>;

  const totalOneTime = (activeFirm?.commercial?.aiDevelopmentFee || 0) + (activeFirm?.commercial?.customIntegrationFee || 0) + (activeFirm?.commercial?.deploymentFee || 0);
  const totalMonthly = (activeFirm?.commercial?.monthlyAmc || 0) + (activeFirm?.commercial?.monthlyRetainer || 0);
  const partnerSharePct = activeFirm?.referral?.revenueSharePct || 0;
  const partnerMonthlyEst = Math.round((totalMonthly * partnerSharePct) / 100);

  return (
    <section>
      <header className="page-head">
        <h1>RSR Enterprise SaaS, Commercials &amp; Discovery</h1>
        <p>Multi-tenant CA firm onboarding, commercial proposal model, partner revenue-sharing (Ashishji), and first-meeting discovery notes.</p>
      </header>

      <div className="toolbar">
        <div className="seg" style={{ marginBottom: 0 }}>
          {[['firms', 'CA Firms (SaaS)'], ['boq', 'MVP BOQ & Quote'], ['commercial', 'Commercial Model'], ['partner', 'Partner & Referral'], ['discovery', '5-Question Discovery'], ['audit', 'Security & Audit']].map(([k, l]) => (
            <button key={k} className={subTab === k ? 'on' : ''} onClick={() => setSubTab(k)}>{l}</button>
          ))}
        </div>
        {activeFirm && (
          <select value={activeFirm._id} onChange={(e) => setSelectedId(e.target.value)} aria-label="Select CA firm">
            {firms.map((f) => <option key={f._id} value={f._id}>{f.name} ({f.plan})</option>)}
          </select>
        )}
      </div>

      {savedMsg && <p className="okline" style={{ marginBottom: 12 }}>{savedMsg}</p>}

      {subTab === 'firms' && (
        <>
          <form className="panel kform" onSubmit={addFirm}>
            <label>CA Firm Name<input value={newFirm.name} onChange={(e) => setNewFirm({ ...newFirm, name: e.target.value })} placeholder="e.g. Sharma & Associates" required /></label>
            <label>Managing Partner<input value={newFirm.partnerName} onChange={(e) => setNewFirm({ ...newFirm, partnerName: e.target.value })} placeholder="CA Rajesh Sharma" /></label>
            <label>Admin Email<input type="email" value={newFirm.email} onChange={(e) => setNewFirm({ ...newFirm, email: e.target.value })} placeholder="partner@firm.in" /></label>
            <label>City<input value={newFirm.city} onChange={(e) => setNewFirm({ ...newFirm, city: e.target.value })} placeholder="Bengaluru / Mumbai" /></label>
            <label>SaaS Plan
              <select value={newFirm.plan} onChange={(e) => setNewFirm({ ...newFirm, plan: e.target.value })}>
                <option>Starter</option><option>Growth</option><option>Enterprise</option>
              </select>
            </label>
            <label>Phone / WhatsApp<input value={newFirm.phone} onChange={(e) => setNewFirm({ ...newFirm, phone: e.target.value })} placeholder="+91 98..." /></label>
            {createdInfo && (
              <p className="okline wide">
                Onboarded {createdInfo.firm.name}.
                {createdInfo.tempPassword ? ` Admin temp password: ${createdInfo.tempPassword}` : ''}
              </p>
            )}
            <button className="btn primary">Onboard CA Firm</button>
          </form>

          <table className="grid">
            <thead><tr><th>CA Firm</th><th>Partner</th><th>City</th><th>Plan</th><th>Status</th><th>Monthly AMC + Retainer</th></tr></thead>
            <tbody>
              {firms.map((f) => (
                <tr key={f._id} className="click" onClick={() => setSelectedId(f._id)}>
                  <td><strong>{f.name}</strong><br /><span className="muted">{f.email}</span></td>
                  <td>{f.partnerName || '—'}</td>
                  <td>{f.city || '—'}</td>
                  <td><span className="tag">{f.plan}</span></td>
                  <td><span className={`status ${f.status === 'active' ? 'answered' : 'escalated'}`}>{f.status}</span></td>
                  <td>{inr((f.commercial?.monthlyAmc || 0) + (f.commercial?.monthlyRetainer || 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {subTab === 'commercial' && activeFirm && (
        <CommercialPanel firm={activeFirm} totalOneTime={totalOneTime} totalMonthly={totalMonthly} onSave={saveFirmPatch} />
      )}

      {subTab === 'partner' && activeFirm && (
        <PartnerPanel firm={activeFirm} totalOneTime={totalOneTime} totalMonthly={totalMonthly} partnerMonthlyEst={partnerMonthlyEst} onSave={saveFirmPatch} />
      )}

      {subTab === 'discovery' && activeFirm && (
        <DiscoveryPanel firm={activeFirm} onSave={saveFirmPatch} />
      )}

      {subTab === 'boq' && activeFirm && (
        <BoqPanel firm={activeFirm} onSave={saveFirmPatch} />
      )}

      {subTab === 'audit' && <AuditPanel />}
    </section>
  );
}

function CommercialPanel({ firm, totalOneTime, totalMonthly, onSave }) {
  const [c, setC] = useState(firm.commercial || {});
  useEffect(() => { setC(firm.commercial || {}); }, [firm._id]);
  const num = (k) => (e) => setC({ ...c, [k]: Number(e.target.value || 0) });

  return (
    <div className="panel">
      <div className="row">
        <div>
          <h2>Recommended Commercial Model — {firm.name}</h2>
          <p className="muted">Two commercial components: one-time setup/integration project fee + recurring monthly AMC, retainer &amp; API usage.</p>
        </div>
        <button className="btn primary" onClick={() => onSave({ commercial: c })}>Save Commercials</button>
      </div>
      <div className="tiles">
        <div className="tile"><span>Total One-Time Project Fee</span><strong>{inr(totalOneTime)}</strong></div>
        <div className="tile"><span>Monthly Recurring (AMC + Retainer)</span><strong>{inr(totalMonthly)}</strong></div>
        <div className="tile"><span>SaaS Plan</span><strong>{firm.plan}</strong></div>
      </div>
      <table className="grid">
        <thead><tr><th>Component</th><th>Commercial Model</th><th>Amount / Terms</th></tr></thead>
        <tbody>
          <tr><td>AI agent development</td><td>One-time project fee</td><td><input type="number" value={c.aiDevelopmentFee || 0} onChange={num('aiDevelopmentFee')} /></td></tr>
          <tr><td>Custom integrations (Tally / ERP / WhatsApp)</td><td>One-time project fee</td><td><input type="number" value={c.customIntegrationFee || 0} onChange={num('customIntegrationFee')} /></td></tr>
          <tr><td>Deployment and configuration</td><td>One-time project fee</td><td><input type="number" value={c.deploymentFee || 0} onChange={num('deploymentFee')} /></td></tr>
          <tr><td>Cloud and AI API usage</td><td>Actual usage / agreed plan</td><td><input value={c.apiUsageModel || ''} onChange={(e) => setC({ ...c, apiUsageModel: e.target.value })} /></td></tr>
          <tr><td>Technical support</td><td>Monthly AMC</td><td><input type="number" value={c.monthlyAmc || 0} onChange={num('monthlyAmc')} /></td></tr>
          <tr><td>Enhancements and new features</td><td>Monthly retainer or separate quote</td><td><input type="number" value={c.monthlyRetainer || 0} onChange={num('monthlyRetainer')} /></td></tr>
        </tbody>
      </table>
    </div>
  );
}

function PartnerPanel({ firm, totalOneTime, totalMonthly, partnerMonthlyEst, onSave }) {
  const [r, setR] = useState(firm.referral || {});
  useEffect(() => { setR(firm.referral || {}); }, [firm._id]);
  return (
    <div className="panel">
      <div className="row">
        <div>
          <h2>Business Development &amp; Referral Partner</h2>
          <p className="muted">Structured referral and revenue-sharing arrangement for CA firm introductions.</p>
        </div>
        <button className="btn primary" onClick={() => onSave({ referral: r })}>Save Partner Terms</button>
      </div>
      <div className="tiles">
        <div className="tile"><span>Partner Share (%)</span><strong>{r.revenueSharePct || 0}%</strong></div>
        <div className="tile"><span>Est. One-Time Payout</span><strong>{inr(Math.round((totalOneTime * (r.revenueSharePct || 0)) / 100))}</strong></div>
        <div className="tile"><span>Est. Monthly Share</span><strong>{inr(partnerMonthlyEst)}/mo</strong></div>
      </div>
      <div className="kform">
        <label>BD Partner Name<input value={r.partnerName || ''} onChange={(e) => setR({ ...r, partnerName: e.target.value })} /></label>
        <label>Revenue Share (%)<input type="number" min="0" max="50" value={r.revenueSharePct || 0} onChange={(e) => setR({ ...r, revenueSharePct: Number(e.target.value || 0) })} /></label>
        <label>Agreement Status
          <select value={r.agreementStatus || 'active'} onChange={(e) => setR({ ...r, agreementStatus: e.target.value })}>
            <option value="active">Active</option><option value="proposed">Proposed</option><option value="pending">Pending</option>
          </select>
        </label>
        <label className="wide">Terms &amp; Notes<textarea rows={2} value={r.notes || ''} onChange={(e) => setR({ ...r, notes: e.target.value })} /></label>
      </div>
    </div>
  );
}

function DiscoveryPanel({ firm, onSave }) {
  const [d, setD] = useState(firm.discovery || {});
  useEffect(() => { setD(firm.discovery || {}); }, [firm._id]);
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value });

  return (
    <div className="panel">
      <div className="row">
        <div>
          <h2>First-Meeting Discovery (5 Key Questions)</h2>
          <p className="muted">Ask for a demonstration of their current workflow and identify gaps rather than proposing features they already have.</p>
        </div>
        <button className="btn primary" onClick={() => onSave({ discovery: d })}>Save Discovery Notes</button>
      </div>
      <div className="kform">
        <label className="wide">1. Which existing software and AI agents are they currently using?
          <input value={d.existingSoftware || ''} onChange={set('existingSoftware')} />
        </label>
        <label className="wide">2. What business processes still require manual intervention?
          <textarea rows={2} value={d.manualProcesses || ''} onChange={set('manualProcesses')} />
        </label>
        <label className="wide">3. What repetitive work consumes the maximum employee time?
          <textarea rows={2} value={d.repetitiveWork || ''} onChange={set('repetitiveWork')} />
        </label>
        <label>4. Do they want AI agents for employees, customers or both?
          <select value={d.targetAudience || 'both'} onChange={set('targetAudience')}>
            <option value="both">Both (Employees &amp; Customers)</option>
            <option value="employees">Employees only</option>
            <option value="customers">Customers only</option>
          </select>
        </label>
        <label>5. Do they require integration with their existing software?
          <input value={d.integrationNeeds || ''} onChange={set('integrationNeeds')} />
        </label>
        <label className="wide">Current Workflow Demo Notes
          <textarea rows={2} value={d.workflowDemoNotes || ''} onChange={set('workflowDemoNotes')} />
        </label>
        <label className="wide">Identified Gaps to Target
          <textarea rows={2} value={d.identifiedGaps || ''} onChange={set('identifiedGaps')} />
        </label>
      </div>
    </div>
  );
}

const DEFAULT_PART_A = [
  { id: 1, item: 'Discovery workshop, requirement capture, solution architecture', module: 'Discovery', days: 5, rate: 8000 },
  { id: 2, item: 'AI Client Support Agent: website chat widget, FAQ + GST / Income Tax / TDS Q&A', module: 'Support Agent', days: 8, rate: 8000 },
  { id: 3, item: 'WhatsApp Business channel integration (inbound/outbound, templates)', module: 'Support Agent', days: 6, rate: 8000 },
  { id: 4, item: 'Firm Knowledge AI (RAG): ingestion of firm docs, FAQs, SOPs; vector search; source-grounded answers', module: 'Knowledge AI', days: 10, rate: 8000 },
  { id: 5, item: 'AI Document Intelligence: upload and extraction for invoices and bank/financial statements (2 document types)', module: 'Doc Intelligence', days: 10, rate: 8000 },
  { id: 6, item: 'Compliance reminders and workflow: GST / ITR / TDS due-date calendar, pending-document follow-ups', module: 'Workflow', days: 7, rate: 8000 },
  { id: 7, item: 'Escalation and human handoff of complex queries to CA team', module: 'Workflow', days: 4, rate: 8000 },
  { id: 8, item: 'Admin dashboard (basic): queries, chat logs, response times, unresolved queries', module: 'Dashboard', days: 8, rate: 8000 },
  { id: 9, item: 'Security: role-based access, audit logs, data encryption, AI guardrails and disclaimers', module: 'Security', days: 4, rate: 8000 },
  { id: 10, item: 'Integration with one existing system (API / CSV based, e.g. GST or accounting software)', module: 'Integration', days: 5, rate: 8000 },
  { id: 11, item: 'Testing, UAT support, prompt and accuracy tuning', module: 'QA', days: 6, rate: 8000 },
  { id: 12, item: 'Cloud deployment, configuration, go-live and staff training', module: 'Deployment', days: 4, rate: 8000 },
  { id: 13, item: 'Project management and governance', module: 'PM', days: 5, rate: 8000 },
];

const DEFAULT_PART_B = [
  { id: 1, item: 'Cloud hosting (AWS / Azure): app, database, storage', monthly: 15000 },
  { id: 2, item: 'LLM API usage (allowance for MVP volume)', monthly: 10000 },
  { id: 3, item: 'Vector database / search service', monthly: 3000 },
  { id: 4, item: 'WhatsApp Business API provider fee (Meta conversation charges extra, at actuals)', monthly: 5000 },
  { id: 5, item: 'OCR / document processing service', monthly: 4000 },
  { id: 6, item: 'Domain, SSL and monitoring', monthly: 1500 },
];

function BoqPanel({ firm, onSave }) {
  const [partA, setPartA] = useState(firm.boq?.partA || DEFAULT_PART_A);
  const [partB, setPartB] = useState(firm.boq?.partB || DEFAULT_PART_B);
  const [amc, setAmc] = useState(firm.boq?.amc ?? 40000);

  useEffect(() => {
    setPartA(firm.boq?.partA || DEFAULT_PART_A);
    setPartB(firm.boq?.partB || DEFAULT_PART_B);
    setAmc(firm.boq?.amc ?? 40000);
  }, [firm._id]);

  const updateDay = (idx, days) => setPartA(partA.map((r, i) => (i === idx ? { ...r, days: Number(days || 0) } : r)));
  const updateB = (idx, monthly) => setPartB(partB.map((r, i) => (i === idx ? { ...r, monthly: Number(monthly || 0) } : r)));

  const totalDays = partA.reduce((s, r) => s + r.days, 0);
  const totalPartA = partA.reduce((s, r) => s + r.days * r.rate, 0);
  const totalPartB = partB.reduce((s, r) => s + r.monthly, 0);
  const year1ExclGst = totalPartA + 12 * (totalPartB + amc);
  const gst = Math.round(year1ExclGst * 0.18);
  const year1InclGst = year1ExclGst + gst;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="panel">
        <div className="row">
          <div>
            <h2>Bill of Quantities (BOQ): MVP — {firm.name}</h2>
            <p className="muted">Prepared by RSR Technologies · Version 1.0 · Contact: Ramesh S P, CEO &amp; Managing Director</p>
          </div>
          <div className="acts">
            <button className="btn" onClick={() => window.print()}>Print / Save PDF</button>
            <button className="btn primary" onClick={() => onSave({ boq: { partA, partB, amc } })}>Save BOQ</button>
          </div>
        </div>

        <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 0 }}>
          <div className="kpi-card tone-blue"><span>Part A (One-time · {totalDays} days)</span><strong>{inr(totalPartA)}</strong></div>
          <div className="kpi-card tone-emerald"><span>Part B (Cloud &amp; AI / mo)</span><strong>{inr(totalPartB)}</strong></div>
          <div className="kpi-card tone-amber"><span>Part C (Monthly AMC)</span><strong>{inr(amc)}</strong></div>
          <div className="kpi-card tone-blue"><span>Year-1 Incl. 18% GST</span><strong>{inr(year1InclGst)}</strong></div>
        </div>
      </div>

      <div className="panel">
        <h2>Part A: One-time development and deployment</h2>
        <table className="grid">
          <thead><tr><th>#</th><th>Work item</th><th>Module</th><th>Person-days</th><th>Rate (₹/day)</th><th>Amount (₹)</th></tr></thead>
          <tbody>
            {partA.map((r, i) => (
              <tr key={r.id}>
                <td>{r.id}</td>
                <td>{r.item}</td>
                <td><span className="tag">{r.module}</span></td>
                <td><input type="number" min="0" value={r.days} onChange={(e) => updateDay(i, e.target.value)} style={{ width: 74 }} /></td>
                <td>{inr(r.rate)}</td>
                <td><strong>{inr(r.days * r.rate)}</strong></td>
              </tr>
            ))}
            <tr>
              <td colSpan={3}><strong>Total, Part A (one-time)</strong></td>
              <td><strong>{totalDays}</strong></td>
              <td />
              <td><strong>{inr(totalPartA)}</strong></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="two">
        <div className="panel">
          <h2>Part B: Cloud &amp; third-party usage (monthly)</h2>
          <table className="grid">
            <thead><tr><th>#</th><th>Item</th><th>Monthly (₹)</th></tr></thead>
            <tbody>
              {partB.map((r, i) => (
                <tr key={r.id}>
                  <td>{r.id}</td>
                  <td>{r.item}</td>
                  <td><input type="number" min="0" value={r.monthly} onChange={(e) => updateB(i, e.target.value)} style={{ width: 105 }} /></td>
                </tr>
              ))}
              <tr><td colSpan={2}><strong>Estimated monthly total, Part B</strong></td><td><strong>{inr(totalPartB)}</strong></td></tr>
            </tbody>
          </table>
        </div>

        <div className="panel">
          <h2>Part C, Timeline &amp; Payment Milestones</h2>
          <label>Monthly Technical Support, Monitoring &amp; Bug Fixes (AMC ₹)
            <input type="number" min="0" value={amc} onChange={(e) => setAmc(Number(e.target.value || 0))} />
          </label>
          <table className="kv">
            <tbody>
              <tr><th>Year-1 estimate (excl. GST)</th><td>{inr(year1ExclGst)}</td></tr>
              <tr><th>GST @ 18%</th><td>{inr(gst)}</td></tr>
              <tr><th>Year-1 estimate (incl. GST)</th><td><strong>{inr(year1InclGst)}</strong></td></tr>
            </tbody>
          </table>
          <p className="muted"><strong>10-Week Timeline:</strong> W1–2 Discovery &amp; KB · W3–6 Support Agent, WhatsApp, RAG, Doc AI · W7–8 Workflow, Dashboard, Security, Integration · W9–10 UAT, Training &amp; Go-live.</p>
          <p className="muted"><strong>Part A Milestones:</strong> 30% on kick-off · 40% on Week 6 prototype demo · 30% on UAT sign-off &amp; go-live. Quote validity: 30 days.</p>
        </div>
      </div>
    </div>
  );
}

function AuditPanel() {
  const [logs, setLogs] = useState(null);
  useEffect(() => { api.auditLogs().then(setLogs).catch(() => setLogs([])); }, []);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="agent-grid">
        <div className="panel"><div className="row"><strong>Role-Based Access Control</strong><span className="status answered">Enforced</span></div><p className="muted">JWT-authenticated RBAC across Client, CA Staff, and CA Admin roles.</p></div>
        <div className="panel"><div className="row"><strong>AI Guardrails &amp; Disclaimers</strong><span className="status answered">Active</span></div><p className="muted">RAG answers grounded only in firm-approved knowledge; advisory/notice queries auto-escalate to a CA.</p></div>
        <div className="panel"><div className="row"><strong>Data Privacy &amp; Encryption</strong><span className="status answered">Active</span></div><p className="muted">Client data is isolated per firm and never used to train public models.</p></div>
      </div>
      <div className="panel">
        <h2>Security &amp; Activity Audit Log</h2>
        {!logs ? <p className="muted">Loading audit logs…</p> : logs.length === 0 ? <p className="muted">No audit events recorded yet.</p> : (
          <table className="grid">
            <thead><tr><th>Action</th><th>Actor</th><th>Role</th><th>Resource</th><th>Details</th><th>Time</th></tr></thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l._id}>
                  <td><span className="tag">{l.action}</span></td>
                  <td>{l.actorEmail || 'System'}</td>
                  <td>{l.actorRole || '—'}</td>
                  <td>{l.resource}</td>
                  <td className="muted">{l.details}</td>
                  <td>{fmt(l.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
