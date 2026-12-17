import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Notifications({ title = 'Alerts' }) {
  const [data, setData] = useState(null);
  useEffect(() => { api.notifications().then(setData).catch(() => setData({ items: [], unread: 0 })); }, []);
  if (!data) return null;
  const markRead = async () => { await api.readAll(); setData({ ...data, unread: 0, items: data.items.map((n) => ({ ...n, read: true })) }); };
  return (
    <div className="panel">
      <div className="row"><h2>{title}{data.unread > 0 && <span className="pill dark">{data.unread}</span>}</h2>
        {data.unread > 0 && <button className="link" onClick={markRead}>Mark all read</button>}</div>
      {data.items.length === 0 ? <p className="muted">No alerts. Reminders and updates will show up here.</p> : (
        <ul className="alerts">{data.items.slice(0, 8).map((n) => (
          <li key={n._id} className={n.read ? '' : 'unread'}><strong>{n.title}</strong><span>{n.body}</span><em>{new Date(n.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</em></li>))}
        </ul>)}
    </div>
  );
}
