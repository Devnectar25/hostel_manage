// Resident and parent pages. Most are one generic list with a short description of each row.
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BadgeIndianRupee, BedDouble, CalendarClock, Clock, CreditCard, DoorOpen, FileText, Gavel, Hourglass, IndianRupee, MapPin, Package, Pencil, Phone, Plus, ReceiptIndianRupee, RotateCcw, ShieldAlert, Shirt, Star, TentTree, Ticket, Users, UtensilsCrossed, Wrench } from 'lucide-react';
import { f } from '../../../../shared/fields.js';
import { FormDialog } from '../../components/Form.jsx';
import { NoticeDialog, NoticeItems } from '../../components/NoticeItems.jsx';
import { CreateDialog, Details, EditDialog, RecordDrawer, useActions } from '../../components/Record.jsx';
import { useFilters } from '../../components/ResourceList.jsx';
import { Avatar, Button, Card, Dialog, Empty, Facts, IconTile, Load, Note, PageHeader as Header, Pager, RoomTag, Segmented, Status, Tabs, cx, PAGE_SIZE } from '../../components/ui.jsx';
import { api, download, qs, refresh, useAct, useApi } from '../../lib/api.js';
import { addDays, clock, date, dateTime, humanize, label, money, number, plural, shortDate, today } from '../../lib/format.js';
import { useSession } from '../../lib/session.jsx';
import { toast } from '../../lib/toast.js';
import { MonthGrid } from '../Attendance.jsx';
import { WeekMenu } from '../Food.jsx';
import { Ledger } from '../Resident.jsx';
import { pageIcon, useClient } from './ClientShell.jsx';
import { SosButton } from './Sos.jsx';

/** Page title led by the same icon as the menu. */
const PageHeader = (p) => <Header icon={pageIcon(useLocation().pathname)} {...p} />;

/** Title and second line for each kind of record. */
const LOOK = {
  complaints: [(r) => r.title, (r) => `${label({}, r.category)}, ${dateTime(r.created_at)}`],
  leaves: [(r) => `${humanize(r.type)} to ${r.destination}`, (r) => `${dateTime(r.from_at)} to ${dateTime(r.to_at)}`],
  visitors: [(r) => r.name, (r) => `${r.relation ?? humanize(r.kind)}, ${date(r.visit_date)}${r.from_time ? `, ${clock(r.from_time)}` : ''}`],
  saved_visitors: [(r) => r.name, (r) => `${r.relation}, ${r.phone}`],
  parcels: [(r) => r.courier, (r) => `Arrived ${dateTime(r.created_at)}${r.shelf ? `, shelf ${r.shelf}` : ''}`],
  laundry_orders: [(r) => `Pickup ${date(r.pickup_date)}`, (r) => [r.pieces && plural(r.pieces, 'piece'), r.amount && money(r.amount)].filter(Boolean).join(', ') || 'Waiting for pickup'],
  amenity_bookings: [(r) => r.amenity_id__label, (r) => `${shortDate(r.date)}, ${clock(r.slot)}`],
  guest_bookings: [(r) => r.guest_room_id__label, (r) => `${date(r.from_date)} to ${date(r.to_date)}, ${plural(r.guests?.length ?? 0, 'guest')}`],
  fines: [(r) => r.reason, (r) => `${money(r.amount)}, ${date(r.created_at)}`],
  discipline: [(r) => humanize(r.category), (r) => `Incident on ${date(r.incident_date)}`],
  invoices: [(r) => r.number, (r) => `Due ${date(r.due_date)}`], payments: [(r) => r.number, (r) => `${date(r.date)}, ${humanize(r.mode)}`],
  refunds: [(r) => r.reason, (r) => money(r.amount)], mandates: [(r) => r.vpa, (r) => `Up to ${money(r.max_amount)} each time`],
  allotments: [(r) => r.bed_id__label, (r) => `${date(r.start_date)} to ${r.end_date ? date(r.end_date) : 'now'}`], meal_skips: [(r) => `${humanize(r.meal)}, ${shortDate(r.date)}`, (r) => (r.from_leave ? 'Because of your leave' : '')], meal_ratings: [(r) => `${humanize(r.meal)}, ${shortDate(r.date)}`, (r) => [r.dish, r.comment].filter(Boolean).join(': ')],
  gate_logs: [(r) => (r.direction === 'out' ? 'Went out' : 'Came in'), (r) => dateTime(r.at)], issued_items: [(r) => r.item, (r) => [r.identifier, date(r.issued_on)].filter(Boolean).join(', ')], laundry_subscriptions: [(r) => r.plan_id__label, (r) => `Since ${date(r.created_at)}`],
};
const ICON = { complaints: Wrench, leaves: TentTree, parcels: Package, laundry_orders: Shirt, laundry_subscriptions: Shirt, amenity_bookings: Ticket, guest_bookings: BedDouble, fines: ShieldAlert, discipline: Gavel, invoices: ReceiptIndianRupee, payments: CreditCard, refunds: RotateCcw, mandates: CalendarClock, meal_skips: UtensilsCrossed, meal_ratings: Star, gate_logs: DoorOpen };
const PEOPLE = new Set(['visitors', 'saved_visitors']);
const AMOUNT = { invoices: (r) => money(r.total), payments: (r) => money(r.amount) };

export function ClientList({ resource, empty, query = {}, create, open: openNew, onNew, newLabel, title }) {
  const { meta: all } = useSession(); const { id } = useClient(); const meta = all[resource]; const [page, setPage] = useState(1); const [view, setView] = useState(null); const [making, setMaking] = useState(false);
  const list = useApi(`/r/${resource}${qs({ ...(meta.fields.resident_id ? { f_resident_id: id } : {}), ...query, page, size: PAGE_SIZE })}`); const [head, sub] = LOOK[resource]; const can = create !== false && meta.can.create;
  useEffect(() => { if (openNew && can) { setMaking(true); onNew?.(); } }, [openNew]);
  return (
    <section className="rounded-2xl border border-line bg-surface shadow-low">
      {(title || can || list.data?.total > 0) && <header className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">{title ? <h2 className="text-base">{title}</h2> : <p className="font-semibold">{list.data?.total ? `${number(list.data.total)} ${(list.data.total === 1 ? meta.title : meta.plural).toLowerCase()}` : meta.plural}</p>}{can && <Button kind="primary" small icon={Plus} onClick={() => setMaking(true)}>{newLabel ?? `New ${meta.title.toLowerCase()}`}</Button>}</header>}
      <Load query={list}>{(d) => (d.rows.length ? <><ul className="divide-y divide-line">{d.rows.map((r) => <li key={r.id}><button type="button" onClick={() => setView(r.id)} className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left hover:bg-sunken/60">{PEOPLE.has(resource) ? <Avatar name={r.name} photo={r.photo} size="size-10" /> : ICON[resource] && <IconTile icon={ICON[resource]} />}<span className="min-w-0 flex-1"><span className="line-clamp-2 block font-medium wrap-break-word">{head(r)}</span><span className="text-sm text-soft">{sub(r)}</span></span><span className="flex shrink-0 items-center gap-3">{AMOUNT[resource] && <span className="num font-semibold">{AMOUNT[resource](r)}</span>}{r.status && <Status value={r.status} text={label(meta.fields.status, r.status)} />}</span></button></li>)}</ul><Pager page={d.page} size={d.size} total={d.total} onPage={setPage} /></> : <Empty icon={ICON[resource] ?? Users} title={empty} />)}</Load>
      {making && <CreateDialog resource={resource} extra={{ resident_id: id }} onClose={() => setMaking(false)} />}
      {view && <RecordDrawer resource={resource} id={view} onClose={() => setView(null)} />}
    </section>
  );
}
const useNew = () => { const [p, set] = useFilters(); return { open: p.new === '1', onNew: () => set({ new: '' }) }; };

export const Complaints = () => <><PageHeader title="Complaints" about="Track every step, then rate the work when it is done." /><ClientList resource="complaints" newLabel="Raise complaint" empty="No complaints. Raise one if something needs fixing." {...useNew()} /></>;
export function Leave() { const { me } = useSession(); return <><PageHeader title="Leave" about={me.portal === 'parent' ? 'Open a request to approve or reject it.' : 'Your approved leave has a pass to show at the gate.'} /><ClientList resource="leaves" newLabel="Apply for leave" empty="No leave requests yet" {...useNew()} /></>; }
export function Visitors() {
  const { has } = useSession(); const { id } = useClient(); const [tab, setTab] = useState('visitors'); const { client, me } = useSession(); const { data: rules } = useApi(client && `/my/visit-rules?resident_id=${id}`);
  return <><PageHeader title="Visitors" about="Invite someone and share the pass with them. The guard scans it at the gate." />{rules && <Facts items={[{ icon: Clock, label: 'Visiting hours', value: `${clock(rules.from)} to ${clock(rules.to)}` }, { icon: Hourglass, label: 'Longest visit', value: rules.max_minutes % 60 ? `${rules.max_minutes} minutes` : plural(rules.max_minutes / 60, 'hour') }, { icon: MapPin, label: 'Where you can meet', value: rules.areas.join(', ') }]} />}{has('saved_visitors') && <Tabs label="Visitors" value={tab} onChange={setTab} items={[{ value: 'visitors', label: 'Visits' }, { value: 'saved_visitors', label: 'Saved people' }]} />}<ClientList key={tab} resource={tab} newLabel={tab === 'visitors' ? 'Invite visitor' : 'Save a person'} empty={me.portal === 'parent' ? 'No visitors yet' : tab === 'visitors' ? 'No visitors yet. Invite someone to get a gate pass for them.' : 'Save people who visit often.'} {...useNew()} /></>;
}
export const Parcels = () => <><PageHeader title="Parcels" about="Open a parcel to see the code the guard will ask for." /><ClientList resource="parcels" empty="No parcels yet" /></>;
export const Fines = () => <><PageHeader title="Fines" about="You can appeal a fine once. Fines are added to your account." /><ClientList resource="fines" empty="No fines" /></>;
export const Discipline = () => <><PageHeader title="Disciplinary cases" about="Send your explanation before a decision is made." /><ClientList resource="discipline" empty="No cases" /></>;
export function Laundry() { const { has } = useSession(); return <><PageHeader title="Laundry" /><div className="space-y-5"><ClientList resource="laundry_orders" newLabel="Request pickup" empty="No laundry orders yet" />{has('laundry_subscriptions') && <ClientList title="My plan" create={false} resource="laundry_subscriptions" empty="You pay for each order. Ask the office about a monthly plan." />}</div></>; }

/* ---------- payments ---------- */
const MODES = [['upi', 'UPI'], ['card', 'Card'], ['netbanking', 'Net banking'], ['wallet', 'Wallet']];
function PayDialog({ amount, invoices, onClose }) {
  const { id } = useClient(); const { me } = useSession(); const [order, setOrder] = useState(null); const [mode, setMode] = useState('upi'); const [done, setDone] = useState(null);
  const finish = useAct((outcome) => api.post('/pay/confirm', { order_id: order.id, mode, outcome }), { quiet: true, onDone: setDone });
  if (done) return <Dialog title={done.status === 'paid' ? 'Payment received' : 'Payment did not go through'} onClose={onClose} footer={<>{done.payment_id && <Button icon={FileText} onClick={() => download(`/payments/${done.payment_id}/pdf`, { view: true })}>Receipt</Button>}{done.status !== 'paid' && <Button onClick={() => { setDone(null); setOrder(null); }}>Try again</Button>}<Button kind="primary" onClick={onClose}>Done</Button></>}><p className="text-soft">{done.status === 'paid' ? `${money(order.amount)} was added to the account${done.number ? `. Receipt ${done.number}` : ''}.` : 'No money was taken. You can try again or use another method.'}</p></Dialog>;
  if (!order) return <FormDialog title="How much do you want to pay?" onClose={onClose} initial={{ amount: amount > 0 ? amount : null }} submit="Continue" fields={{ amount: f.money('Amount', { required: true, min: 100, help: invoices ? 'For the bills you selected' : 'Oldest bills are paid first. Anything extra is kept as an advance.' }) }} onSubmit={async (d) => setOrder(await api.post('/pay/order', { resident_id: id, amount: d.amount, invoice_ids: invoices }))} />;
  return <Dialog title={`Pay ${money(order.amount)}`} sub={`For ${order.name}`} onClose={onClose} footer={<><Button busy={finish.isPending} onClick={() => finish.mutate('failed')}>Simulate failure</Button><Button kind="primary" busy={finish.isPending} onClick={() => finish.mutate('success')}>Pay {money(order.amount)}</Button></>}>{me.test_mode && <Note tone="warn" className="mb-4" title="Test payment">No payment gateway is connected, so no real money moves.</Note>}<p className="mb-2 font-medium">Payment method</p><Segmented label="Payment method" value={mode} onChange={setMode} options={MODES.map(([value, l]) => ({ value, label: l }))} /></Dialog>;
}
export function Pay() {
  const { id } = useClient(); const { has } = useSession(); const [p, set] = useFilters(); const home = useApi(`/my/home?resident_id=${id}`); const open = useApi(`/r/invoices?f_resident_id=${id}&f_status=unpaid,partial&size=100&sort=due_date`); const [tab, setTab] = useState('due'); const [picked, setPicked] = useState([]); const [pay, setPay] = useState(null);
  useEffect(() => { if (p.now && home.data) { setPay({ amount: home.data.balance }); set({ now: '' }); } }, [p.now, home.data]);
  const rows = open.data?.rows ?? []; const chosen = rows.filter((r) => picked.includes(r.id)); const sum = chosen.reduce((s, r) => s + r.due, 0);
  const tabs = [['due', 'Bills to pay'], ['account', 'Account'], ['invoices', 'All bills'], ['payments', 'Receipts'], ['refunds', 'Refunds'], ['mandates', 'AutoPay']].filter(([k]) => ['due', 'account'].includes(k) || has(k));
  return (
    <>
      <PageHeader title="Payments"><Button kind="primary" icon={IndianRupee} onClick={() => setPay({ amount: home.data?.balance })}>Pay</Button></PageHeader>
      <Load query={home}>{(h) => { const late = h.next_due?.due_date < today(); return <Facts items={[{ icon: BadgeIndianRupee, label: h.balance >= 0 ? 'Balance due' : 'Advance held', value: <span className="text-2xl tracking-tight">{money(Math.abs(h.balance))}</span> }, h.balance > 0 && h.next_due && { icon: CalendarClock, tone: late ? 'bad' : 'brand', label: late ? 'Overdue since' : 'Next due date', value: <span className={late ? 'text-bad' : ''}>{date(h.next_due.due_date)}</span> }, { icon: ReceiptIndianRupee, label: 'Bills to pay', value: open.data ? number(rows.length) : '–' }]} />; }}</Load>
      <Tabs label="Payments" value={tab} onChange={setTab} items={tabs.map(([value, l]) => ({ value, label: l }))} />
      {tab === 'due' && <section className="rounded-2xl border border-line bg-surface shadow-low"><Load query={open}>{() => (rows.length ? <><ul className="divide-y divide-line">{rows.map((r) => <li key={r.id}><label className="flex cursor-pointer items-center gap-3.5 px-4 py-3.5 hover:bg-sunken/60"><input type="checkbox" className="size-[1.15rem] accent-(--brand)" checked={picked.includes(r.id)} onChange={() => setPicked(picked.includes(r.id) ? picked.filter((x) => x !== r.id) : [...picked, r.id])} /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{r.lines?.map((l) => l.head).filter((v, i, a) => a.indexOf(v) === i).join(', ') || r.number}</span><span className={cx('text-sm', r.due_date < today() ? 'text-bad' : 'text-soft')}>{r.number}, {r.due_date < today() ? 'was due' : 'due'} {date(r.due_date)}</span></span><span className="num font-semibold">{money(r.due)}</span></label></li>)}</ul><footer className="flex items-center justify-between gap-3 border-t border-line px-4 py-3"><span className="text-soft">{chosen.length ? `${chosen.length} selected` : 'Select bills to pay only those'}</span><Button kind="primary" disabled={!chosen.length} onClick={() => setPay({ amount: sum, invoices: picked })}>Pay {chosen.length ? money(sum) : 'selected'}</Button></footer></> : <Empty icon={IndianRupee} title="Nothing to pay" />)}</Load></section>}
      {tab === 'account' && <Ledger id={id} resident />}
      {tab === 'mandates' && <><Note className="mb-4">With AutoPay, bills are paid from your UPI account on the due date, up to the limit you set.</Note><ClientList resource="mandates" newLabel="Set up autopay" empty="Autopay is off" /></>}
      {['invoices', 'payments', 'refunds'].includes(tab) && <ClientList key={tab} create={false} resource={tab} empty="Nothing here yet" />}
      {pay && <PayDialog {...pay} onClose={() => { setPay(null); setPicked([]); refresh(); }} />}
    </>
  );
}

/* ---------- amenities and guest house ---------- */
export function Amenities() {
  const { id } = useClient(); const { me } = useSession(); const list = useApi(me.portal === 'resident' && '/r/amenities?f_status=open&size=100'); const [pick, setPick] = useState(null); const [day, setDay] = useState(today()); const a = list.data?.rows.find((x) => x.id === pick) ?? list.data?.rows[0]; const slots = useApi(a && `/amenities/${a.id}/slots${qs({ date: day, resident_id: id })}`);
  const book = useAct((slot) => api.post('/r/amenity_bookings', { amenity_id: a.id, date: day, slot, resident_id: id }), { onDone: (_, s) => toast(`Booked for ${clock(s)}`) });
  return (
    <>
      <PageHeader title="Amenities" />
      {me.portal === 'resident' && <Card className="mb-5"><Load query={list}>{(d) => (a ? <>
        <div className="mb-4 flex flex-wrap gap-2">{d.rows.map((x) => <button key={x.id} type="button" aria-pressed={x.id === a.id} onClick={() => setPick(x.id)} className={cx('rounded-lg border px-4 py-2.5 text-left', x.id === a.id ? 'border-brand-text bg-brand-wash' : 'border-line-strong hover:bg-sunken')}><span className="block font-medium">{x.name}</span><span className="text-sm text-soft">{x.price ? `${money(x.price)} per slot` : 'Free'}</span></button>)}</div>
        <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Day">{Array.from({ length: 7 }, (_, i) => addDays(today(), i)).map((x) => <button key={x} type="button" aria-pressed={x === day} onClick={() => setDay(x)} className={cx('rounded-lg border px-3 py-2 text-sm font-medium whitespace-nowrap', x === day ? 'border-brand-text bg-brand-wash' : 'border-line')}>{x === today() ? 'Today' : shortDate(x)}</button>)}</div>
        {a.rules && <p className="mb-4 text-soft">{a.rules}</p>}
        <Load query={slots}>{(s) => (s.some((x) => !x.past) ? <div className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2">{s.filter((x) => !x.past).map((x) => <button key={x.slot} type="button" disabled={!x.left || x.mine || book.isPending} onClick={() => book.mutate(x.slot)} className={cx('rounded-lg border px-2 py-2.5 text-center', x.mine ? 'border-good bg-good-wash text-good' : x.left ? 'border-line-strong hover:border-brand-text hover:bg-brand-wash' : 'border-line bg-sunken text-faint')}><span className="num block font-medium">{clock(x.slot)}</span><span className="text-sm">{x.mine ? 'Booked' : x.left ? `${x.left} left` : 'Full'}</span></button>)}</div> : <p className="text-soft">No more slots on this day.</p>)}</Load>
      </> : <Empty title="Nothing to book right now" />)}</Load></Card>}
      <ClientList title="My bookings" create={false} resource="amenity_bookings" empty="No bookings yet" />
    </>
  );
}
export function GuestHouse() {
  const { id } = useClient(); const { meta } = useSession(); const [from, setFrom] = useState(addDays(today(), 1)); const [to, setTo] = useState(addDays(today(), 2)); const [room, setRoom] = useState(null); const free = useApi(to > from && `/guest-rooms/free${qs({ from, to })}`);
  return (
    <>
      <PageHeader title="Guest house" about="Book a room for family visiting you. The warden confirms each booking." />
      <Card className="mb-5"><div className="mb-4 flex flex-wrap gap-3"><label className="text-sm font-medium">Arrival<input type="date" className="input mt-1 w-44" min={today()} value={from} onChange={(e) => { const v = e.target.value; setFrom(v); if (v && to <= v) setTo(addDays(v, 1)); }} /></label><label className="text-sm font-medium">Departure<input type="date" className="input mt-1 w-44" min={from && addDays(from, 1)} value={to} onChange={(e) => setTo(e.target.value)} /></label></div>
        <Load query={free}>{(rows) => (rows.length ? <ul className="divide-y divide-line">{rows.map((r) => <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3"><BedDouble className="size-5 text-brand-text" aria-hidden /><span className="min-w-40 flex-1"><span className="block font-medium">{r.name}</span><span className="flex items-center gap-1.5 text-sm text-soft"><Users className="size-3.5" aria-hidden />Up to {r.capacity}, {money(r.tariff)} per night</span></span>{r.free ? <Button small kind="primary" onClick={() => setRoom(r)}>Book</Button> : <Status value="unavailable" text="Not free" />}</li>)}</ul> : <Empty title="Your hostel has no guest rooms" />)}</Load></Card>
      <ClientList title="Bookings" create={false} resource="guest_bookings" empty="No guest bookings yet" />
      {room && <CreateDialog resource="guest_bookings" fields={Object.keys(meta.guest_bookings.fields).filter((k) => k !== 'guest_room_id')} extra={{ guest_room_id: room.id, resident_id: id }} initial={{ from_date: from, to_date: to, guests: [{}] }} onClose={() => setRoom(null)} />}
    </>
  );
}

/* ---------- food, notices, feedback ---------- */
export function Food() {
  const { id } = useClient(); const { me, has } = useSession(); const [tab, setTab] = useState('menu');
  return <><PageHeader title="Food" />{me.portal === 'resident' && <Tabs label="Food" value={tab} onChange={setTab} items={[{ value: 'menu', label: 'Menu' }, { value: 'meal_skips', label: 'Skip a meal' }, { value: 'meal_ratings', label: 'Rate food' }]} />}{tab === 'menu' ? <WeekMenu path={`/menu?resident_id=${id}`} /> : has(tab) && <ClientList key={tab} resource={tab} newLabel={tab === 'meal_skips' ? 'Skip a meal' : 'Rate a meal'} empty={tab === 'meal_skips' ? 'You have not skipped any meals' : 'You have not rated any meals yet'} />}</>;
}
function Notice({ n, onClose }) {
  const acts = useActions('notices', n, onClose);
  return <NoticeDialog notice={n} onClose={onClose} footer={acts.list.length > 0 && acts.buttons()}>{acts.dialog}</NoticeDialog>;
}
export function Notices() {
  const [f_, set] = useFilters(); const list = useApi(`/r/notices${qs({ q: f_.q, page: f_.page })}`); const [view, setView] = useState(null);
  return <><PageHeader title="Notices"><input type="search" aria-label="Search notices" placeholder="Search notices" className="input w-full sm:w-56" defaultValue={f_.q} onChange={(e) => set({ q: e.target.value })} /></PageHeader><Load query={list}>{(d) => (d.rows.length ? <div className="rounded-xl border border-line bg-surface"><NoticeItems rows={d.rows} onOpen={setView} /><Pager page={d.page} size={d.size} total={d.total} onPage={(page) => set({ page })} /></div> : <Card><Empty title="No notices" /></Card>)}</Load>{view && <Notice n={view} onClose={() => setView(null)} />}</>;
}
export function Suggestions() {
  const { id } = useClient(); const { meta } = useSession(); const list = useApi('/r/suggestions?size=100'); const [making, setMaking] = useState(false); const vote = useAct((x) => api.post(`/r/suggestions/${x}/vote`, {}));
  return <><PageHeader title="Suggestions" about="Vote for ideas you like. The hostel replies to each one."><Button kind="primary" icon={Plus} onClick={() => setMaking(true)}>Suggest something</Button></PageHeader><Load query={list}>{(d) => (d.rows.length ? <ul className="space-y-3">{d.rows.map((s) => <li key={s.id} className="flex gap-4 rounded-xl border border-line bg-surface p-4"><button type="button" aria-label={`Vote for ${s.title}, ${s.votes} votes`} aria-pressed={Boolean(s.voted)} disabled={vote.isPending || !s._actions.includes('vote')} onClick={() => vote.mutate(s.id)} className={cx('grid h-14 w-12 shrink-0 place-items-center rounded-lg border font-semibold', s.voted ? 'border-brand-text bg-brand-wash text-brand-text' : 'border-line-strong hover:bg-sunken')}><span aria-hidden>▲</span><span className="num -mt-2">{s.votes}</span></button><div className="min-w-0 flex-1"><p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold">{s.title}<Status value={s.status} /></p>{s.details && <p className="mt-1 text-soft">{s.details}</p>}<p className="mt-1 text-sm text-faint">{humanize(s.category)}, by {s.by}</p>{s.response && <p className="mt-2 rounded-lg bg-sunken px-3 py-2"><strong>Reply:</strong> {s.response}</p>}</div></li>)}</ul> : <Card><Empty title="No suggestions yet">Be the first to share an idea.</Empty></Card>)}</Load>{making && meta.suggestions.can.create && <CreateDialog resource="suggestions" extra={{ resident_id: id }} onClose={() => setMaking(false)} />}</>;
}
export function Feedback() {
  const list = useApi('/my/surveys'); const [open, setOpen] = useState(null); const s = open;
  const fields = s && Object.fromEntries(s.questions.map((q, i) => [`q${i}`, q.type === 'rating' ? f.rating(q.question, { required: true }) : q.type === 'choice' ? f.select(q.question, q.options.map((o) => ({ value: o, label: o })), { required: true }) : f.textarea(q.question, { max: 1000 })]));
  return <><PageHeader title="Feedback" about="Short surveys from your hostel." /><Load query={list}>{(rows) => (rows.length ? <ul className="divide-y divide-line rounded-xl border border-line bg-surface">{rows.map((x) => <li key={`${x.id}-${x.context}`} className="flex items-center justify-between gap-3 px-5 py-4"><span><span className="block font-medium">{x.title}</span><span className="text-sm text-soft">{plural(x.questions.length, 'question')}{x.to_date ? `, open until ${date(x.to_date)}` : ''}</span></span><Button kind="primary" onClick={() => setOpen(x)}>Answer</Button></li>)}</ul> : <Card><Empty title="No surveys right now">We will let you know when there is one.</Empty></Card>)}</Load>{s && <FormDialog title={s.title} wide={false} fields={fields} submit="Send answers" onClose={() => setOpen(null)} onSubmit={async (d) => { const r = await api.post(`/my/surveys/${s.id}`, { context: s.context, answers: s.questions.map((_, i) => d[`q${i}`]) }); toast(r.message); setOpen(null); refresh(); }} />}</>;
}

/* ---------- profile, attendance, emergency ---------- */
export function Profile() {
  const { id } = useClient(); const { meta, me, has } = useSession(); const query = useApi(`/r/residents/${id}`); const stays = useApi(has('allotments') && `/r/allotments?f_resident_id=${id}`); const [edit, setEdit] = useState(false); const [view, setView] = useState(null); const stay = stays.data?.rows.find((s) => s.status === 'active'); const acts = useActions('allotments', stay ?? {});
  return (
    <>
      <PageHeader title={me.portal === 'parent' ? 'Child’s profile' : 'My profile'}>{query.data?._edit && <Button icon={Pencil} onClick={() => setEdit(true)}>Edit</Button>}</PageHeader>
      <div className="space-y-5">
        {stay && <Card title="Stay" action={<Button small onClick={() => setView(stay.id)}>Details</Button>}><div className="flex flex-wrap items-center gap-x-6 gap-y-3"><RoomTag>{stay.bed_id__label}</RoomTag><span>{stay.fee_plan_id__label}</span><span className="text-soft">Since {date(stay.start_date)}</span>{stay.expected_exit && <Status tone="warn" value="notice" text={`Leaving ${date(stay.expected_exit)}`} />}{stay.agreement_at && <Status value="accepted" text="Rules accepted" />}</div>{acts.list.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{acts.buttons()}</div>}{acts.dialog}</Card>}
        <Load query={query}>{(r) => <Card title="Details"><Details meta={meta.residents} row={r} skip={['status', 'bed_id', 'balance']} /></Card>}</Load>
        {has('issued_items') && <ClientList title="Items given to me" create={false} resource="issued_items" empty="Nothing issued" />}
        <Link to="/account" className="inline-block py-2 font-medium text-brand-text">Account and sign out</Link>
      </div>
      {edit && <EditDialog resource="residents" row={query.data} onClose={() => setEdit(false)} />}{view && <RecordDrawer resource="allotments" id={view} onClose={() => setView(null)} />}
    </>
  );
}
export function Attendance() { const { has } = useSession(); return <><PageHeader title="Attendance" /><MonthGrid fixed />{has('gate_logs') && <div className="mt-5"><ClientList title="In and out" create={false} resource="gate_logs" empty="No gate entries yet" /></div>}</>; }
export function Emergency() {
  const { meta } = useSession(); const { id } = useClient(); const contacts = useApi(meta.emergency_contacts && '/r/emergency_contacts?size=100');
  return <><PageHeader title="Emergency" about="SOS alerts the warden, the guard and the manager at once." />{meta.emergencies.can.create && <SosButton id={id} className="mb-5 h-20 w-full rounded-2xl text-2xl" />}<Load query={contacts}>{(d) => <section className="rounded-xl border border-line bg-surface">{d.rows.length ? <ul className="divide-y divide-line">{d.rows.map((c) => <li key={c.id}><a href={`tel:${c.phone}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-sunken/60"><Phone className="size-5 text-bad" aria-hidden /><span className="flex-1"><span className="block font-medium">{c.name}</span><span className="text-sm text-soft">{[label(meta.emergency_contacts.fields.kind, c.kind), c.address].filter(Boolean).join(', ')}</span></span><span className="num font-semibold">{c.phone}</span></a></li>)}</ul> : <Empty title="No contacts listed yet" />}</section>}</Load></>;
}
