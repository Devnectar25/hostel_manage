import { Suspense, lazy, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { BadgeIndianRupee, BedDouble, CalendarCheck, CheckCircle2, ChevronRight, Megaphone, ReceiptIndianRupee, UserPlus, Wallet, Wrench } from 'lucide-react';
import { BedRing, ChartCard } from '../components/bars.jsx';
import { CreateDialog } from '../components/Record.jsx';
import { Avatar, Button, Card, Empty, IconTile, Load, PageHeader, RoomTag, Spinner, Stat, Stats } from '../components/ui.jsx';
import { useApi } from '../lib/api.js';
import { date, money, moneyShort, monthName, monthShort, number } from '../lib/format.js';
import { navFor, sectionOf } from '../lib/nav.js';
import { useSession } from '../lib/session.jsx';

const TimeChart = lazy(() => import('../components/charts.jsx').then((m) => ({ default: m.TimeChart })));
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
/** Jobs people start most often. Only the ones a role may do are shown. */
const QUICK = [['enquiries', 'New enquiry', UserPlus], ['payments', 'Record payment', Wallet], ['complaints', 'Log complaint', Wrench], ['notices', 'Send notice', Megaphone]];
const MONEY = [{ key: 'billed', label: 'Billed', color: 'var(--c1)' }, { key: 'collected', label: 'Collected', color: 'var(--c3)' }];

function Moves({ title, rows, empty }) {
  return <Card title={title}>{rows.length ? <ul className="-mx-2 -my-1">{rows.slice(0, 5).map((r) => <li key={r.id}><Link to={`/residents/${r.resident_id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-sunken"><Avatar name={r.name} /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{r.name}</span><span className="text-sm text-soft">{date(r.date)}</span></span><RoomTag>{r.room}</RoomTag></Link></li>)}</ul> : <p className="text-soft">{empty}</p>}</Card>;
}

export function Home() {
  const session = useSession(); const { me, can, meta } = session; const [make, setMake] = useState(null);
  const todo = useApi('/todo'); const occ = useApi(can('occupancy') && '/occupancy/summary'); const stats = useApi(can('analytics') && '/analytics');
  if (me.home === 'gate') return <Navigate to="/gate" replace />;
  const a = stats.data; const o = occ.data; const nav = navFor(session); const full = o?.total.total ? Math.round(((o.total.occupied ?? 0) / o.total.total) * 100) : 0;
  const icon = (link) => sectionOf(nav, link.split('?')[0])?.icon ?? CheckCircle2;
  return (
    <>
      <PageHeader title={`${greeting()}, ${me.user.name.split(' ')[0]}`} about={new Intl.DateTimeFormat('en-IN', { dateStyle: 'full' }).format(new Date())}>{QUICK.filter(([r]) => meta[r]?.can.create).map(([r, label, I]) => <Button key={r} icon={I} onClick={() => setMake(r)}>{label}</Button>)}</PageHeader>
      {(o || a) && (
        <Stats>
          {o && <Stat icon={BedDouble} label="Occupied beds" value={`${number(o.total.occupied ?? 0)} of ${number(o.total.total)}`} part={full} note={`${number(o.total.vacant ?? 0)} vacant`} />}
          {a?.finance && <Stat icon={BadgeIndianRupee} label="Collected" value={moneyShort(a.finance.collected)} part={a.finance.billed ? (a.finance.collected / a.finance.billed) * 100 : 0} note={`of ${moneyShort(a.finance.billed)} billed this month`} />}
          {a?.finance && <Stat icon={ReceiptIndianRupee} label="Outstanding" value={moneyShort(a.finance.due)} note={a.ageing['90+'] > 0 ? `${money(a.ageing['90+'], { round: true })} over 90 days old` : 'Nothing over 90 days old'} />}
          {a && <Stat icon={Wrench} label="Open complaints" value={number(a.operations.open)} note={a.operations.breached ? `${number(a.operations.breached)} past the time limit` : 'All within the time limit'} tone={a.operations.breached ? 'bad' : undefined} />}
          {a && <Stat icon={CalendarCheck} label="Roll call" value={`${a.operations.attendance}%`} part={a.operations.attendance} note="Present this month" />}
        </Stats>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          {a?.monthly && <ChartCard title="Billed and collected, last 6 months" to="/analytics" linkLabel="Analytics" rows={a.monthly} columns={[{ key: 'month', label: 'Month', show: (r) => monthName(r.month, 'long') }, ...MONEY.map(({ key, label }) => ({ key, label, right: true, show: (r) => money(r[key]) }))]}><Suspense fallback={<div className="h-64"><Spinner /></div>}><TimeChart kind="bar" rows={a.monthly} x="month" title={(m) => monthName(m, 'long')} axisLabel={monthShort} format={money} tick={moneyShort} series={MONEY} /></Suspense></ChartCard>}
          <Card title="Waiting for you">
            <Load query={todo}>{(rows) => (rows.length ? (
              <ul className="-mx-2 -my-1 grid gap-x-4 sm:grid-cols-2">{rows.map((t) => <li key={t.label}><Link to={t.link} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-sunken"><IconTile icon={icon(t.link)} tone={t.label.includes('SOS') ? 'bad' : 'brand'} /><span className="min-w-0 flex-1 font-medium">{t.label}</span><span className="num text-lg font-semibold">{number(t.n)}</span><ChevronRight className="size-4 shrink-0 text-faint" aria-hidden /></Link></li>)}</ul>
            ) : <Empty icon={CheckCircle2} title="Nothing is waiting">New requests and approvals will show up here.</Empty>)}</Load>
          </Card>
        </div>
        <div className="min-w-0 space-y-5">
          {o && <Card title="Beds right now" action={<Link to="/occupancy" className="-my-2 py-2 text-sm font-semibold text-brand-text">Open bed map</Link>}><BedRing data={o.total} /></Card>}
          {o && <Moves title="Arriving soon" rows={o.arriving} empty="No bookings are waiting for check-in." />}
          {o && <Moves title="Leaving soon" rows={o.leaving} empty="No one has given notice." />}
        </div>
      </div>
      {make && <CreateDialog resource={make} onClose={() => setMake(null)} />}
    </>
  );
}
