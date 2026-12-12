import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowLeftRight, BedDouble, FileText, IndianRupee, Pencil, ScrollText } from 'lucide-react';
import { CreateDialog, Details, EditDialog, RecordDrawer, Timeline, useActions } from '../components/Record.jsx';
import { ResourceList } from '../components/ResourceList.jsx';
import { Avatar, Button, Card, Empty, Load, Note, PlainTable, RoomTag, Stat, Stats, Status, Tabs } from '../components/ui.jsx';
import { download, useApi } from '../lib/api.js';
import { date, label, money } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';

/** Running account with every debit and credit. */
export function Ledger({ id, resident }) {
  const query = useApi(`/ledger/${id}`);
  return (
    <Load query={query}>{(s) => (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-soft">{s.closing > 0 ? <>Balance due <strong className="text-ink">{money(s.closing)}</strong></> : s.closing < 0 ? <>Advance held <strong className="text-ink">{money(-s.closing)}</strong></> : 'No dues'}{s.deposit > 0 && <>, security deposit <strong className="text-ink">{money(s.deposit)}</strong></>}</p><Button small icon={FileText} onClick={() => download(`/ledger/${id}/pdf`, { view: true })}>Statement</Button></div>
        <div className="rounded-xl border border-line bg-surface"><PlainTable rows={[...s.rows].reverse()} empty="No entries yet" columns={[{ key: 'date', label: 'Date', show: (r) => <span className="whitespace-nowrap">{date(r.date)}</span> }, { key: 'description', label: 'Description' }, { key: 'debit', label: resident ? 'Charged' : 'Debit', right: true, show: (r) => (r.debit ? money(r.debit) : '') }, { key: 'credit', label: resident ? 'Paid' : 'Credit', right: true, show: (r) => (r.credit ? money(r.credit) : '') }, { key: 'balance', label: 'Balance', right: true, show: (r) => money(r.balance) }]} /></div>
      </div>
    )}</Load>
  );
}

const LINKED = [['Complaints', 'complaints'], ['Leave', 'leaves'], ['Attendance', 'attendance'], ['Visitors', 'visitors'], ['Parcels', 'parcels'], ['Fines', 'fines'], ['Discipline', 'discipline'], ['Issued items', 'issued_items'], ['Laundry', 'laundry_orders'], ['Guest house', 'guest_bookings']];

export function ResidentPage() {
  const { id } = useParams(); const navigate = useNavigate(); const { meta, can, has } = useSession(); const query = useApi(`/r/residents/${id}`, { placeholderData: undefined }); const r = query.data;
  const [tab, setTab] = useState('profile'); const [dialog, setDialog] = useState(null); const acts = useActions('residents', r ?? {});
  const stays = useApi(has('allotments') && `/r/allotments?f_resident_id=${id}`); const bookings = useApi(has('bookings') && `/r/bookings?f_resident_id=${id}&f_status=reserved`);
  const stay = stays.data?.rows.find((s) => s.status === 'active'); const booking = bookings.data?.rows[0]; const stayActs = useActions('allotments', stay ?? {}); const bookActs = useActions('bookings', booking ?? {}, () => {});
  const linked = LINKED.filter(([, k]) => has(k)); const money_ = can('billing');
  const tabs = [{ value: 'profile', label: 'Profile' }, { value: 'stay', label: 'Stay' }, ...(money_ ? [{ value: 'account', label: 'Account' }, { value: 'invoices', label: 'Invoices' }, { value: 'payments', label: 'Payments' }] : []), ...linked.map(([l, k]) => ({ value: k, label: l })), { value: 'history', label: 'History' }];
  return (
    <Load query={query}>{(x) => (
      <>
        <Button kind="ghost" small icon={ArrowLeft} className="mb-2 -ml-3" onClick={() => navigate('/r/residents')}>All residents</Button>
        <header className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-4">
          <Avatar name={x.name} photo={x.photo} size="size-16 text-xl" />
          <div className="min-w-0 flex-1 basis-60"><div className="flex flex-wrap items-center gap-2.5"><h1 className="text-[1.6rem] leading-tight">{x.name}</h1><Status value={x.status} text={label(meta.residents.fields.status, x.status)} /></div><p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-soft"><RoomTag>{x.bed_id__label}</RoomTag><a className="hover:text-brand-text" href={`tel:+91${x.phone}`}>{x.phone}</a><span>{x.facility_id__label}</span></p></div>
          <div className="flex flex-wrap gap-2">
            {x._edit && <Button icon={Pencil} onClick={() => setDialog('edit')}>Edit</Button>}{acts.buttons()}
            {can('charges', 'create') && <Button icon={ScrollText} onClick={() => setDialog('charges')}>Add charge</Button>}
            {can('billing', 'create') && <Button kind="primary" icon={IndianRupee} onClick={() => setDialog('payments')}>Record payment</Button>}
          </div>
        </header>
        {money_ && <Stats><Stat label={x.balance < 0 ? 'Advance held' : 'Balance due'} value={money(Math.abs(x.balance ?? 0))} tone={x.balance > 0 ? 'bad' : undefined} /><Stat label="Fee plan" value={stay?.fee_plan_id__label ?? '–'} /><Stat label="Staying since" value={stay ? date(stay.start_date) : '–'} note={stay?.expected_exit ? `Leaving ${date(stay.expected_exit)}` : undefined} /></Stats>}
        <Tabs label="Resident sections" items={tabs} value={tab} onChange={setTab} />
        {tab === 'profile' && <Card><Details meta={meta.residents} row={x} skip={['status', 'photo', 'bed_id', 'balance']} /></Card>}
        {tab === 'stay' && <div className="space-y-5">
          {booking && <Note title={`Bed ${booking.bed_id__label} is reserved from ${date(booking.check_in)}`} action={<div className="flex flex-wrap gap-2">{bookActs.buttons({ small: true })}</div>}>{booking.fee_plan_id__label}</Note>}
          {stay ? <Card title={<span className="flex items-center gap-3">Current stay <RoomTag>{stay.bed_id__label}</RoomTag></span>} action={<div className="flex flex-wrap gap-2 py-1">{stayActs.buttons({ small: true })}<Button small onClick={() => setDialog({ stay: stay.id })}>Details</Button></div>}><Details meta={meta.allotments} row={stay} skip={['status', 'resident_id', 'bed_id']} /></Card>
            : has('allotments') && !booking && <Card><Empty icon={BedDouble} title="Not checked in" action={can('residents', 'create') && x.status !== 'blocked' && <div className="flex flex-wrap justify-center gap-2"><Button icon={ArrowLeftRight} onClick={() => setDialog('bookings')}>Reserve a bed</Button><Button kind="primary" icon={BedDouble} onClick={() => setDialog('allotments')}>Check in</Button></div>}>Give this person a bed and a fee plan to start the stay.</Empty></Card>}
          {stays.data?.rows.some((s) => s.status !== 'active') && <Card title="Earlier stays" flush><PlainTable rows={stays.data.rows.filter((s) => s.status !== 'active')} columns={[{ key: 'bed', label: 'Bed', show: (s) => <RoomTag>{s.bed_id__label}</RoomTag> }, { key: 'from', label: 'From', show: (s) => date(s.start_date) }, { key: 'to', label: 'To', show: (s) => date(s.end_date) }, { key: 'why', label: 'Reason', show: (s) => s.exit_reason?.replace(/_/g, ' ') }, { key: 'go', label: '', right: true, show: (s) => <Button small onClick={() => setDialog({ stay: s.id })}>Details</Button> }]} /></Card>}
        </div>}
        {tab === 'account' && <Ledger id={id} />}
        {[...linked.map(([, k]) => k), 'invoices', 'payments'].includes(tab) && <ResourceList key={tab} embedded resource={tab} fixed={{ f_resident_id: id }} initial={{ resident_id: Number(id) }} />}
        {tab === 'history' && <Card><Timeline path={`/r/residents/${id}/activity`} /></Card>}
        {acts.dialog}{stayActs.dialog}{bookActs.dialog}
        {dialog === 'edit' && <EditDialog resource="residents" row={x} onClose={() => setDialog(null)} />}
        {['charges', 'payments', 'bookings', 'allotments'].includes(dialog) && <CreateDialog resource={dialog} initial={{ resident_id: Number(id), ...(dialog === 'payments' && x.balance > 0 ? { amount: x.balance } : {}) }} onClose={() => setDialog(null)} />}
        {dialog?.stay && <RecordDrawer resource="allotments" id={dialog.stay} onClose={() => setDialog(null)} />}
      </>
    )}</Load>
  );
}
