import React from 'react';

const fmt = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export function DeadlineList({ items, compact }) {
  return (
    <ul className={compact ? 'dl compact' : 'dl'}>
      {items.map((d) => (
        <li key={d.form + d.dueDate} className={d.daysLeft <= 3 ? 'soon' : ''}>
          <div className="when"><strong>{fmt(d.dueDate)}</strong><span>{d.daysLeft === 0 ? 'Due today' : d.daysLeft === 1 ? 'Tomorrow' : `${d.daysLeft} days left`}</span></div>
          <div className="what"><strong>{d.title}</strong><span>{d.category}{d.note ? ` · ${d.note}` : ''}</span></div>
        </li>
      ))}
    </ul>
  );
}
