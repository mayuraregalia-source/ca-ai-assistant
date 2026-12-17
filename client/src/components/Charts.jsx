import React, { useState } from 'react';

const PALETTE = ['#5c111d', '#c58b3b', '#1e293b', '#15803d', '#9f1239', '#64748b'];

export function DonutChart({ data, centerLabel = 'Total', size = 190, onSelect }) {
  const [hover, setHover] = useState(null);
  const total = data.reduce((s, d) => s + d.value, 0);
  if (!total) return <p className="muted">No data to chart yet.</p>;

  const r = 68;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="chart-donut-wrap">
      <svg width={size} height={size} viewBox="0 0 180 180" className="chart-svg" role="img" aria-label={centerLabel}>
        <circle cx="90" cy="90" r={r} fill="none" stroke="#efe8e1" strokeWidth="22" />
        {data.map((d, i) => {
          const frac = d.value / total;
          const dash = frac * c;
          const gap = c - dash;
          const segOffset = -offset;
          offset += dash;
          const color = d.color || PALETTE[i % PALETTE.length];
          const active = hover === i;
          return (
            <circle
              key={d.label}
              cx="90"
              cy="90"
              r={r}
              fill="none"
              stroke={color}
              strokeWidth={active ? 26 : 22}
              strokeDasharray={`${dash} ${gap}`}
              strokeDashoffset={segOffset}
              transform="rotate(-90 90 90)"
              style={{ transition: 'all 0.35s ease', opacity: hover !== null && !active ? 0.5 : 1, cursor: 'pointer' }}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onClick={() => onSelect?.(d)}
            />
          );
        })}
        <text x="90" y="85" textAnchor="middle" className="donut-num">
          {hover !== null ? data[hover].value : total}
        </text>
        <text x="90" y="105" textAnchor="middle" className="donut-sub">
          {hover !== null ? data[hover].label : centerLabel}
        </text>
      </svg>

      <ul className="chart-legend">
        {data.map((d, i) => {
          const pct = Math.round((d.value / total) * 100);
          const color = d.color || PALETTE[i % PALETTE.length];
          return (
            <li
              key={d.label}
              className={hover === i ? 'active' : ''}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onClick={() => onSelect?.(d)}
            >
              <span className="dot" style={{ background: color }} />
              <span className="leg-name">{d.label}</span>
              <b>{d.value}</b>
              <em>{pct}%</em>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function AreaChart({ data }) {
  const [hover, setHover] = useState(null);
  if (!data?.length) return <p className="muted">No data yet.</p>;
  const w = 480;
  const h = 195;
  const padX = 28;
  const padY = 28;
  const max = Math.max(4, ...data.map((d) => d.value));

  const pts = data.map((d, i) => {
    const x = padX + (i * (w - padX * 2)) / Math.max(1, data.length - 1);
    const y = h - padY - (d.value / max) * (h - padY * 2);
    return { ...d, x, y };
  });

  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${h - padY} L ${pts[0].x.toFixed(1)} ${h - padY} Z`;
  const step = data.length > 16 ? 5 : data.length > 10 ? 2 : 1;

  return (
    <div className="chart-area-wrap">
      <svg viewBox={`0 0 ${w} ${h}`} className="chart-svg wide-svg" role="img" aria-label="Query volume">
        <defs>
          <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5c111d" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#5c111d" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((t) => {
          const y = h - padY - t * (h - padY * 2);
          return <line key={t} x1={padX} y1={y} x2={w - padX} y2={y} stroke="#eae4dd" strokeDasharray="3 3" />;
        })}
        <path d={areaPath} fill="url(#areaGrad)" style={{ transition: 'all 0.35s ease' }} />
        <path d={linePath} fill="none" stroke="#5c111d" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" style={{ transition: 'all 0.35s ease' }} />
        {hover !== null && pts[hover] && (
          <line x1={pts[hover].x} y1={padY - 8} x2={pts[hover].x} y2={h - padY} stroke="rgba(92,17,29,0.3)" strokeDasharray="2 2" />
        )}
        {pts.map((p, i) => {
          const active = hover === i;
          const showLbl = i % step === 0 || i === pts.length - 1;
          return (
            <g key={p.fullDate || p.label + i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} style={{ cursor: 'pointer' }}>
              <circle cx={p.x} cy={p.y} r={active ? 6.5 : 4} fill="#ffffff" stroke="#5c111d" strokeWidth="2.5" style={{ transition: 'all 0.2s ease' }} />
              {showLbl && <text x={p.x} y={h - 6} textAnchor="middle" className="axis-lbl">{p.label}</text>}
              {active && (
                <g transform={`translate(${Math.min(w - 92, Math.max(8, p.x - 42))}, ${Math.max(4, p.y - 36)})`}>
                  <rect width="84" height="24" rx="6" fill="#4a0e17" stroke="#5c111d" strokeWidth="1" />
                  <text x="42" y="16" textAnchor="middle" className="pt-val on">{p.label}: {p.value}</text>
                </g>
              )}
              {!active && p.value > 0 && data.length <= 10 && (
                <text x={p.x} y={p.y - 10} textAnchor="middle" className="pt-val">{p.value}</text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function GaugeRing({ percent = 0, label = 'AI Resolution', sub = '' }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, percent));
  const dash = (clamped / 100) * c;

  return (
    <div className="gauge-wrap">
      <svg width="136" height="136" viewBox="0 0 136 136" role="img" aria-label={label}>
        <defs>
          <linearGradient id="gaugeGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#5c111d" />
            <stop offset="100%" stopColor="#c58b3b" />
          </linearGradient>
        </defs>
        <circle cx="68" cy="68" r={r} fill="none" stroke="#efe8e1" strokeWidth="14" />
        <circle
          cx="68"
          cy="68"
          r={r}
          fill="none"
          stroke="url(#gaugeGrad)"
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
          transform="rotate(-90 68 68)"
          style={{ transition: 'stroke-dasharray 0.5s ease' }}
        />
        <text x="68" y="66" textAnchor="middle" className="donut-num">{clamped}%</text>
        <text x="68" y="84" textAnchor="middle" className="donut-sub">{label}</text>
      </svg>
      {sub && <p className="muted" style={{ textAlign: 'center' }}>{sub}</p>}
    </div>
  );
}

export function TeamBars({ perf }) {
  if (!perf?.length) return <p className="muted">Performance appears once tasks are assigned.</p>;
  const max = Math.max(1, ...perf.map((p) => p.open + p.completed));
  return (
    <div className="team-bars">
      {perf.map((p) => {
        const openW = (p.open / max) * 100;
        const doneW = (p.completed / max) * 100;
        return (
          <div key={p.id} className="tbar-row">
            <div className="tbar-head">
              <strong>{p.name}</strong>
              <span className="muted">
                {p.completed} done · {p.open} open{p.overdue ? ` · ${p.overdue} overdue` : ''}
                {p.avgHours != null ? ` · avg ${p.avgHours < 48 ? `${p.avgHours}h` : `${Math.round(p.avgHours / 24)}d`}` : ''}
              </span>
            </div>
            <div className="tbar-track">
              <div className="tbar-done" style={{ width: `${doneW}%`, background: '#15803d', transition: 'width 0.4s ease' }} title={`Completed: ${p.completed}`} />
              <div className="tbar-open" style={{ width: `${openW}%`, background: '#5c111d', transition: 'width 0.4s ease' }} title={`Open: ${p.open}`} />
            </div>
          </div>
        );
      })}
      <div className="tbar-legend">
        <span><i style={{ background: '#15803d' }} /> Completed</span>
        <span><i style={{ background: '#5c111d' }} /> Open / In Progress</span>
      </div>
    </div>
  );
}
