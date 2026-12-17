// Sets a hostel's location from the phone's GPS, for the check-in geofence. Shown in any form that has latitude and longitude.
import { useEffect, useRef, useState } from 'react';
import { Crosshair, ExternalLink, MapPin, Settings } from 'lucide-react';
import { Button, cx } from './ui.jsx';
import { canOpenSettings, isNative, openAppSettings, permissionState } from '../lib/native.js';

const fail = (kind, text) => Object.assign(new Error(text), { kind });
const BLOCKED_APP = 'Location is turned off for this app. Tap the button again to allow it, or turn it on in Settings › Apps › Hostel › Permissions › Location.';
const OFF = "The phone's Location is switched off. Turn it on, then try again.";
const WEAK = 'Could not find your location. Move near a window or outside and try again.';

/** Where a browser keeps the switch, since a page cannot ask again once it has been blocked. */
const blockedBrowser = () => (/iPhone|iPad|Macintosh/.test(navigator.userAgent) && !/Chrome|CriOS|Edg/.test(navigator.userAgent)
  ? 'Location is blocked for this site. Allow it in Settings › Safari › Location (or tap "aA" in the address bar › Website Settings › Location), then try again.'
  : 'Location is blocked for this site. Tap the lock or settings icon left of the address, set Location to Allow, then try again.');

/** Asks the browser what it will do, without prompting. 'granted', 'denied', 'prompt', or null if it will not say. */
const browserState = async () => {
  try { return (await navigator.permissions?.query({ name: 'geolocation' }))?.state ?? null; } catch { return null; }
};

/**
 * A fresh, precise reading: never a cached one, since the admin is standing at the spot to record it.
 * In the app this goes through Android, which shows its permission prompt again every time it is still allowed to.
 */
async function here() {
  if (isNative()) {
    const { Geolocation } = await import('@capacitor/geolocation');
    try {
      const p = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 });
      return p.coords;
    } catch (e) {
      const code = String(e?.code ?? ''); const msg = String(e?.message ?? '');
      if (code.endsWith('0003') || (/denied|permission/i.test(msg) && !/enable/i.test(msg))) throw fail('app', BLOCKED_APP);
      if (/000(7|9)$|0017$/.test(code) || /not enabled|turned off|enable location/i.test(msg)) throw fail('off', OFF);
      throw fail('weak', WEAK);
    }
  }
  if (!navigator.geolocation) throw fail('none', 'This device cannot share its location');
  // A blocked site gets no prompt at all, so say where the switch is instead of failing silently.
  if ((await browserState()) === 'denied') throw fail('site', blockedBrowser());
  return new Promise((ok, no) => navigator.geolocation.getCurrentPosition((p) => ok(p.coords),
    (e) => no(e.code === 1 ? fail('site', blockedBrowser()) : fail('weak', WEAK)),
    { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 }));
}
const round = (n) => Math.round(n * 1e6) / 1e6;

export function LocationPicker({ lat, lng, onPick }) {
  const [busy, setBusy] = useState(false); const [note, setNote] = useState(null);
  const set = lat != null && lat !== '' && lng != null && lng !== '';
  const busyRef = useRef(false);
  const pick = async () => {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setNote(null);
    try {
      const c = await here(); onPick(round(c.latitude), round(c.longitude));
      const m = Math.round(c.accuracy);
      setNote({ tone: m > 50 ? 'warn' : 'good', text: m > 50 ? `Located to within ${m} m. For a closer fix, step outside and try again.` : `Located to within ${m} m.` });
    } catch (e) { setNote({ tone: 'bad', kind: e.kind, text: e.message }); }
    busyRef.current = false; setBusy(false);
  };
  const pickRef = useRef(pick); pickRef.current = pick;

  // Once location is turned back on (in Settings, or the browser's site settings), carry on without another tap.
  const blocked = note?.kind === 'app' || note?.kind === 'site' || note?.kind === 'off';
  useEffect(() => {
    if (!blocked) return undefined;
    let gone = false; let status = null;
    const retry = async () => {
      if (gone || document.visibilityState !== 'visible') return;
      const s = isNative() ? await permissionState('location') : await browserState();
      if (!gone && s === 'granted') pickRef.current();
    };
    document.addEventListener('visibilitychange', retry);
    if (!isNative()) navigator.permissions?.query({ name: 'geolocation' }).then((p) => { if (gone) return; status = p; p.onchange = retry; }).catch(() => {});
    return () => { gone = true; document.removeEventListener('visibilitychange', retry); if (status) status.onchange = null; };
  }, [blocked]);

  const settings = blocked && note.kind !== 'site' && canOpenSettings();
  return (
    <section aria-label="Hostel location" className="mt-4 rounded-2xl border border-line bg-sunken/50 p-4">
      <div className="flex items-start gap-3">
        <span className={cx('grid size-10 shrink-0 place-items-center rounded-xl', set ? 'bg-good-wash text-good' : 'bg-warn-wash text-warn')}><MapPin className="size-5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-semibold">{set ? 'Hostel location is set' : 'Hostel location is not set'}</h3>
          <p className="text-sm text-soft">{set ? <span className="num">{Number(lat).toFixed(5)}, {Number(lng).toFixed(5)}</span> : 'Residents cannot check in from the app until it is set.'}</p>
          {set && <a className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-brand-text" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${lat},${lng}`}>Check on the map<ExternalLink className="size-3.5" aria-hidden /></a>}
        </div>
      </div>
      <Button className="mt-3 w-full" icon={Crosshair} busy={busy} onClick={pick}>{blocked ? 'Allow location and try again' : set ? 'Update to my current location' : 'Use my current location'}</Button>
      {note && <p role="status" className={cx('mt-2 text-sm', note.tone === 'bad' ? 'text-bad' : note.tone === 'warn' ? 'text-warn' : 'text-good')}>{note.text}</p>}
      {settings && <Button small className="mt-2 w-full" icon={Settings} onClick={() => openAppSettings(note.kind === 'off' ? 'location' : 'app')}>{note.kind === 'off' ? 'Open Location settings' : 'Open app settings'}</Button>}
      <p className="mt-2 text-[13px] text-faint">Stand at the hostel, ideally at the main gate, and tap the button. Attendance and gate check-in from the app work only within the check-in radius of this point (200 m unless changed in Rules › Attendance).</p>
    </section>
  );
}
