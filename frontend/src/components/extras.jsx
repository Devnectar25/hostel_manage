// Small per-module additions to the shared record panel and workflow forms.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Check, Download, FileDown, FileText, Phone, Settings, Users } from 'lucide-react';
import { api, download, useApi } from '../lib/api.js';
import { isNative } from '../lib/native.js';
import { date, dateTime, humanize, money, monthName } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';
import { toast } from '../lib/toast.js';
import { Bars } from './bars.jsx';
import { Badge, Button, Dialog, Load, Note, PlainTable, Status, cx } from './ui.jsx';
import { PrintPassButton } from './Printer.jsx';
import { BuildingSetup } from './BuildingSetup.jsx';
import { FacilityStaffDialog } from './FacilityStaff.jsx';

const Pdf = ({ path, children }) => <Button icon={FileText} onClick={() => download(path, { view: true })}>{children}</Button>;
export const Qr = ({ text, className = 'size-44' }) => <img src={`/api/qr?text=${encodeURIComponent(text)}`} alt={`QR code ${text}`} className={cx('rounded-lg bg-white p-2', className)} />;
const Pass = ({ row, children, print }) => (row.pass_code ? <div className="flex flex-wrap items-center gap-5 rounded-xl bg-brand-wash p-4"><Qr text={row.pass_code} className="size-36" /><div><p className="text-sm text-soft">{children}</p><p className="num text-2xl font-semibold tracking-wide">{row.pass_code}</p>{print && <PrintPassButton pass={print} id={row.id} small className="mt-3" />}</div></div> : null);
const PRINTABLE = ['approved', 'expected', 'waiting', 'inside'];

export function VisitorPass({ id, code, name, onClose }) {
  return (
    <Dialog title="Visitor pass" sub={name} onClose={onClose} footer={<><Button onClick={onClose}>Done</Button>{!isNative() && <Button icon={FileDown} onClick={() => download(`/visitors/${id}/pass.pdf`)}>Save PDF</Button>}<PrintPassButton pass="visitors" id={id} kind="primary" /></>}>
      <div className="grid place-items-center gap-2 pb-2 text-center">
        <Qr text={code} className="size-56 ring-1 ring-line" />
        <p className="num mt-1 text-2xl font-bold tracking-[0.12em]">{code}</p>
        <p className="max-w-xs text-sm text-soft">Print the pass or let the visitor take a photo of it. Scan this code at the gate when they leave.</p>
      </div>
    </Dialog>
  );
}

const line = (label, value, strong) => <div className={cx('flex justify-between gap-4 py-1.5', strong && 'border-t border-line pt-2.5 font-semibold')}><span className={strong ? '' : 'text-soft'}>{label}</span><span className="num">{value}</span></div>;
export const SettlementLines = ({ s }) => (
  <div>
    {line('Dues before check-out', money(s.balance))}
    {s.unbilled > 0 && line('Fees not yet billed', money(s.unbilled))}
    {s.electricity > 0 && line('Electricity not yet billed', money(s.electricity))}
    {s.damage > 0 && line('Damage charges', money(s.damage))}
    {s.unused > 0 && line('Unused fees returned', `− ${money(s.unused)}`)}
    {s.rebate > 0 && line('Rebate for skipped meals', `− ${money(s.rebate)}`)}
    {s.deposit > 0 && line('Security deposit', `− ${money(s.deposit)}`)}
    {line(s.net < 0 ? 'Refund to resident' : 'Amount to recover', money(Math.abs(s.net)), true)}
  </div>
);
function SettlementPreview({ stay, values }) {
  const damages = (values.damages ?? []).filter((d) => d.amount > 0); const reading = values.final_reading ?? '';
  const query = useApi(/^\d{4}-\d{2}-\d{2}$/.test(values.exit_date ?? '') && `/stays/${stay}/settlement?exit_date=${values.exit_date}&damages=${encodeURIComponent(JSON.stringify(damages))}${reading === '' ? '' : `&reading=${encodeURIComponent(reading)}`}`);
  return <section className="mt-5 rounded-xl border border-line bg-sunken/60 p-4"><h3 className="mb-1 text-base">Settlement</h3>{query.isError ? <p className="text-bad">{query.error.message}</p> : query.data ? <><SettlementLines s={query.data} />{query.data.issued.length > 0 && <Note tone="warn" className="mt-3">Still with the resident: {query.data.issued.map((i) => [i.item, i.identifier].filter(Boolean).join(' ')).join(', ')}</Note>}</> : <p className="text-soft">Choose an exit date to see the amounts.</p>}</section>;
}
function RulesOtp({ stay }) {
  const [sent, setSent] = useState(null); const home = useApi('/my/home');
  const send = async () => { try { setSent(await api.post('/my/rules-otp', { stay_id: stay })); } catch (e) { toast(e.message, 'bad'); } };
  return <div className="mb-4 space-y-3"><p className="max-h-60 overflow-y-auto rounded-xl bg-sunken p-4 whitespace-pre-wrap">{home.data?.rules}</p><div className="flex flex-wrap items-center gap-3"><Button small onClick={send}>{sent ? 'Send again' : 'Send code to my mobile'}</Button>{sent?.dev_code && <span className="text-sm text-soft">Test code: <strong className="num text-ink">{sent.dev_code}</strong></span>}</div></div>;
}

/** Extra content or starting values for workflow forms, keyed by resource.action. */
/** `data` answers a step from the record itself, so it runs without showing its form. */
export const ACTION_SETUP = {
  'enquiries.convert': (row) => ({ data: row.gender ? { gender: row.gender } : undefined }),
  'allotments.checkout': (row) => ({ initial: { items: (row.in_items ?? []).map((i) => ({ item: i.item, qty: i.qty, condition: i.condition })) }, aside: (values) => <SettlementPreview stay={row.id} values={values} /> }),
  'allotments.transfer': (row, a) => ({ fields: { ...a.fields, bed_id: { ...a.fields.bed_id, params: { ...a.fields.bed_id.params, resident: row.resident_id } } } }),
  'allotments.accept_rules': (row) => ({ before: <RulesOtp stay={row.id} /> }),
  'emergencies.steps': (row, a) => ({ fields: { done: { ...a.fields.done, checklist: (row.steps ?? []).map((s) => ({ value: s.text, label: s.text })) } }, initial: { done: (row.steps ?? []).filter((s) => s.done).map((s) => s.text) } }),
  'laundry_orders.pickup': () => ({ initial: { items: [{ qty: 1 }] } }),
  'discipline.decide': (row) => ({ initial: { action: row.suggested } }),
  'suggestions.respond': (row) => ({ initial: { response: row.response } }),
};

function Responder({ row }) {
  const r = row.responder;
  const call = (who, name, phone) => phone && <a key={who} href={`tel:+91${phone}`} className="flex items-center gap-3 rounded-lg bg-surface px-3 py-2 hover:bg-sunken"><Phone className="size-4 text-bad" aria-hidden /><span className="flex-1"><span className="block text-sm text-soft">{who}</span>{name}</span><span className="num font-semibold">{phone}</span></a>;
  return <div className="space-y-4">
    {r && <section className="space-y-2 rounded-xl bg-bad-wash p-4 text-ink">{call('Resident', row.resident_id__label, r.phone)}{call(`Emergency contact${r.emergency_relation ? `, ${r.emergency_relation}` : ''}`, r.emergency_name, r.emergency_phone)}{call('Parent or guardian', r.guardian_name, r.guardian_phone)}{r.medical_notes && <p><strong>Medical notes:</strong> {r.medical_notes}</p>}</section>}
    {row.latitude != null && <p><a className="text-brand-text underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${row.latitude},${row.longitude}`}>Open location on the map</a></p>}
    {row.steps?.length > 0 && <section><h3 className="mb-2 text-base">Response checklist</h3><ul className="space-y-1.5">{row.steps.map((s) => <li key={s.text} className="flex items-start gap-2.5"><span className={cx('mt-0.5 grid size-5 shrink-0 place-items-center rounded border', s.done ? 'border-good bg-good-wash text-good' : 'border-line-strong')}>{s.done && <Check className="size-3.5" aria-label="Done" />}</span>{s.text}</li>)}</ul></section>}
  </div>;
}
function Receipts({ row }) {
  const { client } = useSession(); const query = useApi(!client && `/notices/${row.id}/receipts`);
  if (client) return null;
  return <section><h3 className="mb-2 text-base">Read receipts</h3><Load query={query}>{(rows) => <div className="max-h-72 overflow-y-auto rounded-xl border border-line"><PlainTable columns={[{ key: 'name', label: 'Name' }, { key: 'portal', label: 'Type', show: (r) => humanize(r.portal) }, { key: 'read_at', label: 'Read', show: (r) => dateTime(r.read_at) || 'Not yet' }, { key: 'ack_at', label: 'Acknowledged', show: (r) => dateTime(r.ack_at) || '–' }]} rows={rows} empty="No one has received this yet" /></div>}</Load></section>;
}
const SurveyResults = ({ row }) => (
  <Load query={useApi(`/surveys/${row.id}/results`)}>{(s) => <section className="space-y-5"><p className="text-soft">{s.answered} of {s.invited} people answered ({s.rate}%)</p>{s.questions.map((q, i) => <div key={i}><h3 className="text-base">{q.question}</h3>{q.average != null && <p className="text-sm text-soft">Average {q.average} out of 5</p>}{q.counts && <Bars rows={q.counts.map((c) => ({ name: q.type === 'rating' ? `${c.label} of 5` : c.label, value: c.n }))} label="Answers" />}{q.texts && (q.texts.length ? <ul className="mt-2 max-h-48 space-y-1.5 overflow-y-auto">{q.texts.map((t, n) => <li key={n} className="rounded-lg bg-sunken px-3 py-2">{t}</li>)}</ul> : <p className="text-soft">No written answers yet</p>)}</div>)}{s.trend.length > 1 && <div><h3 className="mb-2 text-base">Average by month</h3><div className="rounded-xl border border-line"><PlainTable rows={s.trend.map((t) => ({ id: t.month, ...t }))} columns={[{ key: 'month', label: 'Month', show: (t) => monthName(t.month) }, ...s.questions.filter((q) => q.type === 'rating').map((q) => ({ key: q.question, label: q.question, right: true, show: (t) => t[q.question] ?? '–' }))]} /></div></div>}</section>}</Load>
);
const Settlement = ({ row }) => (row.settlement ? <section className="rounded-xl border border-line p-4"><div className="mb-1 flex flex-wrap items-center justify-between gap-2"><h3 className="text-base">Settlement</h3><Button small icon={Download} onClick={() => download(`/stays/${row.id}/settlement.pdf`, { view: true })}>Statement</Button></div><SettlementLines s={row.settlement} /></section> : row.agreement_at ? <Note tone="good">Hostel rules accepted on {date(row.agreement_at)}</Note> : row.status === 'active' ? <Note tone="warn">The resident has not accepted the hostel rules yet.</Note> : null);

function Repairs({ row }) {
  const { has } = useSession(); const query = useApi(has('complaints') && `/r/complaints?f_asset_id=${row.id}&size=50`);
  return query.data?.rows.length ? <section><h3 className="mb-2 text-base">Repair history</h3><ul className="divide-y divide-line rounded-xl border border-line">{query.data.rows.map((c) => <li key={c.id}><Link to={`/r/complaints/${c.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-sunken"><span><span className="block font-medium">{c.title}</span><span className="text-sm text-soft">{date(c.created_at)}</span></span><Status value={c.status} /></Link></li>)}</ul></section> : null;
}

/** Extra content above the details of a record, keyed by resource. */
export const EXTRAS = {
  invoices: ({ row }) => <div className="space-y-4"><Pdf path={`/invoices/${row.id}/pdf`}>View invoice</Pdf><div className="rounded-xl border border-line"><PlainTable columns={[{ key: 'description', label: 'Description' }, { key: 'amount', label: 'Amount', right: true, show: (l) => money(l.amount) }, { key: 'tax', label: 'GST', right: true, show: (l) => money(l.tax) }]} rows={row.lines ?? []} /></div></div>,
  assets: Repairs,
  payments: ({ row }) => <Pdf path={`/payments/${row.id}/pdf`}>View receipt</Pdf>,
  allotments: Settlement, emergencies: Responder, notices: Receipts, surveys: SurveyResults,
  leaves: ({ row }) => { const { client } = useSession(); return client ? <Pass row={row}>Show this pass at the gate</Pass> : ['approved', 'out'].includes(row.status) && <PrintPassButton pass="leaves" id={row.id}>Print leave pass</PrintPassButton>; },
  visitors: ({ row }) => { const { client } = useSession(); return client ? <Pass row={row}>Share this pass with your visitor</Pass> : <Pass row={row} print={PRINTABLE.includes(row.status) && 'visitors'}>Visitor pass. Scan it at the gate when they leave</Pass>; },
  breaks: ({ row }) => { const { client } = useSession(); return <Pass row={row} print={!client && row.status === 'out' && 'breaks'}>{client ? 'Break pass' : 'Break pass. Scan it at the gate when they are back'}</Pass>; },
  guest_bookings: ({ row }) => <Pass row={row}>Show this code at check-in</Pass>,
  parcels: ({ row }) => (row.pass_code ? <div className="rounded-xl bg-brand-wash p-4"><p className="text-sm text-soft">Tell the guard this code to collect your parcel</p><p className="num mt-1 text-3xl font-semibold tracking-[0.2em]">{row.pass_code}</p></div> : null),
  residents: ({ row }) => { const { client } = useSession(); return client ? null : <Button as={Link} to={`/residents/${row.id}`} kind="primary">Open full profile</Button>; },
  roll_calls: ({ row }) => <Button as={Link} to={`/attendance?call=${row.id}`} kind="primary">Open attendance sheet</Button>,
  facilities: ({ row }) => { const { can, client } = useSession(); const [build, setBuild] = useState(false); const [staff, setStaff] = useState(false); return !client && can('facilities', 'edit') ? <div className="flex flex-wrap gap-2">{can('facilities', 'create') && row.status === 'active' && <Button kind="primary" icon={Building2} onClick={() => setBuild(true)}>{row.beds ? 'Add blocks and rooms' : 'Set up blocks and rooms'}</Button>}{can('users', 'edit') && <Button icon={Users} onClick={() => setStaff(true)}>Assign staff</Button>}<Button as={Link} icon={Settings} to={`/settings?scope=${row.id}`}>Facility settings</Button>{build && <BuildingSetup facility={row} onClose={() => setBuild(false)} />}{staff && <FacilityStaffDialog facility={row} onClose={() => setStaff(false)} />}</div> : null; },
  discipline: ({ row }) => (row.suggested ? <Note tone="info" title={`${row.previous} earlier ${row.previous === 1 ? 'case' : 'cases'}`}>Suggested next step: {humanize(row.suggested).toLowerCase()}</Note> : null),
  roles: ({ row }) => { const { modules } = useSession(); return <ul className="divide-y divide-line rounded-xl border border-line">{Object.entries(row.permissions ?? {}).map(([m, acts]) => <li key={m} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2"><span>{modules[m] ?? m}</span><span className="flex flex-wrap gap-1">{acts.map((a) => <Badge key={a}>{humanize(a)}</Badge>)}</span></li>)}</ul>; },
  meter_readings: ({ row }) => (row.shares?.length ? <div className="rounded-xl border border-line"><PlainTable columns={[{ key: 'name', label: 'Resident' }, { key: 'days', label: 'Days', right: true }, { key: 'amount', label: 'Share', right: true, show: (s) => money(s.amount) }]} rows={row.shares} /></div> : null),
};
