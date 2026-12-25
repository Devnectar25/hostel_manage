import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck, DoorOpen, LogIn, LogOut, ScanFace, ChevronRight, ClipboardList, Coffee, Cookie, Luggage, MapPin, Megaphone, MessageSquareHeart, Package, QrCode, ReceiptIndianRupee, Soup, UserPlus, UsersRound, Utensils } from 'lucide-react';
import { HostelScene } from '../../components/HostelScene.jsx';
import { Qr } from '../../components/extras.jsx';
import { CameraDialog } from '../../components/inputs.jsx';
import { DeviceGate } from '../../components/DeviceGate.jsx';
import { FaceCheckIn } from '../../components/FaceCheckIn.jsx';
import { preloadFace } from '../../lib/face.js';
import { Button, Card, Dialog, IconTile, Load, Note, RoomTag, cx } from '../../components/ui.jsx';
import { api, upload, useAct, useApi } from '../../lib/api.js';
import { date, dateTime, humanize, money, plural, toLocalInput, today } from '../../lib/format.js';
import { position } from '../../lib/position.js';
import { useSession } from '../../lib/session.jsx';
import { Dishes } from '../Food.jsx';
import { AppIcon, useClient, useMenu } from './ClientShell.jsx';

/** Marks attendance from inside the hostel: location, and a live face check or a selfie if the hostel asks for one. */
function CheckIn({ call, selfie, face, faceRegistered, devices }) {
  const [camera, setCamera] = useState(false); const [faceCheck, setFaceCheck] = useState(false);
  if ((face || selfie) && devices.length) return <Note title={`${call.name} is open`}>Scan your face at the hostel’s face device to be marked present.</Note>;
  if (face && !faceRegistered) return <Note title={`${call.name} is open`}>Your face is not registered for check-in yet. Ask the warden to register it, or to mark you present.</Note>;
  const go = useAct(async (photo) => { const p = await position(10_000); if (!p) throw new Error('Allow location access to check in'); const id = photo && (await upload(photo)).id; return api.post('/attendance/check-in', { ...p, selfie: id }); }, {});
  return <Note title={`${call.name} is open`} action={<Button kind="primary" icon={MapPin} busy={go.isPending} onClick={() => (face ? setFaceCheck(true) : selfie ? setCamera(true) : go.mutate())}>I am here</Button>}>Mark yourself present while you are in the hostel.{faceCheck && <FaceCheckIn onClose={() => setFaceCheck(false)} />}{camera && <CameraDialog front title="Take a selfie to check in" onClose={() => setCamera(false)} onPhoto={(f) => { setCamera(false); go.mutate(f); }} />}</Note>;
}

/** The resident checks out of or back into the hostel by themselves: at the hostel's face device, or with a face check and location here. */
function GateCard({ gate, registered, enabled, devices }) {
  const device = devices.length > 0;
  useEffect(() => { if (device || !enabled || !registered) return undefined; const t = setTimeout(preloadFace, 1500); return () => clearTimeout(t); }, [device, enabled, registered]);
  const [camera, setCamera] = useState(false); const own = enabled && registered;
  const [going, setGoing] = useState(null); // fixed when opened, so the dialog does not flip once the entry is saved
  const text = gate.inside ? 'Inside the hostel' : 'Out of the hostel';
  const since = gate.since ? `Since ${dateTime(gate.since)}` : 'No entries yet';
  return (
    <section aria-label="Gate check-in" className="overflow-hidden rounded-2xl border border-line bg-surface shadow-low">
      <div className="flex items-center gap-3.5 p-4">
        <span className={cx('relative grid size-12 shrink-0 place-items-center rounded-2xl', gate.inside ? 'bg-good-wash text-good' : 'bg-warn-wash text-warn')}><DoorOpen className="size-6" aria-hidden /><span aria-hidden className={cx('absolute -top-0.5 -right-0.5 size-3 rounded-full ring-2 ring-surface', gate.inside ? 'bg-good' : 'bg-warn')} /></span>
        <div className="min-w-0 flex-1"><h2 className="truncate text-[15px] font-semibold">{text}</h2><p className="truncate text-sm text-soft">{since}</p></div>
        {(device || own) && <Button kind="primary" onClick={() => { setCamera(!device); setGoing(gate.inside ? 'out' : 'in'); }} className="max-sm:h-10 max-sm:px-3.5 max-sm:text-sm">{(() => { const I = gate.inside ? LogOut : LogIn; return <I className="size-4 shrink-0 max-[380px]:hidden" aria-hidden />; })()}{gate.inside ? 'Check out' : 'Check in'}</Button>}
      </div>
      <p className="flex items-center gap-2 border-t border-line bg-sunken/50 px-4 py-2.5 text-[13px] text-soft"><ScanFace className="size-4 shrink-0" aria-hidden />{device ? 'Scan your face at the hostel’s face device.' : !enabled ? 'Face check-in is not turned on for your hostel yet. Check in and out with the guard.' : registered ? 'Uses a quick face check and your location at the hostel.' : 'Ask the warden to register your face to check in and out from here.'}</p>
      {going && !camera && <DeviceGate going={going} devices={devices} onClose={() => setGoing(null)} />}
      {going && camera && <FaceCheckIn title={going === 'out' ? 'Check out with your face' : 'Check in with your face'} failed={going === 'out' ? 'Not checked out' : 'Not checked in'} doing={going === 'out' ? 'check out' : 'check in'} send={(p, id) => api.post('/gate/self', { ...p, direction: going, verification_id: id })} onClose={() => setGoing(null)} />}
    </section>
  );
}

/** Meal being served now or coming next, so it can be marked. Times look like "07:30 – 09:30". */
const nextMeal = (menu) => { const now = toLocalInput(new Date().toISOString()).slice(11); return menu.find((m) => m.time && m.time.slice(-5) >= now)?.meal; };
const MEAL = { breakfast: Coffee, lunch: Soup, snacks: Cookie, dinner: Utensils };

const Action = ({ icon, label, as: As = Link, ...p }) => <As {...p} className="flex min-h-[6.5rem] flex-col justify-between gap-3 rounded-2xl border border-line bg-surface p-4 text-left font-semibold shadow-low hover:border-brand-text"><IconTile icon={icon} /><span className="leading-snug">{label}</span></As>;

export function ClientHome() {
  const { me, meta } = useSession(); const { id } = useClient(); const query = useApi(`/my/home?resident_id=${id}`); const [qr, setQr] = useState(false); const parent = me.portal === 'parent'; const may = (r) => meta[r]?.can.create;
  return (
    <Load query={query}>{(h) => {
      const c = h.counts; const late = h.next_due?.due_date < today(); const meal = nextMeal(h.menu);
      const waiting = [c.leaves > 0 && parent && ['/leave', Luggage, `${plural(c.leaves, 'leave request')} for you to approve`, 'warn'], c.visitors > 0 && !parent && ['/visitors', UsersRound, `${plural(c.visitors, 'visitor')} waiting at the gate`, 'warn'], c.parcels > 0 && ['/parcels', Package, `${plural(c.parcels, 'parcel')} to collect`, 'info'], c.notices > 0 && ['/notices', Megaphone, plural(c.notices, 'unread notice'), 'info'], c.complaints > 0 && ['/complaints', ClipboardList, `${plural(c.complaints, 'complaint')} in progress`, 'brand'], h.surveys > 0 && ['/feedback', MessageSquareHeart, 'Your feedback is wanted', 'brand']].filter(Boolean);
      const actions = [
        may('complaints') && !parent && { icon: ClipboardList, label: 'Raise complaint', to: '/complaints?new=1' }, meta.leaves && { icon: Luggage, label: parent ? 'Leave requests' : 'Apply for leave', to: parent ? '/leave' : '/leave?new=1' },
        may('visitors') && { icon: UserPlus, label: 'Invite visitor', to: '/visitors?new=1' }, h.qr && { icon: QrCode, label: 'Show my ID', as: 'button', type: 'button', onClick: () => setQr(true) },
        parent && { icon: CalendarCheck, label: 'Attendance', to: '/attendance' }, parent && { icon: ReceiptIndianRupee, label: 'Bills and receipts', to: '/pay' }, parent && { icon: Megaphone, label: 'Notices', to: '/notices' },
      ].filter(Boolean).slice(0, 4);
      return (
        <div className="space-y-5">
          <section className="relative isolate overflow-hidden rounded-3xl border border-side-line bg-(image:--hero) text-side-ink shadow-low">
            <HostelScene view="60 330 780 600" fit="xMidYMax slice" className="absolute inset-y-0 right-0 -z-10 hidden h-full w-[52%] sm:block" />
            <div aria-hidden className="absolute inset-y-0 left-[47%] -z-10 hidden w-[22%] bg-linear-to-r from-side to-transparent sm:block" />
            <div className="p-6 sm:w-[54%] sm:p-8">
              <h1 className="text-3xl leading-tight">{parent ? h.resident.name : `Hi, ${h.resident.name.split(' ')[0]}`}</h1>
              <p className="mt-1 text-side-soft">{[h.resident.room && `Room ${h.resident.room}`, h.facility.name].filter(Boolean).join(', ')}</p>
              <p className="mt-7 text-side-soft">{h.balance > 0 ? 'Amount due' : h.balance < 0 ? 'Advance with the hostel' : 'You are all paid up'}</p>
              <p className="text-[2.75rem] leading-tight font-semibold tracking-tight">{money(Math.abs(h.balance))}</p>
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3"><Link to={h.balance > 0 ? '/pay?now=1' : '/pay'} className="inline-flex h-11 items-center gap-2 rounded-lg btn-brand px-5 font-semibold text-on-brand hover:brightness-110">{h.balance > 0 ? 'Pay now' : 'See account'}<ArrowRight className="size-4" aria-hidden /></Link>{h.next_due && h.balance > 0 && <span className={late ? 'font-semibold text-bad' : 'text-side-soft'}>{late ? 'Was due' : 'Due'} on {date(h.next_due.due_date)}</span>}</div>
            </div>
          </section>
          {!parent && h.gate && <GateCard gate={h.gate} enabled={h.checkin.face} registered={h.checkin.face_registered} devices={h.checkin.devices} />}
          {h.roll_call && !h.roll_call.status && !parent && h.checkin.app && <CheckIn call={h.roll_call} selfie={h.checkin.selfie} face={h.checkin.face} faceRegistered={h.checkin.face_registered} devices={h.checkin.devices} />}
          {h.stay && !h.stay.agreement_at && !parent && <Note tone="warn" title="Please accept the hostel rules" action={<Button as={Link} to="/profile">Read and accept</Button>}>It takes a minute and needs a code sent to your mobile.</Note>}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">{actions.map((x) => <Action key={x.label} {...x} />)}</div>
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
            <Card title="Today’s food" action={<Link to="/food" className="-my-2 py-2 text-sm font-semibold text-brand-text">Full week</Link>}><ul className="grid gap-3 sm:grid-cols-2">{h.menu.map((m) => <li key={m.meal} className={cx('flex gap-3 rounded-xl p-3.5', m.meal === meal ? 'bg-brand-wash' : 'bg-sunken/60')}><IconTile icon={MEAL[m.meal] ?? Utensils} tone={m.meal === meal ? 'brand' : 'plain'} /><div className="min-w-0"><h3 className="text-[15px]">{humanize(m.meal)}{m.meal === meal && <span className="ml-2 text-sm font-medium text-brand-text">Next</span>}</h3><p className="mb-1.5 text-sm text-soft">{m.time}</p><Dishes dishes={m.dishes} /></div></li>)}</ul></Card>
            <Card title="For you">{waiting.length ? <ul className="-mx-2 -my-1">{waiting.map(([to, icon, text, tone]) => <li key={to}><Link to={to} className="flex items-center gap-3 rounded-xl px-2 py-2.5 font-medium hover:bg-sunken"><IconTile icon={icon} tone={tone} /><span className="min-w-0 flex-1">{text}</span><ChevronRight className="size-4 shrink-0 text-faint" aria-hidden /></Link></li>)}</ul> : <p className="text-soft">Nothing needs your attention today.</p>}</Card>
          </div>
          {qr && <Dialog title="Your hostel ID" sub="Show this at the gate and at roll call" onClose={() => setQr(false)}><div className="grid place-items-center gap-3 pb-3"><Qr text={h.qr} className="size-64" /><p className="text-lg font-semibold">{h.resident.name}</p><RoomTag>{h.resident.room}</RoomTag></div></Dialog>}
        </div>
      );
    }}</Load>
  );
}

export function More() {
  const bottom = new Set(['/', '/pay', '/complaints', '/notices']); const groups = useMenu().map((g) => ({ ...g, items: g.items.filter(([to]) => !bottom.has(to)) }));
  return <><h1 className="mb-4 text-2xl">More</h1><div className="space-y-5">{groups.map((g, i) => <section key={i}>{g.title && <h2 className="mb-2 text-[15px] text-soft">{g.title}</h2>}<ul className="divide-y divide-line rounded-2xl border border-line bg-surface shadow-low">{g.items.map(([to, label]) => <li key={to}><Link to={to} className="flex items-center gap-3.5 px-4 py-2.5 font-medium active:bg-sunken"><AppIcon path={to} /><span className="flex-1">{label}</span><ChevronRight className="size-4 text-faint" aria-hidden /></Link></li>)}</ul></section>)}</div></>;
}
