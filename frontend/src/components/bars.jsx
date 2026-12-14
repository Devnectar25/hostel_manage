// Light chart pieces that need no chart library. Time charts live in charts.jsx.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Download, Table2, TrendingUp } from 'lucide-react';
import { number } from '../lib/format.js';
import { saveBlob } from '../lib/native.js';
import { Card, Empty, IconButton, PlainTable, cx } from './ui.jsx';

/** Horizontal bars for comparing named amounts. One hue, because length carries the value. */
export function Bars({ rows, format = number, label = 'Value', max }) {
  const top = max ?? Math.max(...rows.map((r) => r.value ?? 0), 1);
  return (
    <ul className="space-y-3" aria-label={label}>
      {rows.map((r) => (
        <li key={r.name} title={`${r.name}: ${format(r.value)}${r.note ? ` (${r.note})` : ''}`} className="group grid grid-cols-[minmax(5.5rem,9rem)_1fr] items-center gap-3 text-sm">
          {r.to ? <Link to={r.to} className="truncate text-soft underline decoration-line-strong underline-offset-4 hover:text-brand-text">{r.name}</Link> : <span className="truncate text-soft">{r.name}</span>}
          <span className="flex min-w-0 items-center gap-3">
            <span className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-sunken"><span className="block h-full rounded-full bg-brand transition-[filter] group-hover:brightness-110" style={{ width: `${Math.min(Math.max(((r.value ?? 0) / top) * 100, 0), 100)}%` }} /></span>
            <span className="num min-w-12 text-right font-semibold whitespace-nowrap">{format(r.value)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Saves the numbers behind a chart. Amounts are written without the currency sign so a spreadsheet can add them. */
export function saveCsv(title, columns, rows) {
  const cell = (v) => { const s = String(v ?? '').replace(/^(-?)₹([\d,.]+)$/, (_, sign, n) => sign + n.replaceAll(',', '')); return `"${(/^[=+@\t\r]|^-(?!\d)/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`; };
  const text = [columns.map((c) => cell(c.label)), ...rows.map((r) => columns.map((c) => cell(c.show ? c.show(r) : r[c.key])))].map((l) => l.join(',')).join('\r\n');
  saveBlob(new Blob(['\ufeff', text], { type: 'text/csv' }), `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`);
}

/** A card that can switch between the chart and its numbers. */
export function ChartCard({ title, note, columns, rows, children, className, to, linkLabel = 'See records', icon: Icon, pill }) {
  const [table, setTable] = useState(false);
  return (
    <Card className={className} title={Icon ? <span className="flex items-center gap-2.5 text-[17px]"><Icon className="size-5 shrink-0 text-brand-text" aria-hidden />{title}</span> : title} action={rows.length > 0 && <span className="flex items-center gap-1">{to && <Link to={to} className={pill ? 'btn-brand text-on-brand mr-1 rounded-full px-4 py-1.5 text-sm font-semibold hover:brightness-105' : '-my-2 inline-flex items-center gap-1 px-2 py-2 text-sm font-semibold text-brand-text hover:underline'}>{linkLabel}{!pill && <ArrowRight className="size-4" aria-hidden />}</Link>}<IconButton small label={table ? `Show ${title} as a chart` : `Show ${title} as a table`} icon={table ? TrendingUp : Table2} onClick={() => setTable(!table)} /><IconButton small label={`Download ${title} as CSV`} icon={Download} onClick={() => saveCsv(title, columns, rows)} /></span>}>
      {note && <p className="-mt-1 mb-3 text-sm text-soft">{note}</p>}
      {!rows.length ? <Empty icon={TrendingUp} title="No data in this period" /> : table ? <div className="-mx-5"><PlainTable columns={columns} rows={rows} /></div> : children}
    </Card>
  );
}

const PARTS = [['occupied', 'Occupied', 'var(--brand)'], ['reserved', 'Reserved', 'var(--c4)'], ['vacant', 'Vacant', 'var(--c3)'], ['unavailable', 'Not in use', 'var(--line-strong)']];
/** Bed states as a ring with the share that is full in the middle. */
export function BedRing({ data }) {
  const size = 2 * Math.PI * 42; let start = 0; const shown = PARTS.filter(([k]) => data[k] > 0);
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
      <svg viewBox="0 0 100 100" className="size-36 shrink-0" role="img" aria-label={shown.map(([k, l]) => `${l} ${data[k]}`).join(', ')}>
        {shown.map(([k, , c]) => { const len = (data[k] / data.total) * size; const gap = shown.length > 1 ? 2 : 0; const at = start; start += len; return <circle key={k} cx="50" cy="50" r="42" fill="none" stroke={c} strokeWidth="11" strokeDasharray={`${Math.max(len - gap, 1)} ${size}`} strokeDashoffset={-at} transform="rotate(-90 50 50)" />; })}
        <text x="50" y="51" textAnchor="middle" fontSize="19" fontWeight="600" fill="var(--ink)">{data.total ? Math.round(((data.occupied ?? 0) / data.total) * 100) : 0}%</text><text x="50" y="64" textAnchor="middle" fontSize="9" fill="var(--soft)">full</text>
      </svg>
      <ul className="min-w-32 flex-1 space-y-2 text-[15px]">{PARTS.map(([k, l, c]) => <li key={k} className="flex items-center gap-2.5"><span className="size-3 rounded-[4px]" style={{ background: c }} /><span className="flex-1 text-soft">{l}</span><span className="num font-semibold">{number(data[k] ?? 0)}</span></li>)}</ul>
    </div>
  );
}
/** One whole split into bed states. */
export const BedBar = ({ data, legend }) => {
  const shown = PARTS.filter(([k]) => data[k] > 0);
  return (
    <div>
      <div role="img" aria-label={shown.map(([k, l]) => `${l} ${data[k]}`).join(', ')} className="flex h-2 gap-0.5 overflow-hidden rounded-full">{shown.map(([k, l, c]) => <span key={k} title={`${l}: ${data[k]}`} style={{ width: `${(data[k] / data.total) * 100}%`, background: c }} />)}</div>
      {legend && <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">{PARTS.map(([k, l, c]) => <li key={k} className="flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: c }} />{l} <span className="num font-medium text-ink">{number(data[k] ?? 0)}</span></li>)}</ul>}
    </div>
  );
};

const TINT = {
  brand: ['from-brand-wash', 'bg-brand-soft text-brand-text', 'text-brand'],
  good: ['from-good-wash', 'bg-good/15 text-good', 'text-good'],
  info: ['from-info-wash', 'bg-info/15 text-info', 'text-info'],
  bad: ['from-bad-wash', 'bg-bad/15 text-bad', 'text-bad'],
  warn: ['from-warn-wash', 'bg-warn/15 text-warn', 'text-warn'],
};
/** A figure on a tinted card, with a soft wave and a faint picture in the corner. */
export function TintStat({ icon: Icon, tone, label, value, note, trend, art: Art = Icon }) {
  const [wash, tile, ink] = TINT[tone];
  return (
    <div className={cx('relative min-w-0 overflow-hidden rounded-2xl border border-line bg-linear-to-br to-surface to-75% p-4 shadow-low', wash)}>
      <svg aria-hidden viewBox="0 0 200 80" preserveAspectRatio="none" className={cx('absolute right-0 bottom-0 h-14 w-1/2 opacity-[0.13]', ink)}><path d="M0 80 C40 66 64 34 112 38 S172 12 200 8 V80Z" fill="currentColor" /></svg>
      <Art aria-hidden strokeWidth={1.4} className={cx('absolute right-4 bottom-2.5 size-10 opacity-30 max-sm:top-4 max-sm:bottom-auto max-sm:size-8 xl:max-[1439px]:hidden', ink)} />
      <div className="relative flex items-start gap-3.5 max-sm:flex-col max-sm:gap-2">
        <span aria-hidden className={cx('grid size-12 shrink-0 place-items-center rounded-full max-sm:size-10', tile)}><Icon className="size-6 max-sm:size-5" /></span>
        <div className="w-full min-w-0 flex-1 min-[1440px]:pr-10 sm:max-xl:pr-10">
          <p className="truncate text-[15px] font-medium text-soft">{label}</p>
          <p className="flex flex-wrap items-baseline justify-between gap-x-2"><span className="num text-[1.9rem] leading-tight font-bold tracking-tight max-sm:text-[1.6rem]">{value}</span>{trend}</p>
          {note && <p className={cx('mt-0.5 text-sm', tone === 'good' ? 'font-medium text-good' : 'text-soft')}>{note}</p>}
        </div>
      </div>
    </div>
  );
}
