import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Activity, ArrowLeft, ArrowLeftRight, Building2, CalendarDays, ChartColumn, ChefHat, Clock, Hourglass, Lightbulb, PieChart, Star, Utensils, BedDouble, Boxes, ChevronRight, ClipboardCheck, ClipboardList, Download, FileBarChart, Hotel, Luggage, MessageCircleHeart, Package, ReceiptIndianRupee, ReceiptText, Scale, Siren, UsersRound, Wallet, WashingMachine, Zap, BookOpen, PiggyBank, CalendarX, Users, FileDown, FileUp, LogIn, LogOut, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Bars, ChartCard, TintStat } from '../components/bars.jsx';
import { AreaTrend, TimeChart } from '../components/charts.jsx';
import { ExportMenu } from '../components/ExportMenu.jsx';
import { SearchBox, useFilters } from '../components/ResourceList.jsx';
import { Button, Card, Dialog, Empty, IconTile, Load, Note, PageHeader, Pager, PlainTable, Stat, Stats, Status, PAGE_SIZE, cx } from '../components/ui.jsx';
import { download, facility, qs, useApi } from '../lib/api.js';
import { addDays, date, dateTime, humanize, isoDay, time, money, moneyShort, monthName, monthShort, monthStart, number, plural, shortDate, today } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';

const PRESETS = [['month', 'This month', () => [monthStart(), today()]], ['30', 'Last 30 days', () => [addDays(today(), -29), today()]], ['90', 'Last 90 days', () => [addDays(today(), -89), today()]], ['365', 'Last year', () => [addDays(today(), -364), today()]], ['last', 'Last month', () => { const end = addDays(monthStart(), -1); return [monthStart(end), end]; }]];
/** One date filter used above charts and reports. */
export function Range({ value, onChange }) {
  const [from, to] = value; const on = PRESETS.find(([, , g]) => { const [a, b] = g(); return a === from && b === to; })?.[0];
  return (
    <div className="flex flex-wrap items-center gap-3 max-sm:w-full">
      {/* Phones: separate pills that wrap neatly; wider screens: one rounded strip. */}
      <div role="group" aria-label="Period" className="flex flex-wrap gap-2 sm:gap-0.5 sm:rounded-full sm:bg-sunken sm:p-1">
        {PRESETS.map(([k, label, g]) => <button key={k} type="button" aria-pressed={on === k} onClick={() => onChange(g())} className={cx('nav-item h-9 rounded-full px-3.5 text-sm font-medium whitespace-nowrap sm:h-8', on === k ? 'btn-brand font-semibold text-on-brand' : 'bg-surface text-soft ring-1 ring-line hover:text-ink sm:bg-transparent sm:ring-0')}>{label}</button>)}
      </div>
      <div className="grid items-center gap-2 max-sm:w-full max-sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:flex">
        <input type="date" aria-label="From date" className="input min-w-0 sm:w-40" value={from} max={to} onChange={(e) => e.target.value && onChange([e.target.value, to])} />
        <span className="text-sm text-soft">to</span>
        <input type="date" aria-label="To date" className="input min-w-0 sm:w-40" value={to} min={from} onChange={(e) => e.target.value && onChange([from, e.target.value])} />
      </div>
    </div>
  );
}

const named = (rows, key, to) => rows.map((r) => ({ to: to?.(r), name: humanize(r.name), value: r[key], note: r.n && key !== 'n' ? plural(r.n, 'answer') : undefined }));
const two = (label, value, show) => [{ key: 'name', label }, { key: 'value', label: value, right: true, show: (r) => (show ? show(r.value) : number(r.value)) }];
const month = { key: 'month', label: 'Month', show: (r) => monthName(r.month, 'long') }; const day = { key: 'date', label: 'Date', show: (r) => date(r.date) };

const LIGHT = 'color-mix(in oklab, var(--brand) 42%, var(--surface))'; const GREEN = 'var(--c3)';
const Share = ({ value }) => <span className="flex items-center justify-end gap-3"><span aria-hidden className="h-2 w-20 overflow-hidden rounded-full bg-sunken"><span className="block h-full rounded-full bg-brand" style={{ width: `${Math.min(value ?? 0, 100)}%` }} /></span><span className="num w-12 text-right font-semibold">{value ?? 0}%</span></span>;

export function Analytics() {
  const [range, setRange] = useState([monthStart(), today()]); const query = useApi(`/analytics${qs({ from: range[0], to: range[1] })}`); const { has } = useSession(); const period = `from=${range[0]}&to=${range[1]}`; const open = (resource, filter = '') => (has(resource) ? `/r/${resource}?${filter}${filter && '&'}${period}` : undefined);
  const dayTick = (d) => shortDate(d).replace(/^\w+,? /, '');
  return (
    <>
      <PageHeader title="Analytics" about="Money, residents and daily work for the period you choose. Pick one facility at the top to look closer." />
      <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-low max-sm:p-3.5"><span className="flex items-center gap-2 px-1 text-sm font-medium text-soft"><CalendarDays className="size-4 text-brand-text" aria-hidden />Period</span><Range value={range} onChange={setRange} /></div>
      <Load query={query}>{(a) => {
        const o = a.operations; const ageing = a.ageing && Object.entries(a.ageing).map(([name, value]) => ({ name: `${name} days`, value })); const heads = a.byHead && [...a.byHead.slice(0, 7), ...(a.byHead.length > 7 ? [{ name: 'Other', amount: a.byHead.slice(7).reduce((s, x) => s + x.amount, 0) }] : [])].map((r) => ({ name: r.name, value: r.amount }));
        const attendance = a.daily.some((d) => d.attendance != null) ? a.daily : [];
        return (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
              {a.finance && <>
                <TintStat tone="brand" icon={ReceiptText} label="Billed" value={moneyShort(a.finance.billed)} note="Bills raised in this period" />
                <TintStat tone="brand" icon={Wallet} label="Collected" value={moneyShort(a.finance.collected)} note={`${a.finance.efficiency}% of this period’s bills settled`} />
                <TintStat tone="brand" icon={ReceiptIndianRupee} label="Outstanding now" value={moneyShort(a.finance.due)} note="Unpaid across all bills" />
              </>}
              <TintStat tone="brand" icon={BedDouble} label="Average stay" value={a.stay ? plural(a.stay, 'day') : '–'} note="From check-in to check-out" />
              <TintStat tone="brand" icon={Star} label="Complaint rating" value={o.rating ? `${o.rating} of 5` : '–'} note={o.hours != null ? `Solved in ${o.hours} hours on average` : 'No ratings yet'} />
              <TintStat tone="brand" icon={Clock} label="Late complaints" value={`${o.breach_rate}%`} note={`${o.breached} of ${o.total} missed the target time`} />
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              {a.monthly && <ChartCard icon={ChartColumn} title="Billed and collected" to={open('invoices')} rows={a.monthly} columns={[month, { key: 'billed', label: 'Billed', right: true, show: (r) => money(r.billed) }, { key: 'collected', label: 'Collected', right: true, show: (r) => money(r.collected) }]}><TimeChart kind="bar" rows={a.monthly} x="month" title={(m) => monthName(m, 'long')} axisLabel={monthShort} format={money} tick={moneyShort} series={[{ key: 'billed', label: 'Billed', color: LIGHT }, { key: 'collected', label: 'Collected', color: 'var(--brand)' }]} /></ChartCard>}
              {ageing && <ChartCard icon={Hourglass} title="Unpaid dues by age" to="/r/invoices?f_status=unpaid,partial&sort=due_date" note="Days since the due date" rows={ageing} columns={two('Age', 'Due', money)}><Bars rows={ageing} format={money} /></ChartCard>}
              {heads && <ChartCard icon={PieChart} title="Income by charge" to={open('invoices')} note="Before tax, without deposits" rows={heads} columns={two('Charge', 'Amount', money)}><Bars rows={heads} format={money} /></ChartCard>}
              <ChartCard icon={ArrowLeftRight} title="Check-ins and check-outs" to={has('allotments') ? '/r/allotments' : undefined} rows={a.churn} columns={[month, { key: 'checkins', label: 'Check-ins', right: true }, { key: 'checkouts', label: 'Check-outs', right: true }]}><TimeChart kind="bar" rows={a.churn} x="month" title={(m) => monthName(m, 'long')} axisLabel={monthShort} series={[{ key: 'checkins', label: 'Check-ins', color: 'var(--brand)' }, { key: 'checkouts', label: 'Check-outs', color: LIGHT }]} /></ChartCard>
              <ChartCard icon={ClipboardCheck} title="Roll call attendance" to={open('attendance')} note="Share of residents present, leaving out those on leave" rows={attendance} columns={[day, { key: 'attendance', label: 'Present', right: true, show: (r) => (r.attendance == null ? '–' : `${r.attendance}%`) }]}><AreaTrend rows={attendance} x="date" y="attendance" label="Present" title={date} axisLabel={dayTick} height={240} /></ChartCard>
              <ChartCard icon={UsersRound} title="Visitors and leave" to={open('visitors')} rows={a.daily} columns={[day, { key: 'visitors', label: 'Visitors', right: true }, { key: 'leaves', label: 'Leave starting', right: true }]}><TimeChart rows={a.daily} x="date" title={date} axisLabel={dayTick} series={[{ key: 'visitors', label: 'Visitors', color: 'var(--brand)' }, { key: 'leaves', label: 'Leave starting', color: GREEN }]} /></ChartCard>
              <ChartCard icon={ClipboardList} title="Complaints by type" to={open('complaints')} rows={named(a.complaints, 'n')} columns={two('Type', 'Complaints')}><Bars rows={named(a.complaints, 'n', (r) => open('complaints', `f_category=${r.name}`))} /></ChartCard>
              <ChartCard icon={LogOut} title="Why residents left" to={has('allotments') ? '/r/allotments?f_status=ended' : undefined} rows={named(a.exits, 'n')} columns={two('Reason', 'Residents')}><Bars rows={named(a.exits, 'n')} /></ChartCard>
              <ChartCard icon={MessageCircleHeart} title="Monthly feedback scores" to={open('surveys')} note="Average out of 5" rows={named(a.survey, 'rating')} columns={two('Question', 'Average')}><Bars rows={named(a.survey, 'rating')} max={5} /></ChartCard>
              <ChartCard icon={Utensils} title="Meal ratings" to={open('meal_ratings')} note="Average out of 5" rows={named(a.meals, 'rating')} columns={two('Meal', 'Average')}><Bars rows={named(a.meals, 'rating', (r) => open('meal_ratings', `f_meal=${r.name}`))} max={5} /></ChartCard>
              <ChartCard icon={ChefHat} title="Dish ratings" to={open('meal_ratings')} note="Average out of 5, best first" rows={named(a.dishes, 'rating')} columns={two('Dish', 'Average')}><Bars rows={named(a.dishes, 'rating')} max={5} /></ChartCard>
              <ChartCard icon={Lightbulb} title="Suggestions by result" to={open('suggestions')} rows={named(a.suggestions, 'n')} columns={two('Result', 'Suggestions')}><Bars rows={named(a.suggestions, 'n', (r) => open('suggestions', `f_status=${r.name}`))} /></ChartCard>
            </div>
            {a.facilities.length > 1 && <Card title={<span className="flex items-center gap-2.5 text-[17px]"><Building2 className="size-5 shrink-0 text-brand-text" aria-hidden />Compare facilities</span>} flush><PlainTable rows={a.facilities} columns={[{ key: 'name', label: 'Facility', show: (r) => <span className="flex items-center gap-3"><span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-wash text-brand-text"><Building2 className="size-5" /></span><span className="font-medium">{r.name}</span></span> }, { key: 'occupancy', label: 'Occupancy', right: true, show: (r) => <Share value={r.occupancy} /> }, ...(a.money ? [{ key: 'billed', label: 'Billed before tax', right: true, show: (r) => money(r.billed) }, { key: 'collected', label: 'Collected', right: true, show: (r) => money(r.collected) }, { key: 'due', label: 'Outstanding', right: true, show: (r) => money(r.due) }] : []), { key: 'complaints', label: 'Complaints', right: true }, { key: 'satisfaction', label: 'Complaint rating', right: true, show: (r) => r.satisfaction ?? '–' }]} /></Card>}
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

const REPORT_ICON = { resident_register: Users, occupancy: BedDouble, fee_collection: Wallet, outstanding: ReceiptIndianRupee, invoice_register: ReceiptText, day_book: BookOpen, deposits: PiggyBank, fines: ReceiptText, electricity: Zap, laundry: WashingMachine, attendance: ClipboardCheck, absentees: CalendarX, leave: Luggage, complaints: ClipboardList, visitors: UsersRound, parcels: Package, guesthouse: Hotel, guesthouse_occupancy: Hotel, inventory: Boxes, disciplinary: Scale, emergency: Siren, feedback: MessageCircleHeart, feedback_comments: MessageCircleHeart };
export function Reports() {
  const query = useApi('/reports'); const { can } = useSession(); const [f, set] = useFilters(); const q = f.q ?? ''; const [tally, setTally] = useState(false);
  return (
    <>
      <PageHeader title="Reports" about="Open a report to filter it, then download it as Excel, PDF or CSV."><div className="flex w-full items-center gap-2 sm:w-auto"><div className="min-w-0 flex-1"><SearchBox value={q} onChange={(v) => set({ q: v })} placeholder="Find a report" /></div>{can('billing', 'export') && <Button icon={Download} className="shrink-0" onClick={() => setTally(true)}>Tally export</Button>}</div></PageHeader>
      <Load query={query}>{(list) => {
        const all = list.filter((r) => `${r.title} ${r.about}`.toLowerCase().includes(q.trim().toLowerCase())); const pages = Math.max(Math.ceil(all.length / PAGE_SIZE), 1); const page = Math.min(Number(f.page) || 1, pages); const rows = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
        return <Card flush>{!all.length ? <Empty title="No report matches">Try a different word.</Empty> : <ul className="divide-y divide-line">{rows.map((r) => <li key={r.key}><Link to={`/reports/${r.key}`} className="flex items-center gap-3.5 px-4 py-3.5 hover:bg-sunken/60 active:bg-sunken sm:px-5"><IconTile icon={REPORT_ICON[r.key] ?? FileBarChart} /><span className="min-w-0 flex-1 lg:grid lg:grid-cols-[20rem_1fr] lg:items-center"><span className="block font-semibold">{r.title}</span><span className="line-clamp-1 text-sm text-soft lg:text-[15px]">{r.about}</span></span><ChevronRight className="size-4 shrink-0 text-faint" aria-hidden /></Link></li>)}</ul>}<Pager page={page} size={PAGE_SIZE} total={all.length} onPage={(n) => { set({ page: n }); window.scrollTo({ top: 0 }); }} /></Card>;
      }}</Load>
      {tally && <TallyDialog onClose={() => setTally(false)} />}
    </>
  );
}

/** Phones: report rows as cards, with the most telling column as the title. */
const TITLE_KEYS = ['name', 'resident', 'title', 'customer', 'survey', 'room', 'number', 'question', 'type'];
function ReportCards({ rows, columns, render }) {
  const [page, setPage] = useState(1); const pages = Math.max(Math.ceil(rows.length / PAGE_SIZE), 1); const at = Math.min(page, pages); const list = rows.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE);
  if (!rows.length) return <Card flush><Empty title="No records in this period" /></Card>;
  const titleKey = TITLE_KEYS.find((k) => columns.some((c) => c.key === k)) ?? columns.find((c) => c.key !== 'facility')?.key; const dateCol = columns.find((c) => c.type === 'date' || c.type === 'datetime');
  const used = new Set(['facility', 'status', titleKey, dateCol?.key]); const money = columns.filter((c) => c.type === 'money' && !used.has(c.key)); const tiles = columns.filter((c) => !used.has(c.key) && c.type !== 'money');
  const has = (v) => v != null && v !== '';
  return (
    <>
      <ul className="grid grid-cols-1 gap-3">{list.map((r) => { const t = tiles.filter((c) => has(r[c.key])); return (
        <li key={r.id} className="min-w-0 rounded-2xl border border-line bg-surface p-4 shadow-low">
          <div className="flex items-start gap-3"><div className="min-w-0 flex-1"><p className="truncate text-[17px] leading-snug font-semibold">{has(r[titleKey]) ? render(columns.find((c) => c.key === titleKey), r) : '–'}</p><p className="mt-0.5 truncate text-sm text-soft">{[r.facility, dateCol && has(r[dateCol.key]) && render(dateCol, r)].filter(Boolean).reduce((a, b, i) => (i ? [a, ' · ', b] : [b]), [])}</p></div>{has(r.status) && columns.some((c) => c.key === 'status') && <Status value={r.status} />}</div>
          {t.length > 0 && <div className="mt-3.5 grid grid-cols-2 gap-2">{t.map((c, i) => <div key={c.key} className={`min-w-0 rounded-xl bg-sunken/70 px-3 py-2 ${(c.key === 'description' || c.key === 'comment' || c.key === 'reason' || (t.length % 2 && i === t.length - 1)) ? 'col-span-2' : ''}`}><p className="text-xs text-faint">{c.label}</p><p className="mt-0.5 truncate text-sm font-medium">{render(c, r)}</p></div>)}</div>}
          {money.length > 0 && <div className={`mt-3 grid gap-x-3 gap-y-2 border-t border-dashed border-line-strong pt-3 ${money.length === 1 ? 'grid-cols-1' : money.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>{money.map((c) => <div key={c.key} className={money.length === 1 ? 'flex items-center justify-between' : 'min-w-0'}><p className="truncate text-xs text-faint">{c.label}</p><p className={`num font-semibold ${money.length === 1 ? 'text-lg' : ''}`}>{render(c, r)}</p></div>)}</div>}
        </li>
      ); })}</ul>
      {rows.length > PAGE_SIZE && <div className="mt-3 rounded-2xl border border-line bg-surface shadow-low [&>nav]:border-0"><Pager page={at} size={PAGE_SIZE} total={rows.length} onPage={(n) => { setPage(n); window.scrollTo({ top: 0 }); }} /></div>}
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
      <div className="mb-4 flex flex-wrap items-center gap-2">{range && <Range value={range} onChange={setRange} />}{optional && (range ? <Button small kind="ghost" icon={X} onClick={() => setRange(null)}>All dates</Button> : <Button className="max-sm:w-full" onClick={() => setRange([monthStart(), today()])}>Filter by {def.period.toLowerCase()}</Button>)}{def?.statuses.length > 0 && <select aria-label="Status" className="input w-auto max-sm:min-w-[40%] max-sm:flex-1" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Status: all</option>{def.statuses.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</select>}{blocks.data?.length > 1 && <select aria-label="Block" className="input w-auto max-sm:min-w-[40%] max-sm:flex-1" value={block} onChange={(e) => setBlock(e.target.value)}><option value="">Block: all</option>{blocks.data.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}</select>}</div>
      <Load query={query}>{(r) => { const render = (c, row) => (show[c.type] ? show[c.type](row[c.key]) : row[c.key]); const rows = r.rows.map((x, i) => ({ ...x, id: x.id ?? `row${i}` })); return <><div className="sm:hidden"><ReportCards rows={rows} columns={r.columns} render={render} />{r.total > r.rows.length && <Note tone="plain" className="mt-3">Showing the first {r.rows.length} of {number(r.total)} rows. Export to get them all.</Note>}</div><Card flush className="max-sm:hidden"><PlainTable paged empty="No records in this period" rows={rows} columns={r.columns.map((c) => ({ ...c, right: ['money', 'number', 'percent'].includes(c.type), show: (row) => (show[c.type] ? show[c.type](row[c.key]) : row[c.key]) }))} />{r.total > r.rows.length && <Note tone="plain" className="m-4">Showing the first {r.rows.length} of {number(r.total)} rows. Export to get them all.</Note>}</Card></>; }}</Load>
    </>
  );
}

const readable = (v) => { if (v == null) return '–'; if (typeof v === 'object') return JSON.stringify(v); return String(v); };
function AuditDetail({ row, onClose }) {
  const before = JSON.parse(row.before ?? 'null') ?? {}; const after = JSON.parse(row.after ?? 'null') ?? {}; const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => readable(before[k]) !== readable(after[k]) && k !== 'updated_at');
  return <Dialog side title={humanize(row.action)} sub={`${row.user_name}, ${dateTime(row.at)}${row.ip ? `, from ${row.ip}` : ''}`} onClose={onClose}>{keys.length ? <div className="rounded-xl border border-line"><PlainTable rows={keys.map((id) => ({ id }))} columns={[{ key: 'id', label: 'Field', show: (r) => humanize(r.id) }, { key: 'b', label: 'Before', show: (r) => <span className="break-all text-soft">{readable(before[r.id])}</span> }, { key: 'a', label: 'After', show: (r) => <span className="break-all">{readable(after[r.id])}</span> }]} /></div> : <p className="text-soft">No field values were changed.</p>}</Dialog>;
}
/** What an audit action looks like in the phone feed. */
const AUDIT_LOOK = [[/sign.?in|log.?in/, LogIn, 'brand'], [/sign.?out|log.?out/, LogOut, 'soft'], [/create|add/, Plus, 'good'], [/delete|remove/, Trash2, 'bad'], [/export|download/, FileDown, 'info'], [/import|upload/, FileUp, 'info'], [/update|edit|change/, Pencil, 'warn']];
const LOOK_CLASS = { brand: 'bg-brand-wash text-brand-text', soft: 'bg-sunken text-soft', good: 'bg-good-wash text-good', bad: 'bg-bad-wash text-bad', info: 'bg-info-wash text-info', warn: 'bg-warn-wash text-warn' };
const dayName = (v) => { const d = isoDay(v); const t = today(); return d === t ? 'Today' : d === addDays(t, -1) ? 'Yesterday' : date(v); };
/** Phones: the log as a feed grouped by day. */
function AuditFeed({ rows, onOpen }) {
  if (!rows.length) return <Card flush><Empty title="No changes in this period" /></Card>;
  const days = []; for (const r of rows) { const k = dayName(r.at); const last = days.at(-1); if (last?.[0] === k) last[1].push(r); else days.push([k, [r]]); }
  return days.map(([k, list]) => (
    <section key={k} className="mb-4">
      <h2 className="mb-2 px-1 text-xs font-semibold tracking-wide text-faint uppercase">{k}</h2>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-low">{list.map((r) => { const [, Icon, tone] = AUDIT_LOOK.find(([re]) => re.test(r.action)) ?? [null, Activity, 'soft']; return (
        <li key={r.id}><button type="button" onClick={() => onOpen(r)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-sunken">
          <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-xl ${LOOK_CLASS[tone]}`}><Icon className="size-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2"><span className="truncate font-semibold">{humanize(r.action)}</span><span className="num shrink-0 text-xs text-faint">{time(r.at)}</span></span>
            <span className="block truncate text-sm text-soft">{r.user_name ?? 'System'} · {humanize(r.entity)}{r.entity_id ? ` #${r.entity_id}` : ''}</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-faint" aria-hidden />
        </button></li>
      ); })}</ul>
    </section>
  ));
}

export function Audit() {
  const [f, set] = useFilters(); const { from = addDays(today(), -30), to = today(), q = '', page = 1 } = f; const query = useApi(`/audit${qs({ from, to, q, page, size: PAGE_SIZE })}`); const [row, setRow] = useState(null); const { can } = useSession();
  return (
    <>
      <PageHeader title="Audit log" about="Who changed what, and when. Entries cannot be edited or deleted.">{can('audit', 'export') && <ExportMenu path={(format) => `/audit/export${qs({ from, to, q, format })}`} />}</PageHeader>
      <div className="mb-4 flex flex-wrap gap-2"><SearchBox value={q} onChange={(v) => set({ q: v })} placeholder="Search person or action" /><Range value={[from, to]} onChange={([a, b]) => set({ from: a, to: b })} /></div>
      <Load query={query}>{(d) => <><div className="sm:hidden"><AuditFeed rows={d.rows} onOpen={setRow} /><Pager page={Number(page)} size={d.size} total={d.total} onPage={(p) => set({ page: p })} /></div><Card flush className="max-sm:hidden"><PlainTable empty="No changes in this period" rows={d.rows} columns={[{ key: 'at', label: 'Time', show: (r) => <span className="whitespace-nowrap">{dateTime(r.at)}</span> }, { key: 'user_name', label: 'Person' }, { key: 'action', label: 'Action', show: (r) => humanize(r.action) }, { key: 'entity', label: 'Record', show: (r) => `${humanize(r.entity)}${r.entity_id ? ` #${r.entity_id}` : ''}` }, { key: 'go', label: '', right: true, show: (r) => <Button small onClick={() => setRow(r)}>Details</Button> }]} /><Pager page={Number(page)} size={d.size} total={d.total} onPage={(p) => set({ page: p })} /></Card></>}</Load>
      {row && <AuditDetail row={row} onClose={() => setRow(null)} />}
    </>
  );
}
