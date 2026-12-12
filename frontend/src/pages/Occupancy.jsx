import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AirVent, Bath, BedDouble, MapPin, UsersRound } from 'lucide-react';
import { BedBar, ChartCard } from '../components/bars.jsx';
import { TimeChart } from '../components/charts.jsx';
import { CreateDialog, RecordDrawer } from '../components/Record.jsx';
import { Button, Card, Dialog, Empty, Load, PAGE_SIZE, PageHeader, Pager, PlainTable, RoomTag, Status, cx } from '../components/ui.jsx';
import { useApi } from '../lib/api.js';
import { date, humanize, money, monthName, monthShort, number } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';

const LOOK = {
  occupied: 'bg-[var(--c1)] text-white border-transparent', available: 'bg-surface border-line-strong border-dashed text-soft hover:border-brand-text hover:text-brand-text',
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

export function OccupancySummary() {
  const query = useApi('/occupancy/summary'); const pct = (r) => `${r.total ? Math.round(((r.occupied ?? 0) / r.total) * 100) : 0}%`;
  const cols = (name) => [{ key: 'name', label: name, show: (r) => humanize(r.name) }, { key: 'total', label: 'Beds', right: true }, { key: 'occupied', label: 'Occupied', right: true }, { key: 'reserved', label: 'Reserved', right: true }, { key: 'vacant', label: 'Vacant', right: true }, { key: 'unavailable', label: 'Not in use', right: true }, { key: 'p', label: 'Full', right: true, show: pct }];
  const people = (label) => [{ key: 'name', label: 'Resident', show: (r) => <Link className="font-medium hover:text-brand-text" to={`/residents/${r.resident_id}`}>{r.name}</Link> }, { key: 'room', label: 'Bed', show: (r) => <RoomTag>{r.room}</RoomTag> }, { key: 'date', label, right: true, show: (r) => date(r.date) }];
  return (
    <>
      <PageHeader title="Occupancy summary" />
      <Load query={query}>{(o) => <div className="grid gap-5 lg:grid-cols-2">
        <Card title="All beds" className="lg:col-span-2"><BedBar data={o.total} legend /></Card>
        <ChartCard className="lg:col-span-2" title="Occupancy over 12 months" note="Beds filled on the last day of each month" rows={o.trend} columns={[{ key: 'month', label: 'Month', show: (r) => monthName(r.month, 'long') }, { key: 'occupied', label: 'Beds filled', right: true }, { key: 'percent', label: 'Full', right: true, show: (r) => `${r.percent}%` }]}>
          <TimeChart rows={o.trend} x="month" title={(m) => monthName(m, 'long')} axisLabel={monthShort} domain={[0, 100]} format={(v) => `${v}%`} series={[{ key: 'percent', label: 'Occupancy', color: 'var(--c1)' }]} />
        </ChartCard>
        <Card title="By facility" flush><PlainTable columns={cols('Facility')} rows={o.byFacility} /></Card>
        <Card title="By room type" flush><PlainTable columns={cols('Type')} rows={o.byType} /></Card>
        <Card title="Arriving" flush><PlainTable columns={people('Check-in')} rows={o.arriving} empty="No upcoming bookings" /></Card>
        <Card title="Leaving" flush><PlainTable columns={people('Exit date')} rows={o.leaving} empty="No one has given notice" /></Card>
      </div>}</Load>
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
