// Staff management of face check-in: who is registered, registration and updates, history and failed checks.
import { useState } from 'react';
import { Check, History, IdCard, MoreHorizontal, RefreshCw, ScanFace, Search, Trash2 } from 'lucide-react';
import { DeviceRegister } from '../components/DeviceRegister.jsx';
import { FaceRegister } from '../components/FaceRegister.jsx';
import { Avatar, Badge, Button, Card, Dialog, Empty, Load, Menu, MenuItem, Note, PAGE_SIZE, PageHeader, Pager, PlainTable, RoomTag, Segmented, Stat, Stats, Tabs, cx } from '../components/ui.jsx';
import { api, refresh, useAct, useApi } from '../lib/api.js';
import { ago, dateTime, humanize } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';

const pct = (v) => (v == null ? '–' : `${Math.round(v * 100)}%`);
const ACTION = { register: 'Registered', 'reregister-add': 'Samples added', 'reregister-replace': 'Samples replaced', verify: 'Check-in check', delete: 'Deleted' };

function HistoryDialog({ id, onClose }) {
  const query = useApi(`/face/profile/${id}`);
  return (
    <Dialog side title="Face ID history" onClose={onClose}>
      <Load query={query}>{(p) => (
        <div className="space-y-5">
          <div><p className="text-lg font-semibold">{p.resident.name}</p>
            {p.device && <p className="text-soft">{p.device.face ? 'Registered at the face device' : 'Linked to the face device, which has no face for them'} as user {p.device.user}.</p>}{p.registered ? <p className="text-soft">Registered {dateTime(p.profile.registered_at)}{p.profile.registered_by ? ` by ${p.profile.registered_by}` : ''}. Consent recorded {dateTime(p.profile.consent_at)}.</p> : !p.device && <p className="text-soft">No face registered.</p>}
            {p.locked && <Note tone="warn" className="mt-3" title="Face check is locked">Too many failed checks in the last 15 minutes. Mark this resident in person, or update their face if their appearance has changed.</Note>}
          </div>
          {p.samples.length > 0 && <Card title="Samples" flush><PlainTable columns={[{ key: 'kind', label: 'Sample', show: (r) => SAMPLE_NAME[r.kind] ?? humanize(r.kind) }, { key: 'status', label: 'Status', show: (r) => <Badge tone={r.status === 'active' ? 'good' : 'plain'}>{humanize(r.status)}</Badge> }, { key: 'created_at', label: 'Added', show: (r) => dateTime(r.created_at) }]} rows={p.samples} /></Card>}
          <Card title="History" flush>
            <PlainTable empty="Nothing yet" columns={[{ key: 'at', label: 'When', show: (r) => dateTime(r.at) }, { key: 'action', label: 'What', show: (r) => <span>{ACTION[r.action] ?? humanize(r.action)} <Badge tone={['verified', 'registered'].includes(r.status) ? 'good' : r.status === 'rejected' ? 'bad' : 'plain'}>{humanize(r.status)}</Badge>{r.reason && <span className="block text-sm text-soft">{r.reason}</span>}</span> }, { key: 'similarity', label: 'Match', show: (r) => pct(r.similarity) }, { key: 'user_name', label: 'By' }]} rows={p.history} />
          </Card>
        </div>
      )}</Load>
    </Dialog>
  );
}

function Residents() {
  const { can } = useSession(); const manage = can('attendance', 'approve'); const [q, setQ] = useState(''); const [show, setShow] = useState('all'); const [page, setPage] = useState(1);
  const query = useApi(`/face/residents${q ? `?q=${encodeURIComponent(q)}` : ''}`);
  const [register, setRegister] = useState(null); const [history, setHistory] = useState(null); const [remove, setRemove] = useState(null); const [why, setWhy] = useState('');
  const del = useAct(() => api.del(`/face/profile/${remove.id}`, { reason: why }), { onDone: () => { setRemove(null); setWhy(''); } });
  const name = useAct((id) => api.post(`/device-bridge/register/${id}/name`, {}));
  return (
    <Load query={query}>{(d) => (
      <>
        <Stats>
          <Stat label="Registered" value={`${d.registered} of ${d.total}`} part={d.total ? d.registered / d.total : 0} />
          <Stat label="Failed checks, 7 days" value={d.rows.reduce((n, r) => n + Number(r.failed_7d), 0)} tone={d.rows.some((r) => r.failed_7d > 0) ? 'warn' : undefined} />
        </Stats>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-72"><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" aria-hidden /><input type="search" className="input pl-9" placeholder="Search residents" aria-label="Search residents" defaultValue={q} onChange={(e) => { setQ(e.target.value.trim()); setPage(1); }} /></div>
          <div className="w-full sm:w-auto"><Segmented full label="Show" value={show} onChange={(v) => { setShow(v); setPage(1); }} options={[{ value: 'all', label: 'All' }, { value: 'todo', label: `Not registered (${d.total - d.registered})` }, { value: 'done', label: 'Registered' }]} /></div>
        </div>
        {(() => {
          const all = d.rows.filter((r) => (show === 'todo' ? !r.registered : show === 'done' ? r.registered : true)); const pages = Math.max(Math.ceil(all.length / PAGE_SIZE), 1); const at = Math.min(page, pages); const rows = all.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE);
          return (
            <Card flush>
              {rows.length ? <ul className="divide-y divide-line">{rows.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="relative shrink-0"><Avatar name={r.name} photo={r.photo} size="size-11" /><span aria-hidden className={cx('absolute -right-0.5 -bottom-0.5 grid size-4.5 place-items-center rounded-full ring-2 ring-surface', r.registered ? 'bg-good text-white' : 'bg-line-strong')}>{r.registered && <Check className="size-3" strokeWidth={3} />}</span></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{r.name}</p>
                    <p className="mt-0.5 flex min-w-0 items-center gap-2 text-sm text-soft">{r.room && <span className="shrink-0"><RoomTag>{r.room}</RoomTag></span>}<span className="min-w-0 truncate">{r.registered && r.at_device ? <><span className="font-medium text-good">Registered</span> · device user {r.device_user}</> : r.registered ? <><span className="font-medium text-good">Registered</span> · {r.samples} samples · checked {r.last_verified ? ago(r.last_verified) : 'never'}</> : <span className="sm:hidden" />}{!r.registered && <span className="max-sm:hidden">Not registered</span>}{r.failed_7d > 0 && <span className="text-bad"> · {r.failed_7d} failed this week</span>}</span></p>
                  </div>
                  {r.registered ? (
                    <Menu label={`Options for ${r.name}`} button={(p) => <button type="button" {...p} className="grid size-10 shrink-0 place-items-center rounded-full text-soft hover:bg-sunken active:bg-sunken"><MoreHorizontal className="size-5" aria-hidden /></button>}>
                      {manage && !r.at_device && <MenuItem icon={RefreshCw} onClick={() => setRegister({ ...r, update: true })}>Update face</MenuItem>}
                      {manage && r.at_device && <MenuItem icon={IdCard} onClick={() => name.mutate(r.id)}>Save name on device</MenuItem>}
                      <MenuItem icon={History} onClick={() => setHistory(r.id)}>History</MenuItem>
                      {manage && <MenuItem icon={Trash2} onClick={() => setRemove(r)}>Delete face data</MenuItem>}
                    </Menu>
                  ) : manage && <Button small kind="primary" icon={ScanFace} className="shrink-0" onClick={() => setRegister(r)}>Register</Button>}
                </li>
              ))}</ul> : <Empty icon={ScanFace} title={show === 'todo' ? 'Everyone is registered' : 'No residents found'} />}
              <Pager page={at} size={PAGE_SIZE} total={all.length} onPage={(n) => { setPage(n); window.scrollTo({ top: 0 }); }} />
            </Card>
          );
        })()}
        {register?.at_device && <DeviceRegister resident={register} onClose={() => setRegister(null)} />}
        {register && !register.at_device && <FaceRegister resident={register} update={register.update} onClose={() => setRegister(null)} onDone={refresh} />}
        {history && <HistoryDialog id={history} onClose={() => setHistory(null)} />}
        {remove && (
          <Dialog title={`Delete face data: ${remove.name}`} onClose={() => setRemove(null)} footer={<><Button onClick={() => setRemove(null)}>Cancel</Button><Button kind="danger-solid" busy={del.isPending} disabled={why.trim().length < 5} onClick={() => del.mutate()}>Delete</Button></>}>
            <p className="mb-3 text-soft">{remove.at_device ? 'Their face is deleted from the face device, and their scans stop counting.' : 'Their face templates are deleted now.'} The record of past checks stays, without any face data. They will need to be registered again to use face check-in.</p>
            <label className="block"><span className="mb-1.5 block font-medium">Reason</span><input className="input" value={why} onChange={(e) => setWhy(e.target.value)} maxLength={200} /></label>
          </Dialog>
        )}
      </>
    )}</Load>
  );
}

function Failures() {
  const query = useApi('/face/logs?status=rejected');
  return (
    <Load query={query}>{(d) => (
      <Card flush>
        <PlainTable paged empty="No failed checks" columns={[
          { key: 'at', label: 'When', show: (r) => dateTime(r.at) }, { key: 'name', label: 'Resident' },
          { key: 'action', label: 'Check', show: (r) => ACTION[r.action] ?? humanize(r.action) }, { key: 'reason', label: 'Why it failed' },
          { key: 'similarity', label: 'Match', show: (r) => pct(r.similarity) }, { key: 'liveness', label: 'Liveness', show: (r) => pct(r.liveness) },
        ]} rows={d.rows} />
      </Card>
    )}</Load>
  );
}

/** Older registrations also have side samples. */
const SAMPLE_NAME = { front: 'Straight 1', front2: 'Straight 2', front3: 'Straight 3', left: 'Turned left', right: 'Turned right' };

export function FaceAdmin() {
  const [tab, setTab] = useState('residents');
  return (
    <>
      <PageHeader title="Face ID" about="Register residents' faces for attendance and the gate." />
      <Note className="mb-5" title="Hostels with a face device">The resident looks at the device to register, and scans there for attendance and the gate. No phone or laptop camera is used. In other hostels, faces are registered with a camera and checked in the app, if “Face check for app check-in” is on under Settings › Rules › Attendance.</Note>
      <div className={cx('mb-4')}><Tabs label="Face ID" value={tab} onChange={setTab} items={[{ value: 'residents', label: 'Residents' }, { value: 'failures', label: 'Failed checks' }]} /></div>
      {tab === 'residents' ? <Residents /> : <Failures />}
    </>
  );
}
