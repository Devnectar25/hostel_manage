// Gate console: large targets, works on a phone, keeps going without internet.
import { useEffect, useMemo, useState } from 'react';
import { Camera, CloudOff, LogIn, LogOut, Package, Siren, UserPlus, X } from 'lucide-react';
import { CreateDialog, RecordDrawer, formFields, useActions } from '../components/Record.jsx';
import { FormDialog } from '../components/Form.jsx';
import { Scanner } from '../components/Scanner.jsx';
import { SearchBox } from '../components/ResourceList.jsx';
import { Avatar, Button, Card, Empty, IconButton, Load, Note, PageHeader, RoomTag, Status, Tabs } from '../components/ui.jsx';
import { ApiError, api, qs, useAct, useApi } from '../lib/api.js';
import { time } from '../lib/format.js';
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
      <Card title="Check a pass">
        {camera && <div className="mb-4"><Scanner onCode={go} /></div>}
        <form className="flex flex-wrap gap-x-2 gap-y-3" onSubmit={(e) => { e.preventDefault(); if (code.trim()) go(code); }}>
          <Button className="w-full" kind={camera ? 'plain' : 'primary'} icon={camera ? X : Camera} onClick={() => setCamera(!camera)}>{camera ? 'Stop camera' : 'Scan pass'}</Button>
          <input className="input w-auto min-w-40 flex-1" aria-label="Pass code" placeholder="Or type it, like VS-7K2M4Q" value={code} onChange={(e) => setCode(e.target.value)} /><Button type="submit" busy={scan.isPending} disabled={!code.trim()}>Check</Button>
        </form>
      </Card>
      {result && <ScanResult key={result.code} result={result} onDone={() => setResult(null)} />}
    </div>
  );
}

function Row({ resource, row, title, sub, tag, children }) {
  const acts = useActions(resource, row); const { meta } = useSession(); const [view, setView] = useState(false); const main = acts.list.filter((k) => [...(STEP[resource] ?? []), 'handover'].includes(k));
  const step = useAct((name) => sendOrQueue(() => api.post(`/r/${resource}/${row.id}/${name}`, {}), { op: 'action', resource, record: row.id, action: name, data: {} }, `${title}: ${meta[resource].actions[name].label}`), {});
  return <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"><button type="button" onClick={() => setView(true)} className="min-w-40 flex-1 text-left"><span className="block font-medium hover:text-brand-text">{title}</span><span className="text-sm text-soft">{sub}</span></button>{tag}{children}{main.map((k) => <Button key={k} kind="primary" busy={step.isPending} onClick={() => (k === 'handover' ? acts.start(k) : step.mutate(k))}>{meta[resource].actions[k].label}</Button>)}{acts.dialog}{view && <RecordDrawer resource={resource} id={row.id} onClose={() => setView(false)} />}</li>;
}
const List = ({ query, children, empty }) => <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-low"><Load query={query}>{(d) => (d.rows.length ? <ul className="divide-y divide-line">{d.rows.map(children)}</ul> : <Empty title={empty} />)}</Load></section>;

/** Walk-in and parcel forms that also work offline. */
function GateForm({ resource, onClose, initial }) {
  const { meta } = useSession(); const m = meta[resource]; const fields = useMemo(() => Object.fromEntries(Object.entries(formFields(m)).map(([k, x]) => [k, x.type === 'file' ? { ...x, offline: true } : x])), [m]);
  return <FormDialog title={resource === 'visitors' ? 'Visitor at the gate' : 'Parcel received'} fields={fields} initial={initial} scope="facility" submit="Save" onClose={onClose} onSubmit={async (data) => { const r = await sendOrQueue(async () => api.post(`/r/${resource}`, await sendPhotos(data)), { op: 'create', resource, data }, resource === 'visitors' ? `Visitor ${data.name}` : `Parcel from ${data.courier}`); toast(r.message ?? (resource === 'visitors' && r.status === 'waiting' ? 'Saved. The resident has been asked to allow entry.' : 'Saved')); onClose(); syncQueue(); }} />;
}

export function Gate() {
  const { has, meta, can } = useSession(); const online = useOnline(); const queue = useQueue(); const [tab, setTab] = useState('visitors'); const [q, setQ] = useState(''); const [form, setForm] = useState(null);
  useEffect(() => { syncQueue(); const t = setInterval(syncQueue, 20_000); window.addEventListener('online', syncQueue); return () => { clearInterval(t); window.removeEventListener('online', syncQueue); }; }, []);
  const people = useApi(has('visitors') && '/options/residents?f_status=active,notice&all=1', { staleTime: 10 * 60_000 }); useEffect(() => { if (people.data) keepDirectory(people.data); }, [people.data]);
  const live = { refetchInterval: 15_000 }; const on = (r) => has(r); const visitors = useApi(on('visitors') && `/r/visitors${qs({ f_status: 'waiting,approved,inside', q, size: 100 })}`, live); const leaves = useApi(on('leaves') && `/r/leaves${qs({ f_status: 'approved,out', q, size: 100 })}`, live); const parcels = useApi(on('parcels') && `/r/parcels${qs({ f_status: 'waiting', q, size: 100 })}`, live);
  return (
    <>
      <PageHeader title="Gate console">
        {meta.emergencies?.can.create && <Button kind="danger" icon={Siren} onClick={() => setForm('emergencies')}>Raise alert</Button>}
        {meta.parcels?.can.create && <Button icon={Package} onClick={() => setForm('parcels')}>Parcel received</Button>}
        {meta.visitors?.can.create && <Button kind="primary" icon={UserPlus} onClick={() => setForm('visitors')}>Visitor at the gate</Button>}
      </PageHeader>
      {!online && <Note tone="warn" className="mb-4" title="You are offline">Keep working. Entries are saved on this device and sent when the connection returns.</Note>}
      {queue.length > 0 && <Card className="mb-4" title={<span className="flex items-center gap-2"><CloudOff className="size-4" aria-hidden />{queue.length} waiting to be sent</span>}><ul className="space-y-2">{queue.map((i) => <li key={i.id} className="flex items-center gap-3"><span className="flex-1">{i.title}, {time(i.at)}{i.error && <span className="block text-sm text-bad">{i.error}</span>}</span>{i.error && <IconButton small label="Remove entry" icon={X} onClick={() => forget(i.id)} />}</li>)}</ul></Card>}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        {(can('visitors', 'edit') || can('leave', 'edit')) && <ScanPanel />}
        <div className="min-w-0">
          <div className="mb-3"><SearchBox value={q} onChange={setQ} placeholder="Search name, phone or room" /></div>
          <Tabs label="Gate lists" value={tab} onChange={setTab} items={[on('visitors') && { value: 'visitors', label: 'Visitors', count: visitors.data?.total }, on('leaves') && { value: 'leaves', label: 'Leave passes', count: leaves.data?.total }, on('parcels') && { value: 'parcels', label: 'Parcels', count: parcels.data?.total }].filter(Boolean)} />
          {tab === 'visitors' && <List query={visitors} empty="No visitors expected or inside">{(v) => <Row key={v.id} resource="visitors" row={v} title={v.name} sub={`${v.resident_id__label ? `Visiting ${v.resident_id__label}` : v.purpose ?? ''}${v.in_at ? `, in since ${time(v.in_at)}` : v.from_time ? `, expected ${v.from_time}` : ''}`} tag={v.overstay ? <Status value="overstay" text="Overstaying" /> : <Status value={v.status} />} />}</List>}
          {tab === 'leaves' && <List query={leaves} empty="No one is going out or due back">{(l) => <Row key={l.id} resource="leaves" row={l} title={l.resident_id__label} sub={`${l.destination}, until ${new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(l.to_at))}`} tag={<Status value={l.status} />} />}</List>}
          {tab === 'parcels' && <List query={parcels} empty="No parcels are waiting">{(p) => <Row key={p.id} resource="parcels" row={p} title={p.resident_id__label} sub={[p.courier, p.shelf && `shelf ${p.shelf}`, p.tracking].filter(Boolean).join(', ')} />}</List>}
        </div>
      </div>
      {['visitors', 'parcels'].includes(form) && <GateForm resource={form} onClose={() => setForm(null)} />}
      {form === 'emergencies' && <CreateDialog resource="emergencies" onClose={() => setForm(null)} />}
    </>
  );
}
