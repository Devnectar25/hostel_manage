import { useEffect, useState } from 'react';
import { CalendarCheck, CheckCheck, ChevronLeft, ChevronRight, QrCode } from 'lucide-react';
import { f } from '../../../shared/fields.js';
import { ExportMenu } from '../components/ExportMenu.jsx';
import { RefInput } from '../components/inputs.jsx';
import { CreateDialog } from '../components/Record.jsx';
import { useFilters } from '../components/ResourceList.jsx';
import { Scanner } from '../components/Scanner.jsx';
import { Avatar, Button, Card, Confirm, Dialog, Empty, IconButton, Load, PAGE_SIZE, PageHeader, Pager, RoomTag, Status, cx } from '../components/ui.jsx';
import { api, qs, useAct, useApi } from '../lib/api.js';
import { date, humanize, number, time, today } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';
import { toast } from '../lib/toast.js';

const CHOICES = [['present', 'Present', 'bg-good-wash text-good border-good'], ['late', 'Late', 'bg-warn-wash text-warn border-warn'], ['absent', 'Absent', 'bg-bad-wash text-bad border-bad'], ['on_leave', 'Leave', 'bg-info-wash text-info border-info']];

function Sheet({ id, onClosed }) {
  const query = useApi(`/attendance/sheet/${id}`, { refetchInterval: 10_000 }); const { can } = useSession(); const [local, setLocal] = useState({}); const [scan, setScan] = useState(false); const [ask, setAsk] = useState(false);
  const save = useAct((marks) => api.post('/attendance/mark', { roll_call_id: id, marks }), { quiet: true }); const close = useAct(() => api.post(`/r/roll_calls/${id}/close`), { onDone: () => { setAsk(false); onClosed?.(); } });
  const mark = (rows, status) => { setLocal((s) => ({ ...s, ...Object.fromEntries(rows.map((r) => [r.id, status])) })); save.mutate(rows.map((r) => ({ resident_id: r.id, status })), { onError: (e) => { toast(e.message, 'bad'); setLocal({}); } }); };
  return (
    <Load query={query}>{({ call, rows }) => {
      const of = (r) => local[r.id] ?? r.status; const open = call.status === 'open' && can('attendance', 'edit'); const left = rows.filter((r) => !of(r)); const count = (s) => rows.filter((r) => of(r) === s).length;
      return (
        <section className="rounded-xl border border-line bg-surface">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
            <div><h2 className="flex items-center gap-2.5 text-lg">{call.name} <Status value={call.status} /></h2><p className="text-soft">{call.facility_id__label}, {date(call.date)}</p></div>
            {open && <div className="flex flex-wrap gap-2"><Button icon={QrCode} onClick={() => setScan(true)}>Scan QR</Button>{left.length > 0 && <Button icon={CheckCheck} onClick={() => mark(left, 'present')}>Mark rest present</Button>}<Button kind="primary" onClick={() => setAsk(true)}>Close roll call</Button></div>}
          </header>
          <p className="num flex flex-wrap gap-x-5 gap-y-1 border-b border-line px-4 py-2.5 text-sm text-soft">{CHOICES.map(([k, l]) => <span key={k}>{l} <strong className="text-ink">{number(count(k))}</strong></span>)}<span>Not marked <strong className="text-ink">{number(left.length)}</strong></span></p>
          <ul className="divide-y divide-line">{rows.map((r) => <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5"><span className="w-20 shrink-0"><RoomTag>{r.room}</RoomTag></span><span className="min-w-32 flex-1"><span className="font-medium">{r.name}</span>{r.mode && <span className="block text-sm text-faint">{humanize(r.mode)}, {time(r.marked_at)}</span>}</span>{open ? <span role="group" aria-label={`Attendance for ${r.name}`} className="grid w-full grid-cols-4 gap-1.5 sm:flex sm:w-auto">{CHOICES.map(([k, l, look]) => <button key={k} type="button" aria-pressed={of(r) === k} onClick={() => mark([r], k)} className={cx('h-10 rounded-lg border px-3 text-sm font-medium', of(r) === k ? look : 'border-line-strong text-soft hover:bg-sunken')}>{l}</button>)}</span> : of(r) ? <Status value={of(r)} /> : <span className="text-faint">Not marked</span>}</li>)}</ul>
          {!rows.length && <Empty title="No residents to mark" />}
          {scan && <ScanDialog id={id} onClose={() => setScan(false)} />}
          {ask && <Confirm title="Close this roll call?" text={left.length ? `${left.length} people are not marked. They will be marked absent, and alerts will go to wardens and parents.` : 'Alerts will go to wardens and parents of absent residents.'} confirm="Close roll call" busy={close.isPending} onConfirm={() => close.mutate()} onClose={() => setAsk(false)} />}
        </section>
      );
    }}</Load>
  );
}
function ScanDialog({ id, onClose }) {
  const [log, setLog] = useState([]); const add = (text, ok) => setLog((l) => [{ key: Date.now(), text, ok }, ...l].slice(0, 6));
  const scan = useAct((code) => api.post('/attendance/scan', { roll_call_id: id, code }), { quiet: true });
  return <Dialog title="Scan resident QR codes" onClose={onClose}><Scanner onCode={(code) => scan.mutate(code, { onSuccess: (r) => add(r.message, true), onError: (e) => add(e.message, false) })} /><ul aria-live="polite" className="mt-4 space-y-1.5">{log.map((l) => <li key={l.key} className={cx('rounded-lg px-3 py-2', l.ok ? 'bg-good-wash text-good' : 'bg-bad-wash text-bad')}>{l.text}</li>)}{!log.length && <li className="text-soft">Hold the code from the resident’s app inside the square.</li>}</ul></Dialog>;
}

export function RollCall() {
  const { can } = useSession(); const [params, set] = useFilters(); const [create, setCreate] = useState(false); const list = useApi(`/r/roll_calls${qs({ from: today(), to: today(), size: 50 })}`); const open = useApi('/r/roll_calls?f_status=open&size=50');
  const calls = [...(open.data?.rows ?? []), ...(list.data?.rows ?? []).filter((c) => c.status !== 'open')]; const id = params.call ?? calls[0]?.id;
  useEffect(() => { if (!params.call && calls[0]) set({ call: calls[0].id }); }, [calls[0]?.id]);
  return (
    <>
      <PageHeader title="Roll call" about="Residents can also check themselves in from the app. This page updates on its own.">{can('attendance', 'create') && <Button kind="primary" icon={CalendarCheck} onClick={() => setCreate(true)}>Start roll call</Button>}</PageHeader>
      {calls.length > 1 && <div className="mb-4 flex flex-wrap gap-2">{calls.map((c) => <button key={c.id} type="button" aria-pressed={String(c.id) === String(id)} onClick={() => set({ call: c.id })} className={cx('rounded-lg border px-3 py-2 text-left text-sm', String(c.id) === String(id) ? 'border-brand-text bg-brand-wash' : 'border-line bg-surface hover:bg-sunken')}><span className="block font-medium">{c.name}</span><span className="text-soft">{c.facility_id__label}</span></button>)}</div>}
      {id ? <Sheet key={id} id={Number(id)} /> : <Card><Empty icon={CalendarCheck} title="No roll call today" action={can('attendance', 'create') && <Button kind="primary" onClick={() => setCreate(true)}>Start roll call</Button>}>Scheduled roll calls open on their own at the time set in Settings.</Empty></Card>}
      {create && <CreateDialog resource="roll_calls" onClose={() => setCreate(false)} onCreated={(r) => set({ call: r.id })} />}
    </>
  );
}

const MARK = { present: ['P', 'bg-good-wash text-good'], late: ['L', 'bg-warn-wash text-warn'], absent: ['A', 'bg-bad-wash text-bad'], on_leave: ['V', 'bg-info-wash text-info'] };
const shiftMonth = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const MARK_NAME = { present: 'Present', late: 'Late', absent: 'Absent', on_leave: 'On leave' };

/** A month as seven columns, Monday first, each day coloured by its mark. */
function CalendarGrid({ month, days, marks }) {
  const [y, m] = month.split('-').map(Number); const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7; const now = today();
  return (
    <>
      <div className="mb-1.5 grid grid-cols-7 text-center text-xs font-medium text-soft">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => <span key={w}>{w}</span>)}</div>
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: days }, (_, i) => i + 1).map((n) => { const iso = `${month}-${String(n).padStart(2, '0')}`; const v = marks[n]; const look = MARK[v]?.[1];
          return <span key={n} title={v ? MARK_NAME[v] : undefined} aria-label={`${n}: ${v ? MARK_NAME[v] : iso > now ? 'Upcoming' : 'No record'}`} className={cx('num grid aspect-square place-items-center rounded-xl text-[15px] font-semibold', look ?? (iso > now ? 'text-faint' : 'bg-sunken/70 text-soft'), iso === now && 'ring-2 ring-brand ring-offset-1 ring-offset-surface')}>{n}</span>; })}
      </div>
    </>
  );
}
const Counts = ({ count }) => <div className="mb-3 grid grid-cols-4 gap-2">{Object.entries(MARK).map(([k, [, look]]) => <div key={k} className="rounded-2xl border border-line bg-surface px-2 py-2.5 text-center shadow-low"><span className={cx('num mx-auto grid h-8 min-w-8 place-items-center rounded-lg px-1.5 text-lg font-bold', look)}>{count(k)}</span><span className="mt-1 block text-xs text-soft">{MARK_NAME[k]}</span></div>)}</div>;
const MonthBar = ({ month, setMonth }) => { const [y, m] = month.split('-').map(Number); return <div className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-surface p-1.5 shadow-low"><IconButton label="Previous month" icon={ChevronLeft} onClick={() => setMonth(shiftMonth(month, -1))} /><span className="font-semibold">{new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</span><IconButton label="Next month" icon={ChevronRight} disabled={month >= today().slice(0, 7)} onClick={() => setMonth(shiftMonth(month, 1))} /></div>; };

/** Phones (staff): one card per resident with the month's share present; tap for their calendar. */
function MonthList({ month, d }) {
  const [page, setPage] = useState(1); const [open, setOpen] = useState(null);
  const pages = Math.max(Math.ceil(d.rows.length / PAGE_SIZE), 1); const at = Math.min(page, pages); const rows = d.rows.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE);
  const tally = (r) => { const c = (k) => Object.values(r.days).filter((v) => v === k).length; const marked = Object.values(r.days).filter(Boolean).length; return { c, pct: marked ? Math.round(((c('present') + c('late')) / marked) * 100) : null }; };
  return (
    <>
      <ul className="grid grid-cols-1 gap-3">{rows.map((r) => { const { c, pct } = tally(r); return (
        <li key={r.id} className="min-w-0"><button type="button" onClick={() => setOpen(r)} className="press block w-full rounded-2xl border border-line bg-surface p-4 text-left shadow-low active:bg-sunken">
          <span className="flex items-center gap-3"><Avatar name={r.name} size="size-11" /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{r.name}</span><span className="mt-0.5 block"><RoomTag>{r.room}</RoomTag></span></span><span className="text-right"><span className={cx('num block text-xl font-semibold', pct == null ? 'text-faint' : pct >= 90 ? 'text-good' : pct >= 75 ? 'text-warn' : 'text-bad')}>{pct == null ? '–' : `${pct}%`}</span><span className="block text-xs text-faint">present</span></span><ChevronRight className="size-4 shrink-0 text-faint" aria-hidden /></span>
          <span aria-hidden className="mt-3 block h-1.5 overflow-hidden rounded-full bg-sunken"><span className={cx('block h-full rounded-full', pct >= 90 ? 'bg-good' : pct >= 75 ? 'bg-warn' : 'bg-bad')} style={{ width: `${pct ?? 0}%` }} /></span>
          <span className="mt-3 grid grid-cols-4 gap-1.5">{Object.entries(MARK).map(([k, [ch, look]]) => <span key={k} className="flex items-center justify-center gap-1.5 rounded-lg bg-sunken/70 py-1.5 text-xs text-soft"><span className={cx('grid size-5 place-items-center rounded text-[11px] font-bold', look)}>{ch}</span><span className="num font-semibold text-ink">{c(k)}</span></span>)}</span>
        </button></li>
      ); })}</ul>
      {d.rows.length > PAGE_SIZE && <div className="mt-3 rounded-2xl border border-line bg-surface shadow-low [&>nav]:border-0"><Pager page={at} size={PAGE_SIZE} total={d.rows.length} onPage={(n) => { setPage(n); window.scrollTo({ top: 0 }); }} /></div>}
      {open && <Dialog title={open.name} sub={`${open.room} · ${new Date(`${month}-01T12:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}`} onClose={() => setOpen(null)}><Counts count={(k) => Object.values(open.days).filter((v) => v === k).length} /><div className="rounded-2xl border border-line p-3"><CalendarGrid month={month} days={d.days} marks={open.days} /></div></Dialog>}
    </>
  );
}

/** One resident's month as a calendar, with totals: fits a phone without scrolling sideways. */
function MonthCalendar({ month, setMonth, query }) {
  const [y, m] = month.split('-').map(Number); const now = today();
  const title = new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  return (
    <div className="max-w-xl">
      <div className="mb-4 flex items-center justify-between gap-2 rounded-2xl border border-line bg-surface p-1.5 shadow-low"><IconButton label="Previous month" icon={ChevronLeft} onClick={() => setMonth(shiftMonth(month, -1))} /><span className="font-semibold">{title}</span><IconButton label="Next month" icon={ChevronRight} disabled={month >= now.slice(0, 7)} onClick={() => setMonth(shiftMonth(month, 1))} /></div>
      <Load query={query}>{(d) => (d.rows.length ? d.rows.map((r) => {
        const count = (k) => Object.values(r.days).filter((v) => v === k).length;
        return (
          <section key={r.id} className="mb-5">
            {d.rows.length > 1 && <h2 className="mb-2 text-[15px]">{r.name}</h2>}
            <Counts count={count} />
            <div className="rounded-2xl border border-line bg-surface p-3 shadow-low"><CalendarGrid month={month} days={d.days} marks={r.days} /></div>
          </section>
        );
      }) : <Card><Empty title="No attendance yet" /></Card>)}</Load>
      <ul className="mb-5 flex flex-wrap gap-x-4 gap-y-2 text-sm text-soft">{Object.entries(MARK).map(([k, [, look]]) => <li key={k} className="flex items-center gap-1.5"><span className={cx('size-3.5 rounded', look)} aria-hidden />{MARK_NAME[k]}</li>)}<li className="flex items-center gap-1.5"><span className="size-3.5 rounded ring-2 ring-brand" aria-hidden />Today</li></ul>
    </div>
  );
}

export function MonthGrid({ fixed }) {
  const [month, setMonth] = useState(today().slice(0, 7)); const [room, setRoom] = useState(null); const { can } = useSession(); const query = useApi(`/attendance/month${qs({ month, room_id: room })}`);
  const days = query.data ? Array.from({ length: query.data.days }, (_, i) => i + 1) : [];
  if (fixed) return <MonthCalendar month={month} setMonth={setMonth} query={query} />;
  return (
    <>
      {!fixed && <PageHeader title="Monthly attendance">{can('attendance', 'export') && <ExportMenu path={(format) => `/attendance/month/export${qs({ month, room_id: room, format })}`} />}</PageHeader>}
      <div className="mb-3 grid gap-2 sm:hidden"><MonthBar month={month} setMonth={setMonth} /><RefInput def={f.ref('Room', 'rooms')} value={room} onChange={setRoom} inputProps={{ 'aria-label': 'Room', placeholder: 'All rooms' }} /></div>
      <ul className="mb-4 flex flex-wrap gap-x-4 gap-y-2 px-1 text-sm text-soft sm:hidden">{Object.entries(MARK).map(([k, [c, look]]) => <li key={k} className="flex items-center gap-1.5"><span className={cx('grid size-5 place-items-center rounded text-xs font-bold', look)}>{c}</span>{MARK_NAME[k]}</li>)}</ul>
      <div className="sm:hidden"><Load query={query}>{(d) => (d.rows.length ? <MonthList key={`${month}-${room}`} month={month} d={d} /> : <Card><Empty title="No residents to show" /></Card>)}</Load></div>
      <div className="mb-4 flex flex-wrap items-center gap-3 max-sm:hidden"><input type="month" aria-label="Month" className="input w-44" value={month} max={today().slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} />{!fixed && <div className="w-56"><RefInput def={f.ref('Room', 'rooms')} value={room} onChange={setRoom} inputProps={{ 'aria-label': 'Room', placeholder: 'All rooms' }} /></div>}<ul className="flex flex-wrap gap-3 text-sm text-soft">{Object.entries(MARK).map(([k, [c, look]]) => <li key={k} className="flex items-center gap-1.5"><span className={cx('grid size-5 place-items-center rounded text-xs font-bold', look)}>{c}</span>{k === 'on_leave' ? 'On leave' : humanize(k)}</li>)}</ul></div>
      <Card flush className="max-sm:hidden"><Load query={query}>{(d) => (d.rows.length ? <div className="scroll-x"><table className="num text-sm"><thead><tr className="border-b border-line text-soft"><th scope="col" className="sticky left-0 z-10 min-w-40 bg-surface px-4 py-2 text-left font-medium">Resident</th>{days.map((n) => <th key={n} scope="col" className="w-8 min-w-8 py-2 text-center font-medium">{n}</th>)}</tr></thead><tbody>{d.rows.map((r) => <tr key={r.id} className="border-b border-line last:border-0"><th scope="row" className="sticky left-0 z-10 bg-surface px-4 py-1.5 text-left font-medium whitespace-nowrap">{r.name}<span className="block text-xs font-normal text-soft">{r.room}</span></th>{days.map((n) => { const m = MARK[r.days[n]]; return <td key={n} className="p-0.5 text-center">{m ? <span title={`${n}: ${humanize(r.days[n])}`} className={cx('mx-auto grid size-6 place-items-center rounded text-xs font-bold', m[1])}>{m[0]}</span> : <span className="text-line-strong">·</span>}</td>; })}</tr>)}</tbody></table></div> : <Empty title="No residents to show" />)}</Load></Card>
    </>
  );
}
