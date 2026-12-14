import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AirVent, ArrowDown, ArrowRight, ArrowUp, Ban, Bath, BedDouble, BedSingle, Building2, CalendarDays, ChartColumn, DoorClosed, DoorOpen, Download, MapPin, UsersRound } from 'lucide-react';
import { TintStat, saveCsv } from '../components/bars.jsx';
import { AreaTrend } from '../components/charts.jsx';
import { CreateDialog, RecordDrawer } from '../components/Record.jsx';
import { Button, Card, Dialog, Empty, IconButton, Load, PAGE_SIZE, PageHeader, Pager, PlainTable, RoomTag, Status, cx } from '../components/ui.jsx';
import { useApi } from '../lib/api.js';
import { date, humanize, money, monthName, number } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';

const LOOK = {
  occupied: 'btn-brand text-on-brand border-transparent', available: 'bg-surface border-line-strong border-dashed text-soft hover:border-brand-text hover:text-brand-text',
  reserved: 'bg-[var(--c4)] text-[#10201c] border-transparent', maintenance: 'bg-sunken text-faint border-line', blocked: 'bg-sunken text-faint border-line',
};
const KEY = [['occupied', 'Occupied'], ['notice', 'Leaving'], ['reserved', 'Reserved'], ['available', 'Vacant'], ['maintenance', 'Not in use']];
const groupBy = (rows, key) => rows.reduce((m, r) => { const k = key(r); (m[k] ??= []).push(r); return m; }, {});
const describe = (b) => `${b.number}-${b.code}, ${b.resident ? `${b.resident}${b.exit_on ? `, leaving ${date(b.exit_on)}` : ''}` : b.booked_from ? `reserved from ${date(b.booked_from)}` : humanize(b.status).toLowerCase()}`;

function Bed({ bed, onPick }) {
  return <button type="button" onClick={() => onPick(bed)} title={describe(bed)} aria-label={describe(bed)} className={cx('relative grid h-9 min-w-8 flex-1 place-items-center rounded-md border text-sm font-semibold', LOOK[bed.status])}>{bed.code}{bed.exit_on && <span aria-hidden className="absolute -top-1 -right-1 size-3 rounded-full border-2 border-surface bg-[var(--c2)]" />}</button>;
}

export function BedMap() {
  const query = useApi('/occupancy/map'); const { can, has, me } = useSession(); const navigate = useNavigate();
  const [bed, setBed] = useState(null); const [dialog, setDialog] = useState(null); const [show, setShow] = useState('');
  const match = (b) => !show || (show === 'notice' ? b.exit_on : show === 'maintenance' ? ['maintenance', 'blocked'].includes(b.status) : b.status === show);
  return (
    <>
      <PageHeader title="Bed map" about="Every bed, floor by floor. Select a bed to see who is there or to fill it." />
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Show beds by status">{KEY.map(([k, l]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(show === k ? '' : k)} className={cx('inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium', show === k ? 'border-brand-text bg-brand-wash' : 'border-line bg-surface hover:bg-sunken')}><span aria-hidden className={cx('size-3.5 rounded border', k === 'notice' ? 'rounded-full border-transparent bg-[var(--c2)]' : LOOK[k])} />{l}</button>)}</div>
      <Load query={query}>{(beds) => (!beds.length ? <Empty icon={BedDouble} title="No rooms yet" action={can('facilities', 'create') && <Button as={Link} kind="primary" to="/r/rooms">Set up rooms</Button>}>Add blocks, floors and rooms first.</Empty> : (
        Object.entries(groupBy(beds, (b) => `${b.facility_id}|${b.block_id}`)).map(([key, inBlock]) => (
          <section key={key} className="mb-7">
            <h2 className="mb-3 text-lg">{inBlock[0].block}{me.facilities.length > 1 && <span className="font-normal text-soft">, {inBlock[0].facility}</span>}</h2>
            <div className="divide-y divide-line rounded-xl border border-line bg-surface">{Object.entries(groupBy(inBlock, (b) => b.floor_id)).sort((a, b) => a[1][0].level - b[1][0].level).map(([id, onFloor]) => (
              <div key={id} className="grid gap-3 p-4 md:grid-cols-[8rem_1fr]">
                <div><h3 className="text-[15px]">{onFloor[0].floor}</h3><p className="num text-sm text-soft">{onFloor.filter((b) => b.status === 'occupied').length} of {onFloor.length} full</p></div>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">{Object.values(groupBy(onFloor, (b) => b.room_id)).map((room) => (
                  <div key={room[0].room_id} className={cx('rounded-lg bg-sunken/70 p-2.5', !room.some(match) && 'opacity-30')}>
                    <div className="mb-2 flex items-center justify-between gap-1"><RoomTag>{room[0].number}</RoomTag><span className="flex items-center gap-1 text-xs text-soft" title={`${humanize(room[0].type)}${room[0].ac ? ', AC' : ''}`}>{room[0].ac ? <AirVent className="size-3.5" aria-label="AC" /> : null}{humanize(room[0].type)}</span></div>
                    <div className="flex flex-wrap gap-1.5">{room.map((b) => <Bed key={b.id} bed={b} onPick={setBed} />)}</div>
                  </div>
                ))}</div>
              </div>
            ))}</div>
          </section>
        ))
      ))}</Load>
      {bed && <Dialog title={<RoomTag>{`${bed.number}-${bed.code}`}</RoomTag>} sub={`${bed.block}, ${bed.floor}, ${humanize(bed.type)}${bed.ac ? ', AC' : ''}`} onClose={() => setBed(null)} footer={<>
        {has('beds') && <Button onClick={() => { setDialog({ view: bed.id }); setBed(null); }}>Bed details</Button>}
        {bed.resident_id && <Button kind="primary" onClick={() => navigate(`/residents/${bed.resident_id}`)}>Open resident</Button>}
        {bed.status === 'available' && can('residents', 'create') && <><Button onClick={() => { setDialog({ create: 'bookings', bed }); setBed(null); }}>Reserve</Button><Button kind="primary" onClick={() => { setDialog({ create: 'allotments', bed }); setBed(null); }}>Check in</Button></>}
      </>}><div className="flex items-center justify-between gap-3"><div><p className="text-lg font-semibold">{bed.resident ?? (bed.booked_from ? 'Reserved' : 'No one is here')}</p>{bed.exit_on && <p className="text-soft">Leaving on {date(bed.exit_on)}</p>}{bed.booked_from && <p className="text-soft">Arriving on {date(bed.booked_from)}</p>}</div><Status value={bed.status} /></div></Dialog>}
      {dialog?.create && <CreateDialog resource={dialog.create} initial={{ bed_id: dialog.bed.id }} onClose={() => setDialog(null)} />}
      {dialog?.view && <RecordDrawer resource="beds" id={dialog.view} onClose={() => setDialog(null)} />}
    </>
  );
}

const pct = (n, total) => (total ? Math.round(((n ?? 0) / total) * 1000) / 10 : 0);
function Change({ now, before }) {
  if (now == null || before == null || now === before) return null;
  const d = Math.round((now - before) * 10) / 10; const Arrow = d > 0 ? ArrowUp : ArrowDown;
  return <span title={`${d > 0 ? 'Up' : 'Down'} ${Math.abs(d)} points since the end of last month`} className={cx('num inline-flex items-center gap-0.5 text-sm font-semibold', d > 0 ? 'text-good' : 'text-bad')}><Arrow className="size-4" aria-hidden />{Math.abs(d)}%</span>;
}
const MoreLink = ({ to, children }) => <Link to={to} className="-my-2 inline-flex items-center gap-1 py-2 text-sm font-semibold text-brand-text hover:underline">{children}<ArrowRight className="size-4" aria-hidden /></Link>;
const Heading = ({ icon: Icon, children }) => <h2 className="flex items-center gap-2.5 text-lg"><Icon className="size-5 shrink-0 text-brand-text" aria-hidden />{children}</h2>;

function TrendCard({ trend }) {
  const [span, setSpan] = useState(6); const rows = trend.slice(-span); const long = (m) => monthName(m, 'long');
  const columns = [{ key: 'month', label: 'Month', show: (r) => long(r.month) }, { key: 'occupied', label: 'Beds filled' }, { key: 'percent', label: 'Occupancy', show: (r) => `${r.percent}%` }];
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 shadow-low">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><Heading icon={ChartColumn}>Occupancy trend</Heading><p className="mt-0.5 text-sm text-soft">Beds filled on the last day of each month</p></div>
        <div className="flex items-center gap-2">
          <div role="group" aria-label="Period" className="flex rounded-full bg-sunken p-1">{[6, 12].map((n) => <button key={n} type="button" aria-pressed={span === n} onClick={() => setSpan(n)} className={cx('rounded-full px-4 py-1.5 text-sm font-medium whitespace-nowrap', span === n ? 'btn-brand text-on-brand shadow-low' : 'text-soft hover:text-ink')}>{n} months</button>)}</div>
          <IconButton label="Download the occupancy trend as CSV" icon={Download} onClick={() => saveCsv(`Occupancy trend ${span} months`, columns, rows)} />
        </div>
      </div>
      <div className="mt-2 -ml-1"><AreaTrend rows={rows} x="month" y="percent" label="Occupancy" title={long} axisLabel={(m) => monthName(m)} /></div>
    </section>
  );
}

function Breakdown({ title, icon, rows, nameLabel, name, glyph: Glyph, to }) {
  const th = 'px-3 py-2.5 text-right font-medium whitespace-nowrap';
  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-line bg-surface shadow-low">
      <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3"><Heading icon={icon}>{title}</Heading>{to && <MoreLink to={to}>View all</MoreLink>}</div>
      {!rows.length ? <Empty icon={BedDouble} title="No beds yet" /> : (<>
        <ul className="divide-y divide-line border-t border-line sm:hidden">{rows.map((r) => { const p = pct(r.occupied, r.total); return (
          <li key={r.name} className="px-5 py-3"><div className="flex items-baseline justify-between gap-3"><span className="font-medium">{name(r)}</span><span className="num font-semibold">{p}%</span></div><span aria-hidden className="mt-2 block h-2 overflow-hidden rounded-full bg-sunken"><span className="block h-full rounded-full bg-brand" style={{ width: `${p}%` }} /></span><p className="num mt-1.5 text-sm text-soft">{number(r.occupied ?? 0)} of {number(r.total)} occupied, {number(r.vacant ?? 0)} vacant</p></li>
        ); })}</ul>
        <div className="overflow-x-auto max-sm:hidden"><table className="w-full min-w-[32rem] text-[15px]">
          <thead className="bg-sunken/70 text-sm text-soft"><tr><th className="py-2.5 pr-3 pl-5 text-left font-medium whitespace-nowrap">{nameLabel}</th><th className={th}>Total beds</th><th className={th}>Occupied</th><th className={th}>Vacant</th><th className="py-2.5 pr-5 pl-4 text-left font-medium">Occupancy</th></tr></thead>
          <tbody className="divide-y divide-line">{rows.map((r) => { const p = pct(r.occupied, r.total); return (
            <tr key={r.name}>
              <td className="py-3 pr-3 pl-5"><span className="flex items-center gap-3">{Glyph && <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-wash text-brand-text"><Glyph className="size-5" /></span>}<span className="font-medium">{name(r)}</span></span></td>
              <td className="num px-3 text-right">{number(r.total)}</td><td className="num px-3 text-right">{number(r.occupied ?? 0)}</td><td className="num px-3 text-right" title={r.reserved || r.unavailable ? `${r.reserved ?? 0} reserved, ${r.unavailable ?? 0} not in use` : undefined}>{number(r.vacant ?? 0)}</td>
              <td className="py-3 pr-5 pl-4"><span className="flex items-center gap-3"><span aria-hidden className="h-2 w-20 shrink-0 overflow-hidden rounded-full bg-sunken lg:max-[1439px]:w-48"><span className="block h-full rounded-full bg-brand" style={{ width: `${p}%` }} /></span><span className="num w-12 text-right font-semibold">{p}%</span></span></td>
            </tr>
          ); })}</tbody>
        </table></div>
      </>)}
    </section>
  );
}

const Suitcase = () => (
  <svg aria-hidden viewBox="0 0 150 92" className="pointer-events-none -my-5 h-[5.5rem] shrink-0 self-end max-[1439px]:hidden">
    <path d="M14 92c-2-18 4-30 16-36-2 14-5 26-8 36zM30 92c4-14 12-22 22-24-6 10-10 18-12 24z" fill="color-mix(in oklab, var(--brand) 45%, transparent)" />
    <path d="M64 30V16a6 6 0 0 1 6-6h12a6 6 0 0 1 6 6v14" fill="none" stroke="color-mix(in oklab, var(--brand) 80%, #0b2a40)" strokeWidth="5" strokeLinecap="round" />
    <rect x="52" y="28" width="48" height="58" rx="9" fill="var(--brand)" /><path d="M64 36v42M88 36v42" stroke="#fff" strokeOpacity=".45" strokeWidth="4" strokeLinecap="round" />
    <circle cx="61" cy="88" r="3.5" fill="color-mix(in oklab, var(--brand) 70%, #0b2a40)" /><circle cx="91" cy="88" r="3.5" fill="color-mix(in oklab, var(--brand) 70%, #0b2a40)" />
    <path d="M120 92c0-16 6-28 18-34-4 12-8 24-10 34zM110 92c-4-10-4-20 2-28 2 10 2 20 0 28z" fill="color-mix(in oklab, var(--brand) 40%, transparent)" />
  </svg>
);
const Exit = () => (
  <svg aria-hidden viewBox="0 0 150 92" className="pointer-events-none -my-5 h-[5.5rem] shrink-0 self-end max-[1439px]:hidden">
    <rect x="40" y="6" width="56" height="86" rx="3" fill="color-mix(in oklab, var(--good) 30%, transparent)" />
    <path d="M46 12h44v80H46z" fill="color-mix(in oklab, var(--good) 22%, var(--surface))" />
    <path d="M46 12l30 6v74l-30-0z" fill="var(--good)" fillOpacity=".75" /><circle cx="70" cy="56" r="2.6" fill="#fff" fillOpacity=".8" />
    <path d="M114 92h20l-3-16h-14z" fill="color-mix(in oklab, var(--good) 60%, #3a2a1a)" fillOpacity=".7" />
    <path d="M124 76c-8-6-10-16-6-24 6 6 8 14 6 24zM124 76c6-8 14-10 20-8-4 6-10 9-20 8zM124 76c-2-12 2-22 10-28 2 10-2 20-10 28z" fill="var(--good)" fillOpacity=".55" />
  </svg>
);
function Upcoming({ tone, icon: Icon, title, rows, none, many, columns, art: Art }) {
  const [open, setOpen] = useState(false); const next = rows[0]; const good = tone === 'good';
  return (
    <section className={cx('relative flex min-h-28 min-w-0 flex-wrap items-center gap-4 overflow-hidden rounded-2xl border bg-linear-to-r to-surface p-5 shadow-low', good ? 'border-good/20 from-good-wash' : 'border-brand/20 from-brand-wash')}>
      <span aria-hidden className={cx('grid size-12 shrink-0 place-items-center rounded-xl', good ? 'bg-good/15 text-good' : 'bg-brand-soft text-brand-text')}><Icon className="size-6" /></span>
      <div className="relative z-10 min-w-0 flex-1 basis-48"><h2 className="text-lg">{title}</h2><p className="text-sm text-soft">{next ? <><span className="num font-semibold text-ink">{number(rows.length)}</span> {many}. Next: {next.name}, {date(next.date)}</> : none}</p></div>
      <Art />
      {next && <Button className="relative z-10 shrink-0 rounded-full bg-surface max-sm:w-full" onClick={() => setOpen(true)}>View details<ArrowRight className="size-4" aria-hidden /></Button>}
      {open && <Dialog title={title} sub={`${number(rows.length)} ${many}`} onClose={() => setOpen(false)}><div className="-mx-5 -my-4"><PlainTable columns={columns} rows={rows} /></div></Dialog>}
    </section>
  );
}

export function OccupancySummary() {
  const query = useApi('/occupancy/summary'); const { me } = useSession();
  const people = (label) => [{ key: 'name', label: 'Resident', show: (r) => <Link className="font-medium hover:text-brand-text" to={`/residents/${r.resident_id}`}>{r.name}</Link> }, { key: 'room', label: 'Bed', show: (r) => <RoomTag>{r.room}</RoomTag> }, { key: 'date', label, right: true, show: (r) => date(r.date) }];
  return (
    <>
      <PageHeader title="Occupancy summary" about="Real-time occupancy overview of your hostel"><span className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-medium shadow-low"><CalendarDays className="size-4 text-brand-text" aria-hidden />Today, {date(new Date().toLocaleDateString('en-CA'))}</span></PageHeader>
      <Load query={query}>{(o) => { const t = o.total; const now = o.trend.at(-1)?.percent; const before = o.trend.at(-2)?.percent; return (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <TintStat tone="brand" icon={BedDouble} art={BedDouble} label="Total beds" value={number(t.total ?? 0)} note={t.reserved ? `${number(t.reserved)} reserved` : me.facilities.length > 1 ? `Across ${me.facilities.length} facilities` : null} />
            <TintStat tone="good" icon={UsersRound} art={BedDouble} label="Occupied" value={number(t.occupied ?? 0)} trend={<Change now={now} before={before} />} note={`${pct(t.occupied, t.total)}% occupancy`} />
            <TintStat tone="info" icon={BedSingle} art={BedDouble} label="Vacant" value={number(t.vacant ?? 0)} note={`${pct(t.vacant, t.total)}% available`} />
            <TintStat tone="bad" icon={Ban} art={BedDouble} label="Not in use" value={number(t.unavailable ?? 0)} note={`${pct(t.unavailable, t.total)}%`} />
          </div>
          <TrendCard trend={o.trend} />
          <div className="grid gap-5 min-[1440px]:grid-cols-2">
            <Breakdown title="By facility" icon={Building2} glyph={Building2} nameLabel="Facility" name={(r) => r.name} rows={o.byFacility} to="/r/facilities" />
            <Breakdown title="By room type" icon={DoorClosed} nameLabel="Room type" name={(r) => humanize(r.name)} rows={o.byType} to="/occupancy" />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <Upcoming tone="brand" icon={CalendarDays} art={Suitcase} title="Arriving" rows={o.arriving} none="No upcoming arrivals" many={o.arriving.length === 1 ? 'reserved bed' : 'reserved beds'} columns={people('Check-in')} />
            <Upcoming tone="good" icon={DoorOpen} art={Exit} title="Leaving" rows={o.leaving} none="No upcoming departures" many={o.leaving.length === 1 ? 'resident has given notice' : 'residents have given notice'} columns={people('Exit date')} />
          </div>
        </div>
      ); }}</Load>
    </>
  );
}

const pick = (label, value, set, options) => <select aria-label={label} className="input w-full min-w-0 sm:w-auto" value={value} onChange={(e) => set(e.target.value)}><option value="">{label}: any</option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
export function BedSearch() {
  const { meta, can } = useSession(); const [q, setQ] = useState({ type: '', ac: '', gender: '', sharing: '', max: '' }); const [bed, setBed] = useState(null); const [page, setPage] = useState(1); const set = (k) => (v) => { setQ({ ...q, [k]: v }); setPage(1); }; const reserve = can('residents', 'create');
  const query = useApi(`/occupancy/search?${new URLSearchParams(q)}`); const types = (meta.waitlist?.fields.room_type.options ?? ['single', 'double', 'triple', 'dormitory']).map((t) => (typeof t === 'object' ? [t.value, t.label] : [t, humanize(t)]));
  return (
    <>
      <PageHeader title="Find a vacant bed" about="Useful when someone calls to ask what is free." />
      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">{pick('Room type', q.type, set('type'), types)}{pick('AC', q.ac, set('ac'), [['1', 'AC'], ['0', 'Non-AC']])}{pick('Gender', q.gender, set('gender'), [['male', 'Male'], ['female', 'Female']])}{pick('Beds', q.sharing, set('sharing'), [1, 2, 3, 4, 5, 6, 8, 10].map((n) => [String(n), `${n} in room`]))}<label className="relative col-span-2 sm:w-56"><span aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-soft">₹</span><input type="number" min="0" inputMode="numeric" className="input w-full pl-8" placeholder="Most rent per month" aria-label="Most rent per month in rupees" value={q.max} onChange={(e) => set('max')(e.target.value)} /></label></div>
      <Load query={query}>{(all) => {
        const pages = Math.max(Math.ceil(all.length / PAGE_SIZE), 1); const at = Math.min(page, pages); const rows = all.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE); const go = (n) => { setPage(n); window.scrollTo({ top: 0 }); };
        if (!all.length) return <Card flush><Empty icon={BedDouble} title="No vacant bed matches this">Try fewer filters or a higher rent.</Empty></Card>;
        return <>
          <p className="mb-3 px-1 text-sm text-soft"><span className="num font-semibold text-ink">{number(all.length)}</span> {all.length === 1 ? 'bed is' : 'beds are'} free</p>
          <ul className="grid grid-cols-1 gap-3 sm:hidden">{rows.map((r) => (
            <li key={r.id} className="min-w-0 rounded-2xl border border-line bg-surface p-4 shadow-low">
              <div className="flex items-start gap-3">
                <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-wash text-brand-text"><BedDouble className="size-6" /></span>
                <div className="min-w-0 flex-1"><p className="text-[17px] leading-snug font-semibold">Bed {r.bed}</p><p className="mt-0.5 flex items-center gap-1 truncate text-sm text-soft"><MapPin className="size-3.5 shrink-0" aria-hidden />{r.facility}</p><p className="truncate text-sm text-faint">{r.block}, {r.floor}</p></div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-sunken px-2.5 text-xs font-medium">{humanize(r.type)}</span>
                <span className={cx('inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium', r.ac ? 'bg-info-wash text-info' : 'bg-sunken')}><AirVent className="size-3.5" aria-hidden />{r.ac ? 'AC' : 'Non-AC'}</span>
                <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-sunken px-2.5 text-xs font-medium"><UsersRound className="size-3.5" aria-hidden />{number(r.sharing)} in room</span>
                {r.bath && <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-sunken px-2.5 text-xs font-medium"><Bath className="size-3.5" aria-hidden />{humanize(r.bath)} bath</span>}
              </div>
              <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-dashed border-line-strong pt-3.5">
                <div className="min-w-0"><p className="text-xs text-faint">Per month from</p><p className="num text-lg font-semibold">{r.price ? money(Math.round(r.price)) : 'No fee plan'}</p></div>
                {reserve && <Button kind="primary" onClick={() => setBed(r)}>Reserve</Button>}
              </div>
            </li>
          ))}</ul>
          {all.length > PAGE_SIZE && <div className="mt-3 rounded-2xl border border-line bg-surface shadow-low sm:hidden [&>nav]:border-0"><Pager page={at} size={PAGE_SIZE} total={all.length} onPage={go} /></div>}
          <Card flush className="max-sm:hidden"><PlainTable rows={rows} columns={[{ key: 'bed', label: 'Bed', show: (r) => <RoomTag>{r.bed}</RoomTag> }, { key: 'facility', label: 'Facility', show: (r) => <>{r.facility}<span className="block text-sm text-soft">{r.block}, {r.floor}</span></> }, { key: 'type', label: 'Room', show: (r) => `${humanize(r.type)}, ${r.ac ? 'AC' : 'non-AC'}` }, { key: 'bath', label: 'Bathroom', show: (r) => humanize(r.bath) || '–' }, { key: 'sharing', label: 'Beds in room', right: true, show: (r) => number(r.sharing) }, { key: 'price', label: 'Per month from', right: true, show: (r) => (r.price ? money(Math.round(r.price)) : 'No fee plan') }, ...(reserve ? [{ key: 'go', label: '', right: true, show: (r) => <Button small onClick={() => setBed(r)}>Reserve</Button> }] : [])]} /><Pager page={at} size={PAGE_SIZE} total={all.length} onPage={go} /></Card>
        </>;
      }}</Load>
      {bed && <CreateDialog resource="bookings" initial={{ bed_id: bed.id }} onClose={() => setBed(null)} />}
    </>
  );
}
