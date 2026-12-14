// Sets a hostel's location from the phone's GPS, for the check-in geofence. Shown in any form that has latitude and longitude.
import { useState } from 'react';
import { Crosshair, ExternalLink, MapPin } from 'lucide-react';
import { Button, cx } from './ui.jsx';

/** A fresh, precise reading: never a cached one, since the admin is standing at the spot to record it. */
const here = () => new Promise((ok, fail) => {
  if (!navigator.geolocation) { fail(new Error('This device cannot share its location')); return; }
  navigator.geolocation.getCurrentPosition((p) => ok(p.coords), (e) => fail(new Error(e.code === 1 ? 'Allow location access for this app, then try again' : 'Could not find your location. Move near a window or outside and try again.')), { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 });
});
const round = (n) => Math.round(n * 1e6) / 1e6;

export function LocationPicker({ lat, lng, onPick }) {
  const [busy, setBusy] = useState(false); const [note, setNote] = useState(null);
  const set = lat != null && lat !== '' && lng != null && lng !== '';
  const pick = async () => {
    setBusy(true); setNote(null);
    try {
      const c = await here(); onPick(round(c.latitude), round(c.longitude));
      const m = Math.round(c.accuracy);
      setNote({ tone: m > 50 ? 'warn' : 'good', text: m > 50 ? `Located to within ${m} m. For a closer fix, step outside and try again.` : `Located to within ${m} m.` });
    } catch (e) { setNote({ tone: 'bad', text: e.message }); }
    setBusy(false);
  };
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
      <Button className="mt-3 w-full" icon={Crosshair} busy={busy} onClick={pick}>{set ? 'Update to my current location' : 'Use my current location'}</Button>
      {note && <p role="status" className={cx('mt-2 text-sm', note.tone === 'bad' ? 'text-bad' : note.tone === 'warn' ? 'text-warn' : 'text-good')}>{note.text}</p>}
      <p className="mt-2 text-[13px] text-faint">Stand at the hostel, ideally at the main gate, and tap the button. Attendance and gate check-in from the app work only within the check-in radius of this point (200 m unless changed in Rules › Attendance).</p>
    </section>
  );
}
