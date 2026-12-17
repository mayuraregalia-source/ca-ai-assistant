// Workflow automation: turns the compliance calendar into assigned tasks and document requests,
// then chases clients and staff. Planning is pure (testable); apply* functions touch MongoDB.

const { upcoming } = require('./deadlines');

const CHECKLISTS = {
  'GSTR-1': ['Collect sales invoices', 'Reconcile sales register', 'Prepare GSTR-1', 'Client approval', 'File and save acknowledgement'],
  'GSTR-3B': ['Collect purchase invoices', 'Match ITC with GSTR-2B', 'Compute tax liability', 'Client approval for payment', 'File and pay'],
  'GSTR-9': ['Reconcile books with GSTR-1 and 3B', 'Prepare annual return', 'Client approval', 'File'],
  'TDS/TCS payment': ['Compute TDS deducted', 'Prepare challan', 'Pay and save CIN'],
  'Advance tax': ['Estimate income for the year', 'Compute instalment', 'Client approval', 'Pay challan'],
  ITR: ['Collect Form 16/26AS/AIS', 'Prepare return', 'Client approval', 'File and e-verify'],
};
const DEFAULT_CHECK = ['Gather information', 'Prepare filing', 'Client approval', 'File and save acknowledgement'];
const GST_FORMS = new Set(['GSTR-1', 'GSTR-3B', 'GSTR-9']);
const OTHER_FORMS = (f) => f === 'TDS/TCS payment' || f === 'Advance tax' || f === 'ITR' || /^TDS return/.test(f);

const DAY = 86400000;
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const monthName = (d) => new Date(d).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });

// existingKeys: Set of autoKeys already created; load: { staffId: openTaskCount }
function planTasks({ clients, deadlines, existingKeys, staff, load, today = new Date() }) {
  const tasks = [];
  const requests = [];
  const L = { ...load };
  staff.forEach((s) => (L[s] = L[s] || 0));
  const pick = () => staff.slice().sort((a, b) => L[a] - L[b])[0];

  for (const c of clients) {
    for (const d of deadlines) {
      const gst = GST_FORMS.has(d.form);
      if (gst ? !c.gstin : !OTHER_FORMS(d.form)) continue;
      const key = `${c.id}|${d.form}|${d.dueDate}`;
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);

      const due = new Date(d.dueDate + 'T00:00:00');
      const prev = new Date(due.getFullYear(), due.getMonth() - 1, 1);
      const assignee = staff.length ? pick() : undefined;
      if (assignee) L[assignee]++;
      tasks.push({
        key, client: c.id, assignee, form: d.form, category: d.category, dueDate: due,
        title: `${d.form} - ${c.company || c.name}`, period: gst ? monthName(prev) : monthName(due),
        priority: d.daysLeft <= 3 ? 'high' : 'normal', checklist: (CHECKLISTS[d.form] || DEFAULT_CHECK).map((label) => ({ label })),
      });

      if (d.form === 'GSTR-1' || d.form === 'GSTR-3B') {
        const lead = d.form === 'GSTR-1' ? 5 : 6;
        const what = d.form === 'GSTR-1' ? 'Sales invoices' : 'Purchase invoices and expense bills';
        const reqDue = new Date(Math.max(due.getTime() - lead * DAY, today.getTime() + DAY));
        requests.push({ key: `${key}|docs`, taskKey: key, client: c.id, title: `${what} for ${monthName(prev)}`, description: `Needed to prepare ${d.form}. Upload PDFs, photos or text files.`, dueDate: reqDue });
      }
    }
  }
  return { tasks, requests };
}

const HOURS = 3600000;
function planReminders({ now = new Date(), requests, fees, tasks }) {
  const stale = (d) => !d || now - new Date(d) > 20 * HOURS;
  const out = { notifications: [], touch: { requests: [], fees: [], tasks: [] } };
  const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

  for (const r of requests) {
    if (r.status !== 'requested' || !stale(r.lastReminderAt)) continue;
    const left = Math.ceil((new Date(r.dueDate) - now) / DAY);
    if (left > 3) continue;
    out.notifications.push({ user: r.client, kind: 'document', title: left < 0 ? `Overdue: ${r.title}` : `Please send: ${r.title}`, body: left < 0 ? `We asked for this by ${fmt(r.dueDate)} and it is holding up your filing.` : `Needed by ${fmt(r.dueDate)} so your filing is not delayed.` });
    out.touch.requests.push(r._id);
  }
  for (const f of fees) {
    if (f.status !== 'pending' || new Date(f.dueDate) >= now || !stale(f.lastReminderAt)) continue;
    out.notifications.push({ user: f.client, kind: 'fee', title: `Payment due: ${f.description}`, body: `Rs ${Number(f.amount).toLocaleString('en-IN')} was due on ${fmt(f.dueDate)}.` });
    out.touch.fees.push(f._id);
  }
  for (const t of tasks) {
    if (t.status === 'done' || !t.assignee || !stale(t.lastReminderAt)) continue;
    const left = Math.ceil((new Date(t.dueDate) - now) / DAY);
    if (left > 2) continue;
    out.notifications.push({ user: t.assignee, kind: 'task', title: left < 0 ? `Overdue task: ${t.title}` : `Due in ${left} day${left === 1 ? '' : 's'}: ${t.title}`, body: `${t.form} for ${t.period}. Status: ${t.status.replace('_', ' ')}.` });
    out.touch.tasks.push(t._id);
  }
  return out;
}

async function generateTasks(horizonDays = 30) {
  const User = require('../models/User');
  const Task = require('../models/Task');
  const DocRequest = require('../models/DocRequest');
  const [clients, staff, existingTasks, existingReqs, open] = await Promise.all([
    User.find({ role: 'client' }).lean(),
    User.find({ role: { $in: ['staff', 'admin'] } }).lean(),
    Task.find({ autoKey: { $exists: true } }).select('autoKey').lean(),
    DocRequest.find({ autoKey: { $exists: true } }).select('autoKey').lean(),
    Task.aggregate([{ $match: { status: { $ne: 'done' }, assignee: { $exists: true } } }, { $group: { _id: '$assignee', n: { $sum: 1 } } }]),
  ]);
  const staffIds = staff.filter((s) => s.role === 'staff').map((s) => String(s._id));
  const pool = staffIds.length ? staffIds : staff.map((s) => String(s._id));
  const load = Object.fromEntries(open.map((o) => [String(o._id), o.n]));
  const existing = new Set([...existingTasks, ...existingReqs].map((x) => x.autoKey));

  const plan = planTasks({
    clients: clients.map((c) => ({ id: String(c._id), name: c.name, company: c.company, gstin: c.gstin })),
    deadlines: upcoming(new Date(), horizonDays), existingKeys: existing, staff: pool, load,
  });

  const created = {};
  for (const t of plan.tasks) {
    const { key, ...rest } = t;
    created[key] = await Task.create({ ...rest, source: 'auto', autoKey: key });
  }
  for (const r of plan.requests) {
    const { key, taskKey, ...rest } = r;
    await DocRequest.create({ ...rest, autoKey: key, task: created[taskKey]?._id });
  }
  return { tasksCreated: plan.tasks.length, requestsCreated: plan.requests.length };
}

async function sendReminders() {
  const Task = require('../models/Task');
  const DocRequest = require('../models/DocRequest');
  const Billing = require('../models/Billing');
  const Notification = require('../models/Notification');
  const [requests, fees, tasks] = await Promise.all([
    DocRequest.find({ status: 'requested' }), Billing.find({ status: 'pending' }), Task.find({ status: { $ne: 'done' } }),
  ]);
  const plan = planReminders({ requests, fees, tasks });
  if (plan.notifications.length) await Notification.insertMany(plan.notifications);
  const now = new Date();
  await Promise.all([
    DocRequest.updateMany({ _id: { $in: plan.touch.requests } }, { $set: { lastReminderAt: now }, $inc: { reminderCount: 1 } }),
    Billing.updateMany({ _id: { $in: plan.touch.fees } }, { $set: { lastReminderAt: now }, $inc: { reminderCount: 1 } }),
    Task.updateMany({ _id: { $in: plan.touch.tasks } }, { $set: { lastReminderAt: now } }),
  ]);
  return { remindersSent: plan.notifications.length };
}

async function runAll(trigger = 'scheduled') {
  const AutomationLog = require('../models/AutomationLog');
  const g = await generateTasks();
  const r = await sendReminders();
  const summary = `Created ${g.tasksCreated} task${g.tasksCreated === 1 ? '' : 's'} and ${g.requestsCreated} document request${g.requestsCreated === 1 ? '' : 's'}; sent ${r.remindersSent} reminder${r.remindersSent === 1 ? '' : 's'}.`;
  const log = await AutomationLog.create({ trigger, summary, ...g, ...r });
  return { ...g, ...r, summary, log };
}

async function pickStaff() {
  const User = require('../models/User');
  const Task = require('../models/Task');
  const staff = await User.find({ role: 'staff' }).select('_id').lean();
  if (!staff.length) return undefined;
  const open = await Task.aggregate([{ $match: { status: { $ne: 'done' }, assignee: { $in: staff.map((s) => s._id) } } }, { $group: { _id: '$assignee', n: { $sum: 1 } } }]);
  const load = Object.fromEntries(open.map((o) => [String(o._id), o.n]));
  return staff.map((s) => s._id).sort((a, b) => (load[String(a)] || 0) - (load[String(b)] || 0))[0];
}

module.exports = { pickStaff, planTasks, planReminders, generateTasks, sendReminders, runAll, CHECKLISTS };
