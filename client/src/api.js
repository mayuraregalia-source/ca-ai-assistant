const KEY = 'ca_token';
export const getToken = () => localStorage.getItem(KEY);
export const setToken = (t) => (t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY));

async function request(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) });
  } catch {
    throw new Error('Cannot reach the server. Check that the backend is running.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || 'Something went wrong.');
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  register: (body) => request('/auth/register', { method: 'POST', body }),
  me: () => request('/auth/me'),
  chat: (message, channel, language = 'en') => request('/chat', { method: 'POST', body: { message, channel, language } }),
  deadlines: () => request('/deadlines?days=90'),
  myQueries: () => request('/queries/mine'),
  myDocs: () => request('/documents/mine'),
  uploadDoc: (file) => { const f = new FormData(); f.append('file', file); return request('/documents', { method: 'POST', form: f }); },
  escalateDoc: (id) => request(`/documents/${id}/escalate`, { method: 'POST' }),
  stats: (days = 7) => request(`/admin/stats?days=${days}`),
  clients: () => request('/admin/clients'),
  queries: (status) => request(`/queries${status ? `?status=${status}` : ''}`),
  reply: (id, caReply) => request(`/queries/${id}`, { method: 'PATCH', body: { caReply } }),
  tasks: () => request('/tasks'),
  patchTask: (id, body) => request(`/tasks/${id}`, { method: 'PATCH', body }),
  approveTask: (id) => request(`/tasks/${id}/approve`, { method: 'POST' }),
  generateTasks: () => request('/tasks/generate', { method: 'POST' }),
  createTask: (body) => request('/tasks', { method: 'POST', body }),
  team: () => request('/admin/team'),
  workflowStats: () => request('/admin/workflow-stats'),
  requests: () => request('/requests'),
  createRequest: (body) => request('/requests', { method: 'POST', body }),
  myRequests: () => request('/requests/mine'),
  uploadRequest: (id, file) => { const f = new FormData(); f.append('file', file); return request(`/requests/${id}/upload`, { method: 'POST', form: f }); },
  billing: () => request('/billing'),
  createBilling: (body) => request('/billing', { method: 'POST', body }),
  markPaid: (id) => request(`/billing/${id}/paid`, { method: 'POST' }),
  myBilling: () => request('/billing/mine'),
  books: (client) => request(`/books${client ? `?client=${client}` : ''}`),
  notifications: () => request('/notifications'),
  readAll: () => request('/notifications/read-all', { method: 'POST' }),
  automationLog: () => request('/automation/log'),
  runAutomation: () => request('/automation/run', { method: 'POST' }),
  exportBooks: async (client) => {
    const res = await fetch(`/api/books/export.csv${client ? `?client=${client}` : ''}`, { headers: { Authorization: `Bearer ${getToken()}` } });
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a'); a.href = url; a.download = 'purchase-register.csv'; a.click(); URL.revokeObjectURL(url);
  },
  exportTallyXml: async (client, company = 'Sunrise Traders') => {
    const qs = new URLSearchParams();
    if (client) qs.set('client', client);
    if (company) qs.set('company', company);
    const res = await fetch(`/api/books/export.xml?${qs.toString()}`, { headers: { Authorization: `Bearer ${getToken()}` } });
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a'); a.href = url; a.download = 'tally-purchase-vouchers.xml'; a.click(); URL.revokeObjectURL(url);
  },
  teamPerformance: () => request('/admin/team-performance'),
  addClient: (body) => request('/admin/clients', { method: 'POST', body }),
  knowledge: () => request('/knowledge'),
  addKnowledge: (body) => request('/knowledge', { method: 'POST', body }),
  importKnowledge: (file, category = 'General', reference = '') => {
    const f = new FormData(); f.append('file', file); f.append('category', category); f.append('reference', reference);
    return request('/knowledge/import', { method: 'POST', form: f });
  },
  deleteKnowledge: (id) => request(`/knowledge/${id}`, { method: 'DELETE' }),
  agents: () => request('/enterprise/agents'),
  firms: () => request('/enterprise/firms'),
  createFirm: (body) => request('/enterprise/firms', { method: 'POST', body }),
  updateFirm: (id, body) => request(`/enterprise/firms/${id}`, { method: 'PATCH', body }),
  whatsappLogs: () => request('/enterprise/whatsapp/logs'),
  sendWhatsApp: (body) => request('/enterprise/whatsapp/send', { method: 'POST', body }),
  simulateWhatsApp: (body) => request('/enterprise/whatsapp/simulate', { method: 'POST', body }),
  integrationLogs: () => request('/enterprise/integrations/logs'),
  syncErp: (provider) => request('/enterprise/integrations/erp-sync', { method: 'POST', body: { provider } }),
  auditLogs: () => request('/enterprise/audit-logs'),
};
