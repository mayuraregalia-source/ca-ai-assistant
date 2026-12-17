import React from 'react';

export default function Shell({ user, tabs, tab, setTab, onSignOut, children, badge }) {
  const activeLabel = tabs.find(([id]) => id === tab)?.[1] || 'Dashboard';
  const initials = (user.name || 'U')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="shell">
      <aside className="side">
        <div className="side-brand">
          <div className="brand-crest">RSR</div>
          <div>
            <p className="brand">{user.role === 'client' ? 'RSR CA Assistant' : 'RSR CA Admin'}</p>
            <p className="firm">{user.role === 'client' ? (user.company || 'Client Portal') : (user.company || 'CA Practice')}</p>
          </div>
        </div>
        <nav>
          {tabs.map(([id, label]) => (
            <button key={id} className={tab === id ? 'nav on' : 'nav'} onClick={() => setTab(id)}>
              <span>{label}</span>
              {badge?.[id] ? <span className="pill">{badge[id]}</span> : null}
            </button>
          ))}
        </nav>
        <div className="who">
          <strong>{user.name}</strong>
          <span>{user.email}</span>
          <button className="link" onClick={onSignOut}>Sign out</button>
        </div>
      </aside>
      <div className="content-col">
        <header className="topbar">
          <div className="topbar-left">
            <span className="topbar-title">{activeLabel}</span>
            <span className="topbar-sub">RSR Technologies · Enterprise CA Platform</span>
          </div>
          <div className="topbar-right">
            {badge?.queries ? <span className="top-alert">{badge.queries} Escalations</span> : null}
            <div className="user-chip">
              <span className="avatar">{initials}</span>
              <div>
                <strong>{user.name}</strong>
                <span>{user.role}</span>
              </div>
            </div>
          </div>
        </header>
        <main className="main">{children}</main>
      </div>
    </div>
  );
}
