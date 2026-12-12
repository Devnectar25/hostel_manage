import { useEffect, useState } from 'react';
import { CalendarCheck, CheckCheck, QrCode } from 'lucide-react';
import { f } from '../../../shared/fields.js';
import { ExportMenu } from '../components/ExportMenu.jsx';
import { RefInput } from '../components/inputs.jsx';
import { CreateDialog } from '../components/Record.jsx';
import { useFilters } from '../components/ResourceList.jsx';
import { Scanner } from '../components/Scanner.jsx';
import { Button, Card, Confirm, Dialog, Empty, Load, PageHeader, RoomTag, Status, cx } from '../components/ui.jsx';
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
export function MonthGrid({ fixed }) {
  const [month, setMonth] = useState(today().slice(0, 7)); const [room, setRoom] = useState(null); const { can } = useSession(); const query = useApi(`/attendance/month${qs({ month, room_id: room })}`);
  const days = query.data ? Array.from({ length: query.data.days }, (_, i) => i + 1) : [];
  return (
    <>
      {!fixed && <PageHeader title="Monthly attendance">{can('attendance', 'export') && <ExportMenu path={(format) => `/attendance/month/export${qs({ month, room_id: room, format })}`} />}</PageHeader>}
      <div className="mb-4 flex flex-wrap items-center gap-3"><input type="month" aria-label="Month" className="input w-44" value={month} max={today().slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} />{!fixed && <div className="w-56"><RefInput def={f.ref('Room', 'rooms')} value={room} onChange={setRoom} inputProps={{ 'aria-label': 'Room', placeholder: 'All rooms' }} /></div>}<ul className="flex flex-wrap gap-3 text-sm text-soft">{Object.entries(MARK).map(([k, [c, look]]) => <li key={k} className="flex items-center gap-1.5"><span className={cx('grid size-5 place-items-center rounded text-xs font-bold', look)}>{c}</span>{k === 'on_leave' ? 'On leave' : humanize(k)}</li>)}</ul></div>
      <Card flush><Load query={query}>{(d) => (d.rows.length ? <div className="scroll-x"><table className="num text-sm"><thead><tr className="border-b border-line text-soft"><th scope="col" className="sticky left-0 z-10 min-w-40 bg-surface px-4 py-2 text-left font-medium">Resident</th>{days.map((n) => <th key={n} scope="col" className="w-8 min-w-8 py-2 text-center font-medium">{n}</th>)}</tr></thead><tbody>{d.rows.map((r) => <tr key={r.id} className="border-b border-line last:border-0"><th scope="row" className="sticky left-0 z-10 bg-surface px-4 py-1.5 text-left font-medium whitespace-nowrap">{r.name}<span className="block text-xs font-normal text-soft">{r.room}</span></th>{days.map((n) => { const m = MARK[r.days[n]]; return <td key={n} className="p-0.5 text-center">{m ? <span title={`${n}: ${humanize(r.days[n])}`} className={cx('mx-auto grid size-6 place-items-center rounded text-xs font-bold', m[1])}>{m[0]}</span> : <span className="text-line-strong">·</span>}</td>; })}</tr>)}</tbody></table></div> : <Empty title="No residents to show" />)}</Load></Card>
    </>
  );
}
