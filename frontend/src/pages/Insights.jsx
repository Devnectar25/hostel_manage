import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Download, X } from 'lucide-react';
import { Bars, ChartCard } from '../components/bars.jsx';
import { TimeChart } from '../components/charts.jsx';
import { ExportMenu } from '../components/ExportMenu.jsx';
import { SearchBox, useFilters } from '../components/ResourceList.jsx';
import { Button, Card, Dialog, Load, Note, PageHeader, Pager, PlainTable, Segmented, Stat, Stats, Status, PAGE_SIZE } from '../components/ui.jsx';
import { download, facility, qs, useApi } from '../lib/api.js';
import { addDays, date, dateTime, humanize, money, moneyShort, monthName, monthShort, monthStart, number, plural, shortDate, today } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';

const PRESETS = [['month', 'This month', () => [monthStart(), today()]], ['30', 'Last 30 days', () => [addDays(today(), -29), today()]], ['90', 'Last 90 days', () => [addDays(today(), -89), today()]], ['365', 'Last year', () => [addDays(today(), -364), today()]], ['last', 'Last month', () => { const end = addDays(monthStart(), -1); return [monthStart(end), end]; }]];
/** One date filter used above charts and reports. */
export function Range({ value, onChange }) {
  const [from, to] = value; const on = PRESETS.find(([, , g]) => { const [a, b] = g(); return a === from && b === to; })?.[0];
  return <div className="flex flex-wrap items-center gap-2"><Segmented label="Period" value={on} onChange={(k) => onChange(PRESETS.find((p) => p[0] === k)[2]())} options={PRESETS.map(([v, label]) => ({ value: v, label }))} /><input type="date" aria-label="From date" className="input w-40" value={from} max={to} onChange={(e) => e.target.value && onChange([e.target.value, to])} /><span className="text-soft">to</span><input type="date" aria-label="To date" className="input w-40" value={to} min={from} onChange={(e) => e.target.value && onChange([from, e.target.value])} /></div>;
}

const named = (rows, key, to) => rows.map((r) => ({ to: to?.(r), name: humanize(r.name), value: r[key], note: r.n && key !== 'n' ? plural(r.n, 'answer') : undefined }));
const two = (label, value, show) => [{ key: 'name', label }, { key: 'value', label: value, right: true, show: (r) => (show ? show(r.value) : number(r.value)) }];
const month = { key: 'month', label: 'Month', show: (r) => monthName(r.month, 'long') }; const day = { key: 'date', label: 'Date', show: (r) => date(r.date) };

export function Analytics() {
  const [range, setRange] = useState([monthStart(), today()]); const query = useApi(`/analytics${qs({ from: range[0], to: range[1] })}`); const { has } = useSession(); const period = `from=${range[0]}&to=${range[1]}`; const open = (resource, filter = '') => (has(resource) ? `/r/${resource}?${filter}${filter && '&'}${period}` : undefined);
  return (
    <>
      <PageHeader title="Analytics" about="Choose one facility at the top to look closer." /><div className="mb-5"><Range value={range} onChange={setRange} /></div>
      <Load query={query}>{(a) => {
        const o = a.operations; const ageing = a.ageing && Object.entries(a.ageing).map(([name, value]) => ({ name: `${name} days`, value })); const heads = a.byHead && [...a.byHead.slice(0, 7), ...(a.byHead.length > 7 ? [{ name: 'Other', amount: a.byHead.slice(7).reduce((s, x) => s + x.amount, 0) }] : [])].map((r) => ({ name: r.name, value: r.amount }));
        return (
          <div className="space-y-5">
            <Stats>{a.finance && <><Stat label="Billed" value={moneyShort(a.finance.billed)} /><Stat label="Collected" value={moneyShort(a.finance.collected)} note={`${a.finance.efficiency}% of this period’s bills settled`} /><Stat label="Outstanding now" value={moneyShort(a.finance.due)} /></>}<Stat label="Average stay" value={a.stay ? plural(a.stay, 'day') : '–'} /><Stat label="Complaint rating" value={o.rating ? `${o.rating} of 5` : '–'} note={o.hours != null ? `Solved in ${o.hours} hours on average` : undefined} /><Stat label="Late complaints" value={`${o.breach_rate}%`} note={`${o.breached} of ${o.total}`} tone={o.breach_rate > 20 ? 'bad' : undefined} /></Stats>
            <div className="grid gap-5 lg:grid-cols-2">
              {a.monthly && <ChartCard title="Billed and collected" to={open('invoices')} rows={a.monthly} columns={[month, { key: 'billed', label: 'Billed', right: true, show: (r) => money(r.billed) }, { key: 'collected', label: 'Collected', right: true, show: (r) => money(r.collected) }]}><TimeChart kind="bar" rows={a.monthly} x="month" title={(m) => monthName(m, 'long')} axisLabel={monthShort} format={money} tick={moneyShort} series={[{ key: 'billed', label: 'Billed', color: 'var(--c1)' }, { key: 'collected', label: 'Collected', color: 'var(--c3)' }]} /></ChartCard>}
              {ageing && <ChartCard title="Unpaid dues by age" to="/r/invoices?f_status=unpaid,partial&sort=due_date" note="Days since the due date" rows={ageing} columns={two('Age', 'Due', money)}><Bars rows={ageing} format={money} /></ChartCard>}
              {heads && <ChartCard title="Income by charge" to={open('invoices')} note="Before tax, without deposits" rows={heads} columns={two('Charge', 'Amount', money)}><Bars rows={heads} format={money} /></ChartCard>}
              <ChartCard title="Check-ins and check-outs" to={has('allotments') ? '/r/allotments' : undefined} rows={a.churn} columns={[month, { key: 'checkins', label: 'Check-ins', right: true }, { key: 'checkouts', label: 'Check-outs', right: true }]}><TimeChart kind="bar" rows={a.churn} x="month" title={(m) => monthName(m, 'long')} axisLabel={monthShort} series={[{ key: 'checkins', label: 'Check-ins', color: 'var(--c1)' }, { key: 'checkouts', label: 'Check-outs', color: 'var(--c2)' }]} /></ChartCard>
              <ChartCard title="Roll call attendance" to={open('attendance')} note="Share of residents present, leaving out those on leave" rows={a.daily.some((d) => d.attendance != null) ? a.daily : []} columns={[day, { key: 'attendance', label: 'Present', right: true, show: (r) => (r.attendance == null ? '–' : `${r.attendance}%`) }]}><TimeChart rows={a.daily} x="date" title={date} axisLabel={(d) => shortDate(d).replace(/^\w+,? /, '')} domain={[0, 100]} format={(v) => `${v}%`} series={[{ key: 'attendance', label: 'Present', color: 'var(--c1)' }]} /></ChartCard>
              <ChartCard title="Visitors and leave" to={open('visitors')} rows={a.daily} columns={[day, { key: 'visitors', label: 'Visitors', right: true }, { key: 'leaves', label: 'Leave starting', right: true }]}><TimeChart rows={a.daily} x="date" title={date} axisLabel={(d) => shortDate(d).replace(/^\w+,? /, '')} series={[{ key: 'visitors', label: 'Visitors', color: 'var(--c1)' }, { key: 'leaves', label: 'Leave starting', color: 'var(--c2)' }]} /></ChartCard>
              <ChartCard title="Complaints by type" to={open('complaints')} rows={named(a.complaints, 'n')} columns={two('Type', 'Complaints')}><Bars rows={named(a.complaints, 'n', (r) => open('complaints', `f_category=${r.name}`))} /></ChartCard>
              <ChartCard title="Why residents left" to={has('allotments') ? '/r/allotments?f_status=ended' : undefined} rows={named(a.exits, 'n')} columns={two('Reason', 'Residents')}><Bars rows={named(a.exits, 'n')} /></ChartCard>
              <ChartCard title="Monthly feedback scores" to={open('surveys')} note="Average out of 5" rows={named(a.survey, 'rating')} columns={two('Question', 'Average')}><Bars rows={named(a.survey, 'rating')} max={5} /></ChartCard>
              <ChartCard title="Meal ratings" to={open('meal_ratings')} note="Average out of 5" rows={named(a.meals, 'rating')} columns={two('Meal', 'Average')}><Bars rows={named(a.meals, 'rating', (r) => open('meal_ratings', `f_meal=${r.name}`))} max={5} /></ChartCard>
              <ChartCard title="Dish ratings" to={open('meal_ratings')} note="Average out of 5, best first" rows={named(a.dishes, 'rating')} columns={two('Dish', 'Average')}><Bars rows={named(a.dishes, 'rating')} max={5} /></ChartCard>
              <ChartCard title="Suggestions by result" to={open('suggestions')} rows={named(a.suggestions, 'n')} columns={two('Result', 'Suggestions')}><Bars rows={named(a.suggestions, 'n', (r) => open('suggestions', `f_status=${r.name}`))} /></ChartCard>
            </div>
            {a.facilities.length > 1 && <Card title="Compare facilities" flush><PlainTable rows={a.facilities} columns={[{ key: 'name', label: 'Facility' }, { key: 'occupancy', label: 'Occupancy', right: true, show: (r) => `${r.occupancy}%` }, ...(a.money ? [{ key: 'billed', label: 'Billed before tax', right: true, show: (r) => money(r.billed) }, { key: 'collected', label: 'Collected', right: true, show: (r) => money(r.collected) }, { key: 'due', label: 'Outstanding', right: true, show: (r) => money(r.due) }] : []), { key: 'complaints', label: 'Complaints', right: true }, { key: 'satisfaction', label: 'Complaint rating', right: true, show: (r) => r.satisfaction ?? '–' }]} /></Card>}
          </div>
        );
      }}</Load>
    </>
  );
}

/** Period chooser for the accounting file. */
function TallyDialog({ onClose }) {
  const [range, setRange] = useState([monthStart(), today()]);
  return <Dialog title="Tally export" wide sub="Sales, receipts, deposits, credit notes and refunds as vouchers" onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" icon={Download} onClick={() => { download(`/reports/tally${qs({ from: range[0], to: range[1] })}`); onClose(); }}>Download</Button></>}><Range value={range} onChange={setRange} /></Dialog>;
}

export function Reports() {
  const query = useApi('/reports'); const { can } = useSession(); const [q, setQ] = useState(''); const [tally, setTally] = useState(false);
  return (
    <>
      <PageHeader title="Reports" about="Open a report to filter it, then download it as Excel, PDF or CSV."><SearchBox value={q} onChange={setQ} placeholder="Find a report" />{can('billing', 'export') && <Button icon={Download} onClick={() => setTally(true)}>Tally export</Button>}</PageHeader>
      <Load query={query}>{(list) => <Card flush><ul className="divide-y divide-line">{list.filter((r) => `${r.title} ${r.about}`.toLowerCase().includes(q.toLowerCase())).map((r) => <li key={r.key}><Link to={`/reports/${r.key}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-sunken/60"><span className="min-w-0 flex-1 lg:grid lg:grid-cols-[20rem_1fr]"><span className="block font-medium">{r.title}</span><span className="text-soft">{r.about}</span></span><ChevronRight className="size-4 text-faint" aria-hidden /></Link></li>)}</ul></Card>}</Load>
      {tally && <TallyDialog onClose={() => setTally(false)} />}
    </>
  );
}

const show = { bool: (v) => (v ? 'Yes' : 'No'), money: (v) => money(v), date, datetime: dateTime, number, status: (v) => <Status value={v} />, percent: (v) => (v == null ? '' : `${v}%`) };
export function ReportPage() {
  const { key } = useParams(); const list = useApi('/reports'); const def = list.data?.find((r) => r.key === key); const { can, has } = useSession();
  const optional = def?.dates === 'optional'; const [picked, setRange] = useState(null); const range = picked ?? (optional || !def?.dates ? null : [monthStart(), today()]); const [status, setStatus] = useState(''); const [block, setBlock] = useState(''); const blocks = useApi(has('blocks') && facility.get() && '/options/blocks');
  const args = { ...(range ? { from: range[0], to: range[1] } : {}), status, block }; const query = useApi(def && `/reports/${key}${qs(args)}`);
  return (
    <>
      <Button as={Link} to="/reports" kind="ghost" small icon={ArrowLeft} className="mb-2 -ml-3">All reports</Button>
      <PageHeader title={def?.title ?? 'Report'} about={def?.about}>{can('reports', 'export') && <ExportMenu path={(format) => `/reports/${key}/export${qs({ ...args, format })}`} />}</PageHeader>
      <div className="mb-4 flex flex-wrap items-center gap-2">{range && <Range value={range} onChange={setRange} />}{optional && (range ? <Button small kind="ghost" icon={X} onClick={() => setRange(null)}>All dates</Button> : <Button onClick={() => setRange([monthStart(), today()])}>Filter by {def.period.toLowerCase()}</Button>)}{def?.statuses.length > 0 && <select aria-label="Status" className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Status: all</option>{def.statuses.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</select>}{blocks.data?.length > 1 && <select aria-label="Block" className="input w-auto" value={block} onChange={(e) => setBlock(e.target.value)}><option value="">Block: all</option>{blocks.data.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}</select>}</div>
      <Load query={query}>{(r) => <Card flush><PlainTable paged empty="No records in this period" rows={r.rows.map((x, i) => ({ ...x, id: i }))} columns={r.columns.map((c) => ({ ...c, right: ['money', 'number', 'percent'].includes(c.type), show: (row) => (show[c.type] ? show[c.type](row[c.key]) : row[c.key]) }))} />{r.total > r.rows.length && <Note tone="plain" className="m-4">Showing the first {r.rows.length} of {number(r.total)} rows. Export to get them all.</Note>}</Card>}</Load>
    </>
  );
}

const readable = (v) => { if (v == null) return '–'; if (typeof v === 'object') return JSON.stringify(v); return String(v); };
function AuditDetail({ row, onClose }) {
  const before = JSON.parse(row.before ?? 'null') ?? {}; const after = JSON.parse(row.after ?? 'null') ?? {}; const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => readable(before[k]) !== readable(after[k]) && k !== 'updated_at');
  return <Dialog side title={humanize(row.action)} sub={`${row.user_name}, ${dateTime(row.at)}${row.ip ? `, from ${row.ip}` : ''}`} onClose={onClose}>{keys.length ? <div className="rounded-xl border border-line"><PlainTable rows={keys.map((id) => ({ id }))} columns={[{ key: 'id', label: 'Field', show: (r) => humanize(r.id) }, { key: 'b', label: 'Before', show: (r) => <span className="break-all text-soft">{readable(before[r.id])}</span> }, { key: 'a', label: 'After', show: (r) => <span className="break-all">{readable(after[r.id])}</span> }]} /></div> : <p className="text-soft">No field values were changed.</p>}</Dialog>;
}
export function Audit() {
  const [f, set] = useFilters(); const { from = addDays(today(), -30), to = today(), q = '', page = 1 } = f; const query = useApi(`/audit${qs({ from, to, q, page, size: PAGE_SIZE })}`); const [row, setRow] = useState(null); const { can } = useSession();
  return (
    <>
      <PageHeader title="Audit log" about="Who changed what, and when. Entries cannot be edited or deleted.">{can('audit', 'export') && <ExportMenu path={(format) => `/audit/export${qs({ from, to, q, format })}`} />}</PageHeader>
      <div className="mb-4 flex flex-wrap gap-2"><SearchBox value={q} onChange={(v) => set({ q: v })} placeholder="Search person or action" /><Range value={[from, to]} onChange={([a, b]) => set({ from: a, to: b })} /></div>
      <Load query={query}>{(d) => <Card flush><PlainTable empty="No changes in this period" rows={d.rows} columns={[{ key: 'at', label: 'Time', show: (r) => <span className="whitespace-nowrap">{dateTime(r.at)}</span> }, { key: 'user_name', label: 'Person' }, { key: 'action', label: 'Action', show: (r) => humanize(r.action) }, { key: 'entity', label: 'Record', show: (r) => `${humanize(r.entity)}${r.entity_id ? ` #${r.entity_id}` : ''}` }, { key: 'go', label: '', right: true, show: (r) => <Button small onClick={() => setRow(r)}>Details</Button> }]} /><Pager page={Number(page)} size={d.size} total={d.total} onPage={(p) => set({ page: p })} /></Card>}</Load>
      {row && <AuditDetail row={row} onClose={() => setRow(null)} />}
    </>
  );
}
