// First run in the Android app: asks for the permissions this person needs, one screen, with the reason for each.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, Camera, Check, MapPin } from 'lucide-react';
import { askPermission, createChannels, finishSetup, haptic, permissionState, permissionsFor, useBackClose } from '../lib/native.js';
import { Button, IconTile, cx } from './ui.jsx';

const WHY = {
  notifications: { icon: Bell, title: 'Notifications', text: 'Leave approvals, payments, notices and SOS alerts on your phone.' },
  camera: { icon: Camera, title: 'Camera', text: 'Scan gate passes and add photos to complaints and your profile.' },
  location: { icon: MapPin, title: 'Location', text: 'Check in for roll call from inside the hostel. Used only when you check in.' },
};

export function AppSetup({ me, onDone }) {
  const keys = permissionsFor(me); const [state, setState] = useState({}); const [busy, setBusy] = useState(false);
  useEffect(() => { Promise.all(keys.map(async (k) => [k, await permissionState(k)])).then((s) => setState(Object.fromEntries(s))); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const done = () => { finishSetup(); createChannels(); onDone(); };
  useBackClose(true, done);
  const ask = async (k) => { const s = await askPermission(k); setState((o) => ({ ...o, [k]: s })); if (s === 'granted') haptic(); return s; };
  const allowAll = async () => {
    setBusy(true);
    for (const k of keys) if (state[k] !== 'granted') await ask(k); // Android shows one prompt at a time
    setBusy(false); haptic('success'); done();
  };
  const first = me.user?.name?.split(' ')[0];
  return createPortal(
    <div className="setup fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-page pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]" role="dialog" aria-modal="true" aria-labelledby="setup-title">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-6 pt-10 pb-6">
        <img src="/icon.svg" alt="" className="size-16 rounded-2xl shadow-pop" />
        <h1 id="setup-title" className="mt-7 text-[1.75rem] leading-tight">{first ? `Welcome, ${first}` : 'Welcome'}</h1>
        <p className="mt-2 text-soft">Allow these so the app can keep you updated and work at the gate. You can change them later in your phone's Settings.</p>
        <ul className="mt-8 space-y-3">
          {keys.map((k) => { const w = WHY[k]; const s = state[k]; return (
            <li key={k} className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 shadow-low">
              <IconTile icon={w.icon} tone={s === 'granted' ? 'good' : 'brand'} />
              <div className="min-w-0 flex-1"><p className="font-semibold">{w.title}</p><p className="text-sm text-soft">{s === 'denied' ? 'Turned off. Allow it in Settings › Apps › Hostel › Permissions.' : w.text}</p></div>
              {s === 'granted' ? <span className="grid size-8 shrink-0 place-items-center rounded-full bg-good-wash text-good" aria-label="Allowed"><Check className="size-4.5" /></span>
                : <Button small kind={s === 'denied' ? 'plain' : 'primary'} className="shrink-0" disabled={busy} onClick={() => ask(k)}>{s === 'denied' ? 'Retry' : 'Allow'}</Button>}
            </li>
          ); })}
        </ul>
        <div className="mt-auto space-y-2 pt-10">
          <Button kind="primary" className={cx('h-12 w-full text-base')} busy={busy} onClick={keys.every((k) => state[k] === 'granted') ? done : allowAll}>{keys.every((k) => state[k] === 'granted') ? 'Continue' : 'Allow and continue'}</Button>
          <button type="button" className="h-11 w-full font-semibold text-soft" onClick={done}>Not now</button>
        </div>
      </div>
    </div>, document.body);
}
