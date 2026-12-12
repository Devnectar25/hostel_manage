import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { BadgeIndianRupee, BedDouble, CalendarCheck, CheckCircle2, ChevronRight, ClipboardList, Megaphone, ReceiptIndianRupee, UserPlus, Wallet } from 'lucide-react';
import { BedRing, ChartCard } from '../components/bars.jsx';
import { CreateDialog } from '../components/Record.jsx';
import { Avatar, Button, Card, Empty, IconTile, Load, PageHeader, RoomTag, Spinner, Stat, Stats, cx } from '../components/ui.jsx';
import { useApi } from '../lib/api.js';
import { haptic } from '../lib/native.js';
import { date, money, moneyShort, monthName, monthShort, number } from '../lib/format.js';
import { navFor, sectionOf } from '../lib/nav.js';
import { useSession } from '../lib/session.jsx';

const TimeChart = lazy(() => import('../components/charts.jsx').then((m) => ({ default: m.TimeChart })));
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
/** Jobs people start most often. Only the ones a role may do are shown. */
const QUICK = [['enquiries', 'New enquiry', UserPlus], ['payments', 'Record payment', Wallet], ['complaints', 'Log complaint', ClipboardList], ['notices', 'Send notice', Megaphone]];
const MONEY = [{ key: 'billed', label: 'Billed', color: 'var(--c1)' }, { key: 'collected', label: 'Collected', color: 'var(--c3)' }];

const usePhone = () => { const q = '(max-width: 639px)'; const [on, setOn] = useState(() => matchMedia(q).matches); useEffect(() => { const m = matchMedia(q); const f = () => setOn(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []); return on; };

/** Phones: a greeting card with the two numbers people check first. */
/** Background pictures for the greeting card; the colour stays the same and the pictures fade between each other. */
const Skyline = () => (
  <svg aria-hidden viewBox="0 0 240 120" className="absolute top-7 -right-3 h-[46%] w-auto opacity-30" fill="none">
    <rect x="18" y="52" width="46" height="68" rx="3" fill="white" fillOpacity=".55" /><rect x="70" y="22" width="58" height="98" rx="3" fill="white" fillOpacity=".8" /><rect x="134" y="44" width="40" height="76" rx="3" fill="white" fillOpacity=".6" /><rect x="180" y="66" width="52" height="54" rx="3" fill="white" fillOpacity=".45" />
    <path d="M70 22 99 6l29 16" stroke="white" strokeOpacity=".9" strokeWidth="3" strokeLinejoin="round" />
    {[0, 1, 2, 3, 4].map((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={78 + c * 16} y={32 + r * 16} width="9" height="9" rx="1.5" fill={(r + c) % 3 ? '#1d4ed8' : '#fde68a'} fillOpacity=".9" />))}
    {[0, 1, 2].map((r) => [0, 1].map((c) => <rect key={`a${r}${c}`} x={26 + c * 16} y={62 + r * 16} width="8" height="8" rx="1.5" fill="#1d4ed8" fillOpacity=".6" />))}
    {[0, 1, 2].map((r) => <rect key={`b${r}`} x="148" y={54 + r * 18} width="12" height="8" rx="1.5" fill={r === 1 ? '#fde68a' : '#1d4ed8'} fillOpacity=".7" />)}
  </svg>
);
const Waves = () => (
  <svg aria-hidden viewBox="0 0 400 200" preserveAspectRatio="xMaxYMax slice" className="absolute inset-0 size-full" fill="none">
    <path d="M0 140C60 110 120 170 200 140s140-50 200-20v80H0z" fill="white" fillOpacity=".14" /><path d="M0 165c70-30 140 25 220-5s120-35 180-10v50H0z" fill="white" fillOpacity=".16" />
    <path d="M-10 95c60-30 120 30 200 0s150-40 220-10" stroke="white" strokeOpacity=".3" strokeWidth="1.5" /><path d="M-10 70c70-25 130 25 210 0s140-35 210-8" stroke="white" strokeOpacity=".22" strokeWidth="1.5" />
    <circle cx="372" cy="118" r="26" fill="#fde68a" fillOpacity=".55" /><circle cx="372" cy="118" r="42" fill="#fde68a" fillOpacity=".12" />
  </svg>
);
const Night = () => (
  <svg aria-hidden viewBox="0 0 400 200" preserveAspectRatio="xMaxYMax slice" className="absolute inset-0 size-full" fill="none">
    {Array.from({ length: 34 }, (_, i) => <circle key={i} cx={(i * 97) % 400} cy={(i * 53) % 190} r={i % 5 ? 1.2 : 2} fill="white" fillOpacity={i % 3 ? 0.5 : 0.85} />)}
    <path d="M370 92a24 24 0 1 0 20 37 20 20 0 1 1-20-37z" fill="#fde68a" fillOpacity=".8" />
    <circle cx="70" cy="200" r="90" fill="white" fillOpacity=".05" /><circle cx="300" cy="230" r="110" fill="white" fillOpacity=".05" />
  </svg>
);
const FRAMES = [Skyline, Waves, Night];

/** Phones: a greeting card with the two numbers people check first. Its background fades through a few scenes. */
function Hero({ name, place, figures }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => { if (!document.hidden) setAt((n) => (n + 1) % FRAMES.length); }, 6000); return () => clearInterval(t);
  }, []);
  return (
    <section className="relative mb-4 overflow-hidden rounded-3xl bg-linear-to-br from-brand to-[color-mix(in_oklab,var(--brand)_55%,#7c3aed)] p-5 text-white shadow-[0_16px_32px_-18px_rgb(21_87_199/0.7)]">
      {FRAMES.map((Art, i) => <div key={i} aria-hidden className={cx('absolute inset-0 transition-opacity duration-1000 ease-out', i === at ? 'opacity-100' : 'opacity-0')}><Art /></div>)}
      <div className="relative flex items-start justify-between gap-3">
        <p className="text-sm text-white/85">{new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</p>
        <span className="flex gap-1 pt-1.5">{FRAMES.map((_, i) => <button key={i} type="button" aria-label={`Background ${i + 1}`} aria-pressed={i === at} onClick={() => setAt(i)} className={cx('h-1.5 rounded-full transition-all duration-300', i === at ? 'w-4 bg-white' : 'w-1.5 bg-white/45')} />)}</span>
      </div>
      <h1 className="relative mt-1 text-[1.6rem] leading-tight font-semibold text-white">{greeting()}, {name}</h1>
      <p className="relative mt-0.5 text-sm text-white/85">{place}</p>
      {figures.length > 0 && <div className="relative mt-4 grid grid-cols-2 gap-2.5">{figures.map(([label, value]) => <div key={label} className="rounded-2xl bg-white/15 px-3.5 py-2.5 ring-1 ring-white/10 backdrop-blur-md"><p className="text-xs text-white/85">{label}</p><p className="num text-xl font-semibold">{value}</p></div>)}</div>}
    </section>
  );
}

/** Phones: the common jobs as round buttons in one row. */
const QuickRow = ({ items, onPick }) => (
  <div className="mb-5 grid grid-cols-4 gap-2">{items.map(([r, label, I]) => <button key={r} type="button" onClick={() => { haptic(); onPick(r); }} className="flex flex-col items-center gap-1.5 rounded-2xl px-1 py-2 text-center active:bg-sunken"><span className="grid size-13 place-items-center rounded-2xl border border-line bg-surface text-brand-text shadow-low"><I className="size-[1.35rem]" aria-hidden /></span><span className="text-xs leading-tight font-medium">{label}</span></button>)}</div>
);

function Moves({ title, rows, empty }) {
  return <Card title={title}>{rows.length ? <ul className="-mx-2 -my-1">{rows.slice(0, 5).map((r) => <li key={r.id}><Link to={`/residents/${r.resident_id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-sunken"><Avatar name={r.name} /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{r.name}</span><span className="text-sm text-soft">{date(r.date)}</span></span><RoomTag>{r.room}</RoomTag></Link></li>)}</ul> : <p className="text-soft">{empty}</p>}</Card>;
}

export function Home() {
  const session = useSession(); const { me, can, meta } = session; const [make, setMake] = useState(null);
  const todo = useApi('/todo'); const occ = useApi(can('occupancy') && '/occupancy/summary'); const stats = useApi(can('analytics') && '/analytics');
  if (me.home === 'gate') return <Navigate to="/gate" replace />;
  const a = stats.data; const o = occ.data; const nav = navFor(session); const full = o?.total.total ? Math.round(((o.total.occupied ?? 0) / o.total.total) * 100) : 0;
  const icon = (link) => sectionOf(nav, link.split('?')[0])?.icon ?? CheckCircle2;
  const phone = usePhone(); const quick = QUICK.filter(([r]) => meta[r]?.can.create); const first = me.user.name.split(' ')[0];
  const place = me.facilities.find((x) => String(x.id) === session.facilityId)?.name ?? (me.facilities.length > 1 ? 'All facilities' : me.facilities[0]?.name ?? me.vendor?.name ?? '');
  const figures = [o && ['Beds filled', `${full}%`], a?.finance && ['Collected', `${a.finance.billed ? Math.round((a.finance.collected / a.finance.billed) * 100) : 0}%`]].filter(Boolean);
  return (
    <>
      {phone ? <><Hero name={first} place={place} figures={figures} />{quick.length > 0 && <QuickRow items={quick} onPick={setMake} />}</>
        : <PageHeader title={`${greeting()}, ${first}`} about={new Intl.DateTimeFormat('en-IN', { dateStyle: 'full' }).format(new Date())}>{quick.map(([r, label, I]) => <Button key={r} icon={I} onClick={() => setMake(r)}>{label}</Button>)}</PageHeader>}
      {(o || a) && (
        <Stats>
          {o && <Stat icon={BedDouble} label="Occupied beds" value={`${number(o.total.occupied ?? 0)} of ${number(o.total.total)}`} part={full} note={`${number(o.total.vacant ?? 0)} vacant`} />}
          {a?.finance && <Stat icon={BadgeIndianRupee} label="Collected" value={moneyShort(a.finance.collected)} part={a.finance.billed ? (a.finance.collected / a.finance.billed) * 100 : 0} note={`of ${moneyShort(a.finance.billed)} billed this month`} />}
          {a?.finance && <Stat icon={ReceiptIndianRupee} label="Outstanding" value={moneyShort(a.finance.due)} note={a.ageing['90+'] > 0 ? `${money(a.ageing['90+'], { round: true })} over 90 days old` : 'Nothing over 90 days old'} />}
          {a && <Stat icon={ClipboardList} label="Open complaints" value={number(a.operations.open)} note={a.operations.breached ? `${number(a.operations.breached)} past the time limit` : 'All within the time limit'} tone={a.operations.breached ? 'bad' : undefined} />}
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
