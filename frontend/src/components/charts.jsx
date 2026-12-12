// Charts follow one spec: thin marks, hairline grid, tooltips, a legend for two or more series and a table view.
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { number } from '../lib/format.js';

const Tip = ({ active, payload, label, series, format, title }) => (active && payload?.length ? (
  <div className="rounded-lg border border-line bg-raised px-3 py-2 text-sm shadow-pop">
    <p className="mb-1 font-medium">{title ? title(label) : label}</p>
    {series.map((s) => { const p = payload.find((x) => x.dataKey === s.key); return p?.value != null && <p key={s.key} className="flex items-center gap-2 text-soft"><span className="size-2.5 rounded-sm" style={{ background: s.color }} />{s.label}<span className="num ml-auto pl-4 font-medium text-ink">{format(p.value)}</span></p>; })}
  </div>
) : null);
const Legend = ({ series }) => (series.length > 1 ? <ul className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">{series.map((s) => <li key={s.key} className="flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: s.color }} />{s.label}</li>)}</ul> : null);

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
            ? <Bar key={s.key} dataKey={s.key} fill={s.color} maxBarSize={22} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            : <Line key={s.key} dataKey={s.key} stroke={s.color} strokeWidth={2} dot={rows.length < 2} activeDot={{ r: 5, stroke: 'var(--surface)', strokeWidth: 2 }} connectNulls isAnimationActive={false} />))}
        </Chart>
      </ResponsiveContainer>
    </div>
  );
}
