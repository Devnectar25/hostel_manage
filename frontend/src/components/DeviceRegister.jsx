// Staff register a resident's face at the hostel's face device: consent, then the resident looks at the device. No camera of this computer or phone is used.
import { useEffect, useState } from 'react';
import { CircleCheck, CircleX, RefreshCw, ScanFace, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, refresh, useApi } from '../lib/api.js';
import { holdLive } from '../lib/live.js';
import { haptic } from '../lib/native.js';
import { Button, Dialog, Note, cx } from './ui.jsx';

const Big = ({ icon: Icon, tone, title, pulse, children }) => <div className="py-6 text-center" role="status"><Icon className={cx('mx-auto size-16', tone, pulse && 'animate-pulse')} aria-hidden /><p className="mt-3 text-xl font-semibold">{title}</p><p className="mt-1 text-soft">{children}</p></div>;

export function DeviceRegister({ resident, onClose: close }) {
  useEffect(() => holdLive(), []); // the list behind must not reload while this is open
  const [consent, setConsent] = useState(false); const [user, setUser] = useState(''); const [started, setStarted] = useState(false); const [sending, setSending] = useState(false); const [error, setError] = useState(null);
  const query = useApi(`/device-bridge/register/${resident.id}`, { refetchInterval: 1500, placeholderData: undefined, retry: false }); const d = query.data;
  const stage = !started ? 'consent' : ['done', 'failed'].includes(d?.stage) ? d.stage : 'waiting';
  useEffect(() => { if (stage === 'done') haptic('success'); if (stage === 'failed') haptic('error'); }, [stage]);
  const start = async () => {
    setSending(true); setError(null);
    try { await api.post('/device-bridge/register', { resident_id: resident.id, consent: true, ...(user ? { user: Number(user) } : {}) }); await query.refetch(); setStarted(true); } catch (e) { haptic('error'); setError(e.message); }
    setSending(false);
  };
  const onClose = () => { if (stage === 'waiting') api.post(`/device-bridge/register/${resident.id}/cancel`, {}).catch(() => {}); if (stage === 'done') refresh(); close(); };
  const offline = d && d.state !== 'connected'; const unlinked = d?.unlinked ?? [];
  return (
    <Dialog title={`Register face: ${resident.name}`} onClose={onClose} footer={
      stage === 'consent' ? <><Button onClick={onClose}>Cancel</Button><Button kind="primary" icon={ScanFace} busy={sending} disabled={!consent || !d || offline} onClick={start}>{user ? 'Link this face' : 'Start on the device'}</Button></>
        : stage === 'failed' ? <><Button onClick={onClose}>Close</Button><Button kind="primary" icon={RefreshCw} onClick={() => { setStarted(false); setError(null); }}>Try again</Button></>
          : <Button kind={stage === 'done' ? 'primary' : undefined} onClick={onClose}>{stage === 'done' ? 'Done' : 'Cancel'}</Button>}>
      {stage === 'consent' && (
        <div className="space-y-4">
          {query.isError ? <Note tone="bad">{query.error.message}</Note> : offline && <Note tone="warn" title="The face device is not connected" action={<Button as={Link} to="/attendance/device" small>Connect device</Button>}>Connect it first. This window updates on its own.</Note>}
          {error && <Note tone="bad"><span role="alert">{error}</span></Note>}
          <Note tone="info" title="How face data is kept">The face is read by the hostel&apos;s face device and stays on it. The device also keeps the resident&apos;s name and number. This app keeps only the number. It is used only for attendance and the gate, and it is deleted when they leave or ask for it.</Note>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line-strong p-3.5">
            <input type="checkbox" className="mt-1 size-5 shrink-0 accent-(--brand)" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span><span className="flex items-center gap-1.5 font-medium"><ShieldCheck className="size-4 text-good" aria-hidden />{resident.name} is here in person and agrees</span><span className="text-sm text-soft">I have checked who they are and explained how their face data is used.</span></span>
          </label>
          {unlinked.length > 0 && (
            <label className="block"><span className="mb-1 block text-sm font-medium">Is their face already on the device?</span>
              <select className="input" value={user} onChange={(e) => setUser(e.target.value)}><option value="">No, register it now</option>{unlinked.map((u) => <option key={u} value={u}>Yes, they are user {u} on the device</option>)}</select>
              <span className="mt-1 block text-sm text-faint">Choose a number only if you are sure it is theirs. The device shows it after a scan.</span></label>
          )}
        </div>
      )}
      {stage === 'waiting' && <Big icon={ScanFace} tone="text-brand-text" pulse title={d?.stage === 'waiting' ? 'Look at the face device' : 'Opening the face screen on the device'}>{d?.stage === 'waiting' ? `${resident.name} should stand in front of the device now and follow what it shows. This takes up to a minute.` : 'This takes a few seconds.'}</Big>}
      {stage === 'done' && <Big icon={CircleCheck} tone="text-good" title="Face registered">{resident.name} can now scan at the device for attendance and the gate. {d.name === 'saved' ? `The device has their name and number (${d.user}).` : d.name === 'not saved' ? `Their number on it is ${d.user}. The device did not take their name, so add it in the device’s own menu.` : `Their number on it is ${d.user}.`}</Big>}
      {stage === 'failed' && <Big icon={CircleX} tone="text-bad" title="Not registered">{d.message ?? 'The device did not finish. Try again.'}</Big>}
    </Dialog>
  );
}
