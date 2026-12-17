const API_BASE = 'https://ca-ai-assistant-production.up.railway.app/api';

let authToken = null;
export const setToken = (t) => { authToken = t; };
export const getToken = () => authToken;

async function req(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

export const api = {
  login: (email, password) => req('/auth/login', { method: 'POST', body: { email, password } }),
  register: (body) => req('/auth/register', { method: 'POST', body }),
  chat: (message, language = 'en') => req('/chat', { method: 'POST', body: { message, channel: 'web', language } }),
  deadlines: () => req('/deadlines?days=90'),
  myQueries: () => req('/queries/mine'),
  myRequests: () => req('/requests/mine'),
  myBilling: () => req('/billing/mine'),
  stats: (days = 7) => req(`/admin/stats?days=${days}`),
  workflowStats: () => req('/admin/workflow-stats'),
  agents: () => req('/enterprise/agents'),
  queries: (status = 'unresolved') => req(`/queries?status=${status}`),
  reply: (id, caReply) => req(`/queries/${id}`, { method: 'PATCH', body: { caReply } }),
  tasks: () => req('/tasks'),
  approveTask: (id) => req(`/tasks/${id}/approve`, { method: 'POST' }),
};
