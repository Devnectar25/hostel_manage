// Scanning at the hostel's face device: the window that waits for a scan, and the result shown after every scan.
import { useEffect, useRef, useState } from 'react';
import { CircleCheck, CircleX, Clock, RefreshCw, ScanFace } from 'lucide-react';
import { api, refresh, useApi } from '../lib/api.js';
import { time } from '../lib/format.js';
import { holdLive } from '../lib/live.js';
import { haptic } from '../lib/native.js';
import { Badge, Button, Dialog, cx } from './ui.jsx';

const WAIT = 120_000;
const READY = { ready: ['good', 'Ready to scan'], offline: ['bad', 'Not connected'], not_linked: ['warn', 'Not set up for you'] }; // unknown: no label
// Shared by the window and the notice, so a scan is shown once.
let shown = null; let windows = 0;

/** What a scan did, in words. `scan` comes from GET /my/scan. */
function wording(scan) {
  const at = time(scan.at);
  switch (scan.result) {
    case 'checked in': return { icon: CircleCheck, tone: 'text-good', title: 'Check-in done', text: `Welcome back. Your face scan was saved at ${at}.` };
    case 'checked out': return { icon: CircleCheck, tone: 'text-good', title: 'Check-out done', text: `Stay safe. Your face scan was saved at ${at}.` };
    case 'present': case 'late': return { icon: CircleCheck, tone: 'text-good', title: 'Attendance done', text: `You are marked ${scan.result}${scan.call ? ` for ${scan.call}` : ''}. Your face scan was saved at ${at}.` };
    case 'already recorded': return { icon: Clock, tone: 'text-warn', title: 'Already scanned', text: 'Your last scan was less than a minute ago, so this one was not counted. Wait one minute to scan again.' };
    default: return { icon: CircleX, tone: 'text-bad', title: 'Scan not saved', text: scan.message ?? 'Ask the warden to help you.' };
  }
}
function Result({ icon: Icon, tone, title, text, pulse }) {
  return <div className="py-6 text-center" role="status"><Icon className={cx('mx-auto size-16', tone, pulse && 'animate-pulse')} aria-hidden /><p className="mt-3 text-xl font-semibold">{title}</p><p className="mt-1 text-soft">{text}</p></div>;
}

/** `asked` is 'in' or 'out'. `devices` are the hostel's face devices, kept up to date while waiting. */
export function DeviceGate({ going: asked, devices: atFirst, onClose: close }) {
  useEffect(() => { windows += 1; const release = holdLive(); return () => { windows -= 1; release(); }; }, []); // the card holding this dialog must not change while it is open
  const [state, setState] = useState('waiting'); const [scan, setScan] = useState(null); const [going, setGoing] = useState(asked); const [devices, setDevices] = useState(atFirst); const [run, setRun] = useState(0);
  const from = useRef(null); // where the resident was when this opened: the page behind it may be out of date
  useEffect(() => {
    let timer; let gone = false; let finished = false; const until = Date.now() + WAIT; setState('waiting');
    const look = async () => {
      const h = await api.get('/my/scan').catch(() => null); if (gone) return;
      if (h) {
        setDevices(h.devices); const opened = from.current === null;
        // A scan made just before opening this counts as well.
        const fresh = h.scan && h.scan.at > (shown ?? '') && (!opened || h.scan.age <= 20); if (h.scan && h.scan.at > (shown ?? '')) shown = h.scan.at;
        if (opened) { from.current = h.inside; if (!fresh) setGoing(h.inside ? 'out' : 'in'); }
        const moved = h.inside !== from.current;
        if (fresh) { setScan(h.scan); haptic(h.scan.result === 'error' ? 'error' : 'success'); }
        if (moved || (fresh && ['checked in', 'checked out'].includes(h.scan.result))) { if (!fresh) setScan({ result: h.inside ? 'checked in' : 'checked out', at: new Date().toISOString() }); from.current = h.inside; finished = true; setState('done'); }
      }
      // Left open, it goes on showing later scans.
      if (!finished && Date.now() > until) setState('late'); else timer = setTimeout(look, finished ? 4000 : 2000);
    };
    look(); return () => { gone = true; clearTimeout(timer); };
  }, [run]);
  // Scanning only helps when a device is ready, or when this server cannot tell.
  const none = !devices.some((d) => ['ready', 'unknown'].includes(d.state)); const unlinked = none && devices.some((d) => d.state === 'not_linked'); const word = going === 'out' ? 'out' : 'in'; const onClose = () => { refresh(); close(); };
  const said = scan && wording(scan); const present = ['present', 'late'].includes(scan?.result);
  return (
    <Dialog title={state === 'done' ? 'Face scan' : `Check ${word} at the device`} onClose={onClose} footer={<>
      {state === 'late' && <Button icon={RefreshCw} onClick={() => { setScan(null); setRun((n) => n + 1); }}>Try again</Button>}
      <Button kind={state === 'waiting' && !scan ? undefined : 'primary'} onClick={onClose}>{state === 'done' || present ? 'Done' : state === 'late' || scan ? 'Close' : 'Cancel'}</Button></>}>
      {said ? <Result {...said} text={present && state !== 'done' ? `${said.text} To check out, wait one minute and scan again.` : present ? `${said.text} You are checked in.` : said.text} />
        : state === 'late' ? <Result icon={CircleX} tone="text-bad" title="No scan received" text="Check that the device showed your name, then try again. If it did, ask the warden." />
          : none ? <Result icon={ScanFace} tone="text-faint" title={unlinked ? 'Your face is not set up on the device' : 'The device is not connected'} text={unlinked ? 'Ask the warden to register your face at the device.' : 'Ask the warden to connect it. This screen updates on its own.'} />
            : <Result icon={ScanFace} tone="text-brand-text" pulse title="Scan your face at the device" text="Look at the face device at the hostel. This screen updates on its own." />}
      {state !== 'done' && !scan && devices.length > 0 && (
        <section aria-label="Face devices" className="pb-2">
          <h3 className="mb-2 text-sm font-medium text-soft">{devices.length > 1 ? 'Face devices at your hostel' : 'Face device at your hostel'}</h3>
          <ul className="divide-y divide-line rounded-xl border border-line">{devices.map((d) => <li key={d.id} className="flex items-center gap-3 px-4 py-3"><ScanFace className="size-5 shrink-0 text-soft" aria-hidden /><span className="min-w-0 flex-1 truncate font-medium">{d.name}</span>{READY[d.state] && <Badge tone={READY[d.state][0]}>{READY[d.state][1]}</Badge>}</li>)}</ul>
        </section>
      )}
    </Dialog>
  );
}

/** Shows the result of a scan on any page of the resident's app, without opening the window first. Asks often only while a device is ready for this resident. */
export function ScanNotice() {
  const { data } = useApi('/my/scan', { refetchInterval: (q) => (q.state.data?.devices.some((d) => d.state === 'ready') ? 4000 : q.state.data?.devices.length ? 30_000 : false) }); const [scan, setScan] = useState(null); const at = data?.scan?.at;
  useEffect(() => {
    if (!data) return; const last = shown; if (last !== null && !(at > last)) return; shown = at ?? '';
    if (last === null || windows || data.scan.age > 300) return; // the first answer only says where to start from
    setScan(data.scan); haptic(data.scan.result === 'error' ? 'error' : 'success'); refresh();
  }, [data, at]);
  useEffect(() => () => { shown = null; }, []); // the next person to sign in starts afresh
  useEffect(() => { if (!scan) return undefined; const t = setTimeout(() => setScan(null), 15_000); return () => clearTimeout(t); }, [scan]);
  return scan && <Dialog title="Face scan" onClose={() => setScan(null)} footer={<Button kind="primary" onClick={() => setScan(null)}>Done</Button>}><Result {...wording(scan)} /></Dialog>;
}
