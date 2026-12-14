// Gate console: large targets, works on a phone, keeps going without internet.
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, CloudOff, DoorOpen, EllipsisVertical, KeyRound, LogIn, LogOut, Luggage, Package, ScanQrCode, Siren, UserPlus, UsersRound, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CreateDialog, RecordDrawer, formFields, useActions } from '../components/Record.jsx';
import { FormDialog } from '../components/Form.jsx';
import { Scanner } from '../components/Scanner.jsx';
import { SearchBox } from '../components/ResourceList.jsx';
import { Avatar, Button, Card, Empty, IconButton, Load, Note, RoomTag, Status, Tabs, cx } from '../components/ui.jsx';
import { ApiError, api, qs, useAct, useApi } from '../lib/api.js';
import { date, time } from '../lib/format.js';
import { forget, keepDirectory, residentDirectory, sendOrQueue, sendPhotos, syncQueue, useOnline, useQueue } from '../lib/offline.js';
import { useSession } from '../lib/session.jsx';
import { toast } from '../lib/toast.js';

const STEP = { visitors: ['check_in', 'check_out'], leaves: ['mark_out', 'mark_in'], guest_bookings: [] };

function ScanResult({ result, onDone }) {
  const gate = useAct((direction) => sendOrQueue(() => api.post('/gate/log', { resident_id: result.id, direction }), { op: 'scan', code: result.code, direction }, `${result.name} ${direction === 'out' ? 'going out' : 'coming in'}`), { onDone }); const acts = useActions(result.kind === 'resident' ? 'visitors' : result.kind, result.record ?? {}, onDone);
  if (result.kind === 'resident') return (
    <Card><div className="flex flex-wrap items-center gap-4"><Avatar name={result.name} photo={result.photo} size="size-16 text-xl" /><div className="min-w-40 flex-1"><p className="text-xl font-semibold">{result.name}</p>{result.offline ? <p className="text-soft">Offline. The pass is checked when you are online again.</p> : <RoomTag>{result.room}</RoomTag>}</div>
      {result.leave ? <Button kind="primary" onClick={() => api.post(`/r/leaves/${result.leave.id}/${result.leave.status === 'out' ? 'mark_in' : 'mark_out'}`, {}).then((r) => { toast(r.message ?? 'Saved'); onDone(); }, (e) => toast(e.message, 'bad'))}>{result.leave.status === 'out' ? 'Back from leave' : 'Leaving on approved leave'}</Button>
        : <div className="flex gap-2"><Button kind={result.next === 'out' ? 'primary' : 'plain'} icon={LogOut} busy={gate.isPending} onClick={() => gate.mutate('out')}>Going out</Button><Button kind={result.next === 'in' ? 'primary' : 'plain'} icon={LogIn} busy={gate.isPending} onClick={() => gate.mutate('in')}>Coming in</Button></div>}</div></Card>
  );
  const r = result.record;
  return <Card><div className="flex flex-wrap items-center gap-4"><div className="min-w-40 flex-1"><p className="text-sm text-soft">{result.title}</p><p className="text-xl font-semibold">{r.name ?? r.resident_id__label}</p><p className="text-soft">{r.resident_id__label && r.name ? `Visiting ${r.resident_id__label}` : r.destination}</p></div><Status value={r.status} /><div className="flex flex-wrap gap-2">{acts.buttons()}</div></div>{!acts.list.length && <Note tone="warn" className="mt-4">Nothing can be done with this pass right now.</Note>}{acts.dialog}</Card>;
}

function ScanPanel() {
  const [camera, setCamera] = useState(false); const [code, setCode] = useState(''); const [result, setResult] = useState(null);
  const scan = useAct(async (c) => {
    const check = () => api.post('/gate/scan', { code: c }); const resident = Number(/^RS-(\d+)-/.exec(c)?.[1]);
    if (!resident) return { ...(await sendOrQueue(check, { op: 'scan', code: c }, `Pass ${c}`)), code: c };
    // Without internet the guard says whether the resident is going out or coming in.
    try { if (!navigator.onLine) throw new ApiError(0); return { ...(await check()), code: c }; } catch (e) { if (e.status !== 0) throw e; return { kind: 'resident', offline: true, id: resident, code: c, name: residentDirectory().find((p) => p.value === resident)?.label ?? 'Resident' }; }
  }, { quiet: true, onDone: (r) => { setCode(''); setCamera(false); if (r.queued) toast(r.message); else setResult(r); } });
  const go = (c) => scan.mutate(c.trim(), { onError: (e) => { setResult(null); toast(e.message, 'bad'); } });
  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-low">
        <div className="relative overflow-hidden bg-[linear-gradient(110deg,color-mix(in_oklab,var(--brand)_16%,var(--surface)),color-mix(in_oklab,var(--brand)_6%,var(--surface)))] px-5 pt-5 pb-8">
          <div className="relative flex items-center gap-3.5">
            <div className="min-w-0"><h2 className="text-lg font-semibold">Check a pass</h2><p className="text-sm text-soft">Scan the QR code or enter the pass code to verify</p></div>
          </div>
        </div>
        <div className="relative -mt-3 rounded-t-3xl bg-surface p-5">
          {camera ? <div className="mb-4"><Scanner onCode={go} /><Button className="mt-3 w-full" icon={X} onClick={() => setCamera(false)}>Stop camera</Button></div> : (
            <button type="button" onClick={() => setCamera(true)} className="group mb-4 flex w-full flex-col items-center gap-3 rounded-2xl bg-brand-wash/70 px-4 py-6 text-brand-text ring-1 ring-brand/15 transition-colors hover:bg-brand-wash">
              <span aria-hidden className="relative grid size-20 place-items-center">
                {['top-0 left-0 border-t-[3px] border-l-[3px] rounded-tl-xl', 'top-0 right-0 border-t-[3px] border-r-[3px] rounded-tr-xl', 'bottom-0 left-0 border-b-[3px] border-l-[3px] rounded-bl-xl', 'bottom-0 right-0 border-b-[3px] border-r-[3px] rounded-br-xl'].map((c) => <span key={c} className={cx('absolute size-5 border-current', c)} />)}
                <ScanQrCode className="size-10 transition-transform group-hover:scale-105" />
              </span>
              <span className="font-semibold text-ink">Scan pass</span>
            </button>
          )}
          <div aria-hidden className="mb-4 flex items-center gap-3 text-sm text-soft"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) go(code); }}>
            <span className="relative min-w-0 flex-1"><KeyRound className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" aria-hidden /><input className="input pl-9" aria-label="Pass code" placeholder="Or type it, like VS-7K2M4Q" value={code} onChange={(e) => setCode(e.target.value)} /></span>
            <Button type="submit" kind="primary" icon={Check} busy={scan.isPending} disabled={!code.trim()}>Check</Button>
          </form>
        </div>
      </section>
      {result && <ScanResult key={result.code} result={result} onDone={() => setResult(null)} />}
    </div>
  );
}
function Row({ resource, row, title, sub, tag, children }) {
  const acts = useActions(resource, row); const { meta } = useSession(); const [view, setView] = useState(false); const main = acts.list.filter((k) => [...(STEP[resource] ?? []), 'handover'].includes(k));
  const step = useAct((name) => sendOrQueue(() => api.post(`/r/${resource}/${row.id}/${name}`, {}), { op: 'action', resource, record: row.id, action: name, data: {} }, `${title}: ${meta[resource].actions[name].label}`), {});
  return <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"><button type="button" onClick={() => setView(true)} className="min-w-40 flex-1 text-left"><span className="block font-medium hover:text-brand-text">{title}</span><span className="text-sm text-soft">{sub}</span></button>{tag}{children}{main.map((k) => <Button key={k} kind="primary" busy={step.isPending} onClick={() => (k === 'handover' ? acts.start(k) : step.mutate(k))}>{meta[resource].actions[k].label}</Button>)}{acts.dialog}{view && <RecordDrawer resource={resource} id={row.id} onClose={() => setView(false)} />}</li>;
}

/** Walk-in and parcel forms that also work offline. */
function GateForm({ resource, onClose, initial }) {
  const { meta } = useSession(); const m = meta[resource]; const fields = useMemo(() => Object.fromEntries(Object.entries(formFields(m)).map(([k, x]) => [k, x.type === 'file' ? { ...x, offline: true } : x])), [m]);
  return <FormDialog title={resource === 'visitors' ? 'Visitor at the gate' : 'Parcel received'} fields={fields} initial={initial} scope="facility" submit="Save" onClose={onClose} onSubmit={async (data) => { const r = await sendOrQueue(async () => api.post(`/r/${resource}`, await sendPhotos(data)), { op: 'create', resource, data }, resource === 'visitors' ? `Visitor ${data.name}` : `Parcel from ${data.courier}`); toast(r.message ?? (resource === 'visitors' && r.status === 'waiting' ? 'Saved. The resident has been asked to allow entry.' : 'Saved')); onClose(); syncQueue(); }} />;
}

/** One gate list as a table on wide screens and as rows on phones. */
function GateTable({ query, resource, empty, columns, title, sub, tag }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-low">
      <Load query={query}>{(d) => (d.rows.length ? <>
        <ul className="divide-y divide-line md:hidden">{d.rows.map((r) => <Row key={r.id} resource={resource} row={r} title={title(r)} sub={sub(r)} tag={tag?.(r)} />)}</ul>
        <div className="overflow-x-auto max-md:hidden"><table className="w-full text-left text-[15px]">
          <thead><tr className="border-b border-line bg-sunken/50 text-sm text-soft">{columns.map(([label]) => <th key={label} scope="col" className="px-3 py-2.5 font-medium whitespace-nowrap first:pl-5">{label}</th>)}<th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody className="divide-y divide-line">{d.rows.map((r) => <TableRow key={r.id} resource={resource} row={r} cells={columns.map(([, cell]) => cell(r))} title={title(r)} />)}</tbody>
        </table></div>
      </> : <Empty title={empty} />)}</Load>
    </section>
  );
}
function TableRow({ resource, row, cells, title }) {
  const acts = useActions(resource, row); const { meta } = useSession(); const [view, setView] = useState(false); const main = acts.list.filter((k) => [...(STEP[resource] ?? []), 'handover'].includes(k));
  const step = useAct((name) => sendOrQueue(() => api.post(`/r/${resource}/${row.id}/${name}`, {}), { op: 'action', resource, record: row.id, action: name, data: {} }, `${title}: ${meta[resource].actions[name].label}`), {});
  return (
    <tr className="hover:bg-sunken/50">
      {cells.map((c, i) => <td key={i} className="px-3 py-3 align-middle first:pl-5">{c}</td>)}
      <td className="py-3 pr-3 pl-2 text-right whitespace-nowrap"><span className="inline-flex items-center gap-1.5">{main.map((k) => <Button key={k} small kind="primary" busy={step.isPending} onClick={() => (k === 'handover' ? acts.start(k) : step.mutate(k))}>{meta[resource].actions[k].label}</Button>)}<IconButton small label={`Open ${title}`} icon={EllipsisVertical} onClick={() => setView(true)} /></span>{acts.dialog}{view && <RecordDrawer resource={resource} id={row.id} onClose={() => setView(false)} />}</td>
    </tr>
  );
}
const Person = ({ name, photo, sub }) => <span className="flex min-w-0 items-center gap-3"><Avatar name={name} photo={photo} size="size-9" /><span className="min-w-0"><span className="block truncate font-medium">{name}</span>{sub && <span className="block truncate text-sm text-soft">{sub}</span>}</span></span>;
const CHIP = ['bg-[#e8f0ff] text-[#3159c9]', 'bg-[#f1e9ff] text-[#7046c9]', 'bg-[#e4f7ee] text-[#1d7a4f]', 'bg-[#fff1df] text-[#b8620f]'];
const Chip = ({ children }) => { const t = String(children ?? ''); const n = [...t].reduce((a, ch) => a + ch.charCodeAt(0), 0); return t ? <span className={cx('inline-block rounded-full px-2.5 py-0.5 text-sm font-medium whitespace-nowrap dark:brightness-90', CHIP[n % CHIP.length])}>{t}</span> : <span className="text-faint">–</span>; };
const clockOf = (at) => (at ? new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).format(new Date(at)).toUpperCase() : null);

export function Gate() {
  const { has, meta, can, me, facilityId } = useSession(); const online = useOnline(); const queue = useQueue(); const [tab, setTab] = useState('visitors'); const [q, setQ] = useState(''); const [form, setForm] = useState(null);
  useEffect(() => { syncQueue(); const t = setInterval(syncQueue, 20_000); window.addEventListener('online', syncQueue); return () => { clearInterval(t); window.removeEventListener('online', syncQueue); }; }, []);
  const people = useApi(has('visitors') && '/options/residents?f_status=active,notice&all=1', { staleTime: 10 * 60_000 }); useEffect(() => { if (people.data) keepDirectory(people.data); }, [people.data]);
  const live = { refetchInterval: 15_000 }; const on = (r) => has(r); const visitors = useApi(on('visitors') && `/r/visitors${qs({ f_status: 'waiting,approved,inside', q, size: 100 })}`, live); const leaves = useApi(on('leaves') && `/r/leaves${qs({ f_status: 'approved,out', q, size: 100 })}`, live); const parcels = useApi(on('parcels') && `/r/parcels${qs({ f_status: 'waiting', q, size: 100 })}`, live);
  const place = me.facilities.find((x) => String(x.id) === facilityId)?.name ?? me.vendor?.name ?? 'the hostel';
  const tabs = [on('visitors') && { value: 'visitors', label: 'Visitors', icon: UsersRound, count: visitors.data?.total, link: '/r/visitors' }, on('leaves') && { value: 'leaves', label: 'Leave passes', icon: Luggage, count: leaves.data?.total, link: '/r/leaves' }, on('parcels') && { value: 'parcels', label: 'Parcels', icon: Package, count: parcels.data?.total, link: '/r/parcels' }].filter(Boolean);
  const current = tabs.find((t) => t.value === tab) ?? tabs[0];
  const big = 'h-12 rounded-2xl px-5 text-[15px]';
  return (
    <>
      <header className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-4">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-text ring-1 ring-brand/15 max-sm:size-12"><DoorOpen className="size-8 max-sm:size-6" /></span>
          <div className="min-w-0"><h1 className="text-[2rem] leading-tight font-bold tracking-tight max-sm:text-2xl">Gate console</h1><p className="mt-0.5 text-soft">Manage visitor entry and exit at {place}</p></div>
        </div>
        <div className="flex flex-wrap gap-2.5 max-sm:grid max-sm:w-full max-sm:grid-cols-2 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2">
          {meta.emergencies?.can.create && <Button kind="danger" icon={Siren} className={cx(big, 'border-bad/30 bg-bad-wash hover:brightness-95')} onClick={() => setForm('emergencies')}>Raise alert</Button>}
          {meta.parcels?.can.create && <Button icon={Package} className={big} onClick={() => setForm('parcels')}>Parcel received</Button>}
          {meta.visitors?.can.create && <Button kind="primary" icon={UserPlus} className={big} onClick={() => setForm('visitors')}>Visitor at the gate</Button>}
        </div>
      </header>
      {!online && <Note tone="warn" className="mb-4" title="You are offline">Keep working. Entries are saved on this device and sent when the connection returns.</Note>}
      {queue.length > 0 && <Card className="mb-4" title={<span className="flex items-center gap-2"><CloudOff className="size-4" aria-hidden />{queue.length} waiting to be sent</span>}><ul className="space-y-2">{queue.map((i) => <li key={i.id} className="flex items-center gap-3"><span className="flex-1">{i.title}, {time(i.at)}{i.error && <span className="block text-sm text-bad">{i.error}</span>}</span>{i.error && <IconButton small label="Remove entry" icon={X} onClick={() => forget(i.id)} />}</li>)}</ul></Card>}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,23rem)_minmax(0,1fr)] min-[1440px]:grid-cols-[minmax(0,27rem)_minmax(0,1fr)]">
        {(can('visitors', 'edit') || can('leave', 'edit')) && <ScanPanel />}
        <div className="min-w-0">
          <div className="mb-3"><SearchBox value={q} onChange={setQ} placeholder="Search name, phone or room" className="sm:w-full" /></div>
          <div className="mb-3 flex items-end justify-between gap-3"><div className="min-w-0 flex-1"><Tabs label="Gate lists" value={current?.value} onChange={setTab} items={tabs} /></div></div>
          {current && <div className="mb-2 flex items-center justify-between gap-3 px-1"><h2 className="text-lg font-semibold">{current.value === 'visitors' ? 'Visitors expected and inside' : current.value === 'leaves' ? 'Going out and due back' : 'Waiting to be collected'}</h2><Link to={current.link} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-text hover:underline">View all<ArrowRight className="size-4" aria-hidden /></Link></div>}
          {current?.value === 'visitors' && <GateTable query={visitors} resource="visitors" empty="No visitors expected or inside" title={(v) => v.name} sub={(v) => `${v.resident_id__label ? `Visiting ${v.resident_id__label}` : v.purpose ?? ''}${v.in_at ? `, in since ${time(v.in_at)}` : v.from_time ? `, expected ${v.from_time}` : ''}`} tag={(v) => (v.overstay ? <Status value="overstay" text="Overstaying" /> : <Status value={v.status} />)}
            columns={[['Name', (v) => <Person name={v.name} photo={v.photo} sub={v.resident_id__label ? `Visiting ${v.resident_id__label}` : v.company} />], ['Purpose', (v) => <Chip>{v.kind === 'service' ? v.purpose : v.relation ?? 'Guest'}</Chip>], ['Check in', (v) => <span className="num whitespace-nowrap">{clockOf(v.in_at) ?? (v.from_time ? `Expected ${v.from_time}` : '–')}</span>], ['Status', (v) => (v.overstay ? <Status value="overstay" text="Overstaying" /> : <Status value={v.status} />)]]} />}
          {current?.value === 'leaves' && <GateTable query={leaves} resource="leaves" empty="No one is going out or due back" title={(l) => l.resident_id__label} sub={(l) => `${l.destination}, until ${new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(l.to_at))}`} tag={(l) => <Status value={l.status} />}
            columns={[['Name', (l) => <Person name={l.resident_id__label} sub={l.room ?? null} />], ['Going to', (l) => <Chip>{l.destination}</Chip>], ['Back by', (l) => <span className="num whitespace-nowrap">{date(l.to_at)}, {clockOf(l.to_at)}</span>], ['Status', (l) => <Status value={l.status} />]]} />}
          {current?.value === 'parcels' && <GateTable query={parcels} resource="parcels" empty="No parcels are waiting" title={(p) => p.resident_id__label} sub={(p) => [p.courier, p.shelf && `shelf ${p.shelf}`, p.tracking].filter(Boolean).join(', ')}
            columns={[['Name', (p) => <Person name={p.resident_id__label} sub={p.tracking} />], ['Courier', (p) => <Chip>{p.courier}</Chip>], ['Received', (p) => <span className="num whitespace-nowrap">{clockOf(p.created_at) ?? '–'}</span>], ['Shelf', (p) => p.shelf ?? '–']]} />}
        </div>
      </div>
      {['visitors', 'parcels'].includes(form) && <GateForm resource={form} onClose={() => setForm(null)} />}
      {form === 'emergencies' && <CreateDialog resource="emergencies" onClose={() => setForm(null)} />}
    </>
  );
}
