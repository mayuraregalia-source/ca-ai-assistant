import React, { useEffect, useState } from 'react';
import { api, getToken, setToken } from './api.js';
import Login from './pages/Login.jsx';
import Client from './pages/Client.jsx';
import Admin from './pages/Admin.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken());

  useEffect(() => {
    if (!getToken()) return;
    api.me().then((r) => setUser(r.user)).catch(() => setToken(null)).finally(() => setLoading(false));
  }, []);

  const signIn = (token, u) => { setToken(token); setUser(u); };
  const signOut = () => { setToken(null); setUser(null); };

  if (loading) return <div className="boot">Loading…</div>;
  if (!user) return <Login onSignIn={signIn} />;
  return user.role !== 'client' ? <Admin user={user} onSignOut={signOut} /> : <Client user={user} onSignOut={signOut} />;
}
