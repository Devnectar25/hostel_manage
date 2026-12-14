// Charts follow one spec: thin marks, hairline grid, tooltips, a legend for two or more series and a table view.
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { number } from '../lib/format.js';

const Tip = ({ active, payload, label, series, format, title }) => (active && payload?.length ? (
  <div className="rounded-lg border border-line bg-raised px-3 py-2 text-sm shadow-pop">
    <p className="mb-1 font-medium">{title ? title(label) : label}</p>
    {series.map((s) => { const p = payload.find((x) => x.dataKey === s.key); return p?.value != null && <p key={s.key} className="flex items-center gap-2 text-soft"><span className="size-2.5 rounded-sm" style={{ background: s.color }} />{s.label}<span className="num ml-auto pl-4 font-medium text-ink">{format(p.value)}</span></p>; })}
  </div>
) : null);
const Legend = ({ series }) => (series.length > 1 ? <ul className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">{series.map((s) => <li key={s.key} className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: s.color }} />{s.label}</li>)}</ul> : null);

/** Change over time. `kind` is "line" or "bar"; series share one axis and one unit. */
export function TimeChart({ rows, x, series, format = number, tick = format, title, axisLabel = title, kind = 'line', height = 240, domain }) {
  const Chart = kind === 'bar' ? BarChart : LineChart;
  return (
    <div>
      <Legend series={series} />
      <ResponsiveContainer width="100%" height={height}>
        <Chart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} barGap={2} accessibilityLayer>
          <CartesianGrid stroke="var(--grid)" vertical={false} />
          <XAxis dataKey={x} tickFormatter={axisLabel} tick={{ fill: 'var(--soft)', fontSize: 12 }} axisLine={{ stroke: 'var(--line-strong)' }} tickLine={false} minTickGap={24} />
          <YAxis tickFormatter={tick} tick={{ fill: 'var(--soft)', fontSize: 12 }} axisLine={false} tickLine={false} width={52} allowDecimals={false} domain={domain} />
          <Tooltip content={<Tip series={series} format={format} title={title} />} cursor={kind === 'bar' ? { fill: 'var(--sunken)' } : { stroke: 'var(--line-strong)' }} isAnimationActive={false} />
          {series.map((s) => (kind === 'bar'
            ? <Bar key={s.key} dataKey={s.key} fill={s.color} maxBarSize={22} radius={[6, 6, 0, 0]} isAnimationActive={false} />
            : <Line key={s.key} type="monotone" dataKey={s.key} stroke={s.color} strokeWidth={2.5} dot={rows.length < 2} activeDot={{ r: 5, stroke: 'var(--surface)', strokeWidth: 2 }} connectNulls isAnimationActive={false} />))}
        </Chart>
      </ResponsiveContainer>
    </div>
  );
}

/** The last point's value, pinned above it in a small card. */
const Callout = ({ viewBox, head, value }) => {
  if (!viewBox) return null; const w = Math.max(92, String(head).length * 7.2 + 26); const h = 46; const x = Math.max(viewBox.x - w + 18, 4); const y = viewBox.y - h - 14 < 2 ? viewBox.y + 14 : viewBox.y - h - 14;
  return (
    <g pointerEvents="none">
      <rect x={x} y={y} width={w} height={h} rx="9" fill="var(--raised)" stroke="var(--line)" style={{ filter: 'drop-shadow(0 4px 10px rgb(15 40 70 / 0.12))' }} />
      <text x={x + 12} y={y + 18} fontSize="12" fill="var(--soft)">{head}</text>
      <circle cx={x + 16} cy={y + 33} r="4" fill="var(--brand)" /><text x={x + 26} y={y + 37.5} fontSize="13" fontWeight="700" fill="var(--ink)">{value}</text>
    </g>
  );
};
/** One share over time as a filled line, with the latest value called out. */
export function AreaTrend({ rows, x, y, label, title, axisLabel = title, format = (v) => `${v}%`, height = 250 }) {
  const last = rows.findLast((r) => r[y] != null); const id = `area-${x}-${y}`;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={rows} margin={{ top: 14, right: 16, bottom: 0, left: 0 }} accessibilityLayer>
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--brand)" stopOpacity="0.28" /><stop offset="100%" stopColor="var(--brand)" stopOpacity="0.02" /></linearGradient></defs>
        <CartesianGrid stroke="var(--grid)" />
        <XAxis dataKey={x} tickFormatter={axisLabel} tick={{ fill: 'var(--soft)', fontSize: 12 }} axisLine={{ stroke: 'var(--line-strong)' }} tickLine={false} minTickGap={16} padding={{ left: 10, right: 6 }} />
        <YAxis tickFormatter={format} tick={{ fill: 'var(--soft)', fontSize: 12 }} axisLine={false} tickLine={false} width={46} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} />
        <Tooltip content={<Tip series={[{ key: y, label, color: 'var(--brand)' }]} format={format} title={title} />} cursor={{ stroke: 'var(--line-strong)' }} isAnimationActive={false} />
        <Area dataKey={y} type="monotone" connectNulls stroke="var(--brand)" strokeWidth={2.5} fill={`url(#${id})`} dot={{ r: 4, fill: 'var(--brand)', stroke: 'var(--surface)', strokeWidth: 2 }} activeDot={{ r: 6, stroke: 'var(--surface)', strokeWidth: 2 }} isAnimationActive={false} />
        {last && <ReferenceDot x={last[x]} y={last[y]} r={6} fill="var(--brand)" stroke="var(--surface)" strokeWidth={2} label={<Callout head={title ? title(last[x]) : last[x]} value={format(last[y])} />} />}
      </AreaChart>
    </ResponsiveContainer>
  );
}
