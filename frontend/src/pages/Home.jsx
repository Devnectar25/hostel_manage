import { Suspense, lazy, useEffect, useId, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowDown, ArrowRight, ArrowUp, BadgeIndianRupee, BedDouble, CalendarCheck, CalendarDays, ChartColumn, CheckCircle2, ChevronRight, ClipboardList, Hourglass, LayoutGrid, Megaphone, MessageSquareWarning, ReceiptIndianRupee, UserPlus, UserRound, Wallet, Zap } from 'lucide-react';
import { BedRing, ChartCard } from '../components/bars.jsx';
import { HostelScene } from '../components/HostelScene.jsx';
import { CreateDialog } from '../components/Record.jsx';
import { Avatar, Button, Card, Empty, IconTile, Load, RoomTag, Spinner, Stat, Stats, cx } from '../components/ui.jsx';
import { useApi } from '../lib/api.js';
import { haptic } from '../lib/native.js';
import { date, humanize, money, moneyShort, monthName, monthShort, number } from '../lib/format.js';
import { navFor, sectionOf } from '../lib/nav.js';
import { useSession } from '../lib/session.jsx';

const TimeChart = lazy(() => import('../components/charts.jsx').then((m) => ({ default: m.TimeChart })));
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
/** Jobs people start most often. Only the ones a role may do are shown. */
const QUICK = [['enquiries', 'New enquiry', UserPlus], ['payments', 'Record payment', Wallet], ['complaints', 'Log complaint', ClipboardList], ['notices', 'Send notice', Megaphone]];
const MONEY = [{ key: 'billed', label: 'Billed', color: 'color-mix(in oklab, var(--brand) 42%, var(--surface))' }, { key: 'collected', label: 'Collected', color: 'var(--brand)' }];

const usePhone = () => { const q = '(max-width: 639px)'; const [on, setOn] = useState(() => matchMedia(q).matches); useEffect(() => { const m = matchMedia(q); const f = () => setOn(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []); return on; };

/** Phones: a greeting card with the two numbers people check first. */
/** Background pictures for the greeting card; the colour stays the same and the pictures fade between each other. */
const Skyline = () => (
  <svg aria-hidden viewBox="0 0 240 120" className="absolute top-7 -right-3 h-[46%] w-auto opacity-30" fill="none">
    <rect x="18" y="52" width="46" height="68" rx="3" fill="currentColor" fillOpacity=".55" /><rect x="70" y="22" width="58" height="98" rx="3" fill="currentColor" fillOpacity=".8" /><rect x="134" y="44" width="40" height="76" rx="3" fill="currentColor" fillOpacity=".6" /><rect x="180" y="66" width="52" height="54" rx="3" fill="currentColor" fillOpacity=".45" />
    <path d="M70 22 99 6l29 16" stroke="currentColor" strokeOpacity=".9" strokeWidth="3" strokeLinejoin="round" />
    {[0, 1, 2, 3, 4].map((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={78 + c * 16} y={32 + r * 16} width="9" height="9" rx="1.5" fill={(r + c) % 3 ? '#1d4ed8' : '#fde68a'} fillOpacity=".9" />))}
    {[0, 1, 2].map((r) => [0, 1].map((c) => <rect key={`a${r}${c}`} x={26 + c * 16} y={62 + r * 16} width="8" height="8" rx="1.5" fill="#1d4ed8" fillOpacity=".6" />))}
    {[0, 1, 2].map((r) => <rect key={`b${r}`} x="148" y={54 + r * 18} width="12" height="8" rx="1.5" fill={r === 1 ? '#fde68a' : '#1d4ed8'} fillOpacity=".7" />)}
  </svg>
);
const Waves = () => (
  <svg aria-hidden viewBox="0 0 400 200" preserveAspectRatio="xMaxYMax slice" className="absolute inset-0 size-full" fill="none">
    <path d="M0 140C60 110 120 170 200 140s140-50 200-20v80H0z" fill="currentColor" fillOpacity=".14" /><path d="M0 165c70-30 140 25 220-5s120-35 180-10v50H0z" fill="currentColor" fillOpacity=".16" />
    <path d="M-10 95c60-30 120 30 200 0s150-40 220-10" stroke="currentColor" strokeOpacity=".3" strokeWidth="1.5" /><path d="M-10 70c70-25 130 25 210 0s140-35 210-8" stroke="currentColor" strokeOpacity=".22" strokeWidth="1.5" />
    <circle cx="372" cy="118" r="26" fill="#fde68a" fillOpacity=".55" /><circle cx="372" cy="118" r="42" fill="#fde68a" fillOpacity=".12" />
  </svg>
);
const Night = () => (
  <svg aria-hidden viewBox="0 0 400 200" preserveAspectRatio="xMaxYMax slice" className="absolute inset-0 size-full" fill="none">
    {Array.from({ length: 34 }, (_, i) => <circle key={i} cx={(i * 97) % 400} cy={(i * 53) % 190} r={i % 5 ? 1.2 : 2} fill="currentColor" fillOpacity={i % 3 ? 0.5 : 0.85} />)}
    <path d="M370 92a24 24 0 1 0 20 37 20 20 0 1 1-20-37z" fill="#fde68a" fillOpacity=".8" />
    <circle cx="70" cy="200" r="90" fill="currentColor" fillOpacity=".05" /><circle cx="300" cy="230" r="110" fill="currentColor" fillOpacity=".05" />
  </svg>
);
/** Each slide shows a photo of one part of hostel life; the drawing stays until its photo is in public/hero. */
const FRAMES = [{ photo: '/hero/building.jpg', Art: Skyline }, { photo: '/hero/room.jpg', Art: Waves }, { photo: '/hero/dining.jpg', Art: Night }];
function Slide({ photo, Art, eager }) {
  const [ok, setOk] = useState(true);
  if (!ok) return <Art />;
  return (
    <>
      <img src={photo} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setOk(false)} className="absolute inset-0 size-full object-cover" />
      <span className="absolute inset-0 bg-linear-to-br from-[color-mix(in_oklab,var(--side)_94%,transparent)] via-[color-mix(in_oklab,var(--side)_80%,transparent)] to-[color-mix(in_oklab,var(--side)_40%,transparent)]" />
    </>
  );
}

/** Phones: a greeting card with the two numbers people check first. Its background fades through a few scenes. */
function Hero({ name, place, figures }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => { if (!document.hidden) setAt((n) => (n + 1) % FRAMES.length); }, 6000); return () => clearInterval(t);
  }, []);
  return (
    <section className="relative mb-4 overflow-hidden rounded-3xl border border-side-line bg-side p-5 text-ink shadow-[0_16px_32px_-20px_rgb(52_179_234/0.6)]">
      {FRAMES.map((f, i) => <div key={f.photo} aria-hidden className={cx('absolute inset-0 text-brand transition-opacity duration-1000 ease-out', i === at ? 'opacity-100' : 'opacity-0')}><Slide {...f} eager={i === 0} /></div>)}
      <div className="relative flex items-start justify-between gap-3">
        <p className="text-sm text-soft">{new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</p>
        <span className="flex gap-1 pt-1.5">{FRAMES.map((_, i) => <button key={i} type="button" aria-label={`Background ${i + 1}`} aria-pressed={i === at} onClick={() => setAt(i)} className={cx('h-1.5 rounded-full transition-all duration-300', i === at ? 'w-4 bg-brand' : 'w-1.5 bg-brand/35')} />)}</span>
      </div>
      <h1 className="relative mt-1 text-[1.6rem] leading-tight font-bold text-ink">{greeting()}, {name}</h1>
      <p className="relative mt-0.5 text-sm text-soft">{place}</p>
      {figures.length > 0 && <div className="relative mt-4 grid grid-cols-2 gap-2.5">{figures.map(([label, value]) => <div key={label} className="rounded-2xl bg-surface/85 px-3.5 py-2.5 shadow-low ring-1 ring-brand/15 backdrop-blur-md"><p className="text-xs font-medium text-soft">{label}</p><p className="num text-xl font-bold text-brand-text">{value}</p></div>)}</div>}
    </section>
  );
}

/** Phones: the common jobs as round buttons in one row. */
const QuickRow = ({ items, onPick }) => (
  <div className="mb-5 grid grid-cols-4 gap-2">{items.map(([r, label, I]) => <button key={r} type="button" onClick={() => { haptic(); onPick(r); }} className="flex flex-col items-center gap-1.5 rounded-2xl px-1 py-2 text-center active:bg-sunken"><span className="grid size-13 place-items-center rounded-2xl border border-line bg-surface text-brand-text shadow-low"><I className="size-[1.35rem]" aria-hidden /></span><span className="text-xs leading-tight font-medium">{label}</span></button>)}</div>
);

/* ---------- desktop dashboard ---------- */
const useClock = () => { const [now, setNow] = useState(() => new Date()); useEffect(() => { const t = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(t); }, []); return now; };

/** Desktop: the greeting banner with a picture of the hostel and today's date and time. */
function Banner({ name, place }) {
  const now = useClock();
  return (
    <section className="relative mb-5 flex min-h-[9.5rem] items-center gap-6 overflow-hidden rounded-3xl border border-line bg-[linear-gradient(100deg,color-mix(in_oklab,var(--brand)_22%,var(--surface)),color-mix(in_oklab,var(--brand)_9%,var(--surface))_70%)] px-8 py-6 shadow-low">
      <svg aria-hidden viewBox="0 0 800 200" preserveAspectRatio="none" className="absolute inset-0 size-full" fill="none">
        <path d="M0 150C120 110 230 190 380 150s260-90 420-40v90H0z" fill="var(--surface)" fillOpacity=".35" /><path d="M420 200c90-60 220-90 380-60v60z" fill="var(--brand)" fillOpacity=".12" /><path d="M560 0c60 40 150 50 240 30V0z" fill="var(--brand)" fillOpacity=".1" />
      </svg>
      <div className="relative z-10 min-w-0 shrink-0">
        <h1 className="text-[1.95rem] leading-tight font-bold tracking-tight">{greeting()}, {name}!</h1>
        <p className="mt-1.5 text-[15px] text-soft">Here&apos;s what&apos;s happening at {place} today.</p>
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-y-0 left-[44%] w-[30%] max-xl:hidden [mask-image:linear-gradient(90deg,transparent,black_22%,black_78%,transparent)]"><HostelScene className="size-full" view="60 120 780 560" fit="xMidYMid slice" /></div>
      <div className="relative z-10 ml-auto flex shrink-0 items-center gap-3.5 rounded-2xl border border-line bg-surface/95 px-5 py-3.5 shadow-low">
        <CalendarDays className="size-6 text-brand-text" aria-hidden />
        <div><p className="text-sm text-soft">{new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now)}</p><p className="num text-xl font-semibold">{new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }).format(now).toUpperCase()}</p></div>
      </div>
    </section>
  );
}

const TONES = { brand: ['bg-brand-soft text-brand-text', 'var(--brand)', 'from-brand-wash'], warn: ['bg-warn/15 text-warn', 'var(--warn)', 'from-warn-wash'], bad: ['bg-bad/15 text-bad', 'var(--bad)', 'from-bad-wash'], good: ['bg-good/15 text-good', 'var(--good)', 'from-good-wash'], info: ['bg-info/15 text-info', 'var(--info)', 'from-info-wash'] };
/** A small filled line chart in the corner of a stat card. */
function Spark({ values, color }) {
  const id = useId();
  if (!values || values.length < 2 || values.every((v) => !v)) return null;
  const w = 160; const h = 56; const max = Math.max(...values); const min = Math.min(...values, 0); const step = w / (values.length - 1);
  const pts = values.map((v, i) => [i * step, h - 4 - ((v - min) / (max - min || 1)) * (h - 14)]);
  const line = pts.reduce((d, [x, y], i) => (i ? `${d} C${pts[i - 1][0] + step / 2} ${pts[i - 1][1]} ${x - step / 2} ${y} ${x} ${y}` : `M${x} ${y}`), '');
  return (
    <svg aria-hidden viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="pointer-events-none absolute right-0 bottom-0 h-14 w-[52%]">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".32" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <path d={`${line} L${w} ${h} L0 ${h}Z`} fill={`url(#${id})`} /><path d={line} stroke={color} strokeWidth="2" fill="none" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
    </svg>
  );
}
/** Change against last month; `upGood` says whether a rise is good news. */
function Trend({ value, upGood }) {
  if (value == null || !Number.isFinite(value)) return null;
  const up = value >= 0; const good = upGood ? up : !up; const Arrow = up ? ArrowUp : ArrowDown;
  return <span className={cx('inline-flex items-center gap-0.5 text-sm font-semibold', good ? 'text-good' : 'text-bad')} title="Last month compared with the month before"><Arrow className="size-4" aria-hidden />{Math.abs(Math.round(value))}%</span>;
}
function DashStat({ icon: Icon, label, value, valueTone, trend, upGood = true, part, note, spark, to }) {
  const [tile, color, wash] = TONES.brand; // Every card shares the blue look; tone only colours the value.
  const As = to ? Link : 'div';
  return (
    <As {...(to ? { to } : {})} className={cx('relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-linear-to-br to-surface to-75% p-4 shadow-low', wash, to && 'transition-colors hover:border-brand-text/50')}>
      <Spark values={spark} color={color} />
      <div className="relative flex items-center gap-3.5 xl:max-[1439px]:flex-col xl:max-[1439px]:items-start xl:max-[1439px]:gap-2.5">
        <span aria-hidden className={cx('grid size-12 shrink-0 place-items-center rounded-full xl:max-[1439px]:size-11', tile)}><Icon className="size-6" /></span>
        <div className="min-w-0"><p className="truncate text-[15px] font-medium text-soft">{label}</p><p className="flex flex-wrap items-baseline gap-x-2"><span className={cx('num text-[1.65rem] leading-tight font-bold tracking-tight', valueTone === 'bad' && 'text-bad')}>{value}</span><Trend value={trend} upGood={upGood} /></p></div>
      </div>
      {part != null && <span aria-hidden className="relative mt-3 block h-1.5 overflow-hidden rounded-full bg-surface/70"><span className="block h-full rounded-full bg-brand" style={{ width: `${Math.min(Math.max(part, 0), 100)}%` }} /></span>}
      <p className={cx('relative mt-2.5 text-sm text-soft', spark && 'max-w-[62%]')}>{note}</p>
    </As>
  );
}
/** Adds up a long daily series into a few points, so a mini chart shows the trend instead of single days. */
const buckets = (xs, n) => { if (xs.length <= n) return xs; const size = Math.ceil(xs.length / n); return Array.from({ length: Math.ceil(xs.length / size) }, (_, i) => xs.slice(i * size, (i + 1) * size).reduce((t, x) => t + x, 0)); };
const change = (now, before) => (before ? ((now - before) / before) * 100 : null);
const Title = ({ icon: Icon, children }) => <span className="flex items-center gap-2.5"><Icon className="size-5 shrink-0 text-brand-text" aria-hidden />{children}</span>;
const MoreLink = ({ to, children }) => <Link to={to} className="-my-2 inline-flex items-center gap-1 py-2 text-sm font-semibold text-brand-text hover:underline">{children}<ArrowRight className="size-4" aria-hidden /></Link>;

const ago = (at) => {
  const s = Math.max(0, (Date.now() - new Date(at)) / 1000);
  if (s < 60) return 'just now'; if (s < 3600) return `${Math.floor(s / 60)} min${s < 120 ? '' : 's'} ago`; if (s < 86400) return `${Math.floor(s / 3600)} hr${s < 7200 ? '' : 's'} ago`;
  return date(at);
};
/** Sign-ins and similar housekeeping are left out of the activity list. */
const QUIET = /sign ?in|sign ?out|log ?in|log ?out|session|2fa|password|consent/i;
const VERB = { create: 'added', update: 'updated', delete: 'deleted', remove: 'deleted' };
function describe(row, meta) {
  let rec = {}; try { rec = JSON.parse(row.after || row.before || '{}') ?? {}; } catch { /* plain text */ }
  const what = meta[row.entity]?.title ?? humanize(row.entity ?? '');
  const name = rec.name ?? rec.title ?? rec.number ?? rec.label ?? '';
  const verb = VERB[row.action] ?? humanize(row.action).toLowerCase();
  return `${what} ${verb}${name ? ` – ${name}` : ''}`;
}
/** Desktop: the latest changes from the audit log. */
function Recent({ meta }) {
  const q = useApi('/audit?size=25');
  return (
    <Card title={<Title icon={Zap}>Recent activities</Title>} action={<MoreLink to="/audit">View all</MoreLink>}>
      <Load query={q}>{({ rows: all }) => { const rows = all.filter((r) => !QUIET.test(r.action)).slice(0, 5); return (rows.length ? (
        <ul className="-my-1 space-y-2">{rows.map((r) => <li key={r.id} className="flex items-center gap-3 rounded-xl bg-sunken/70 px-3 py-2.5"><span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-wash text-brand-text"><UserRound className="size-[1.1rem]" /></span><span className="min-w-0 flex-1"><span className="block truncate font-medium">{describe(r, meta)}</span><span className="block truncate text-sm text-soft">by {r.user_name}</span></span><span className="shrink-0 text-sm text-soft">{ago(r.at)}</span></li>)}</ul>
      ) : <Empty icon={Zap} title="Nothing yet">Changes made by your team show up here.</Empty>); }}</Load>
    </Card>
  );
}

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
  const waiting = (
    <Card title={<Title icon={CheckCircle2}>Waiting for you</Title>}>
      <Load query={todo}>{(rows) => (rows.length ? (
        <ul className="-mx-2 -my-1 grid gap-x-4 sm:grid-cols-2">{rows.map((t) => <li key={t.label}><Link to={t.link} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-sunken"><IconTile icon={icon(t.link)} tone={t.label.includes('SOS') ? 'bad' : 'brand'} /><span className="min-w-0 flex-1 font-medium">{t.label}</span><span className="num text-lg font-semibold">{number(t.n)}</span><ChevronRight className="size-4 shrink-0 text-faint" aria-hidden /></Link></li>)}</ul>
      ) : <Empty icon={CheckCircle2} title="Nothing is waiting">New requests and approvals will show up here.</Empty>)}</Load>
    </Card>
  );
  const figures = [o && ['Beds filled', `${full}%`], a?.finance && ['Collected', `${a.finance.billed ? Math.round((a.finance.collected / a.finance.billed) * 100) : 0}%`]].filter(Boolean);
  // Trends compare the last two complete months, because the current month is still running.
  const monthly = a?.monthly ?? []; const [before, last] = monthly.slice(-3, -1);
  const due = (m) => Math.max((m?.billed ?? 0) - (m?.collected ?? 0), 0);
  const actions = [
    meta.residents?.can.create && { key: 'residents', label: 'Add resident', icon: UserPlus, primary: true },
    can('attendance', 'approve') && { key: 'attendance', label: 'Mark attendance', icon: CalendarCheck, to: '/attendance' },
    meta.complaints?.can.create && { key: 'complaints', label: 'Raise complaint', icon: MessageSquareWarning },
    meta.payments?.can.create && { key: 'payments', label: 'Record payment', icon: Wallet },
    meta.notices?.can.create && { key: 'notices', label: 'Send notice', icon: Megaphone },
    meta.enquiries?.can.create && { key: 'enquiries', label: 'New enquiry', icon: UserPlus },
  ].filter(Boolean);
  if (phone) {
    return (
      <>
        <Hero name={first} place={place} figures={figures} />{quick.length > 0 && <QuickRow items={quick} onPick={setMake} />}
        {(o || a) && (
          <Stats>
            {o && <Stat icon={BedDouble} label="Occupied beds" value={`${number(o.total.occupied ?? 0)} of ${number(o.total.total)}`} part={full} note={`${number(o.total.vacant ?? 0)} vacant`} />}
            {a?.finance && <Stat icon={BadgeIndianRupee} label="Collected" value={moneyShort(a.finance.collected)} part={a.finance.billed ? (a.finance.collected / a.finance.billed) * 100 : 0} note={`of ${moneyShort(a.finance.billed)} billed this month`} />}
            {a?.finance && <Stat icon={ReceiptIndianRupee} label="Outstanding" value={moneyShort(a.finance.due)} note={a.ageing['90+'] > 0 ? `${money(a.ageing['90+'], { round: true })} over 90 days old` : 'Nothing over 90 days old'} />}
            {a && <Stat icon={ClipboardList} label="Open complaints" value={number(a.operations.open)} note={a.operations.breached ? `${number(a.operations.breached)} past the time limit` : 'All within the time limit'} tone={a.operations.breached ? 'bad' : undefined} />}
            {a && <Stat icon={CalendarCheck} label="Roll call" value={`${a.operations.attendance}%`} part={a.operations.attendance} note="Present this month" />}
          </Stats>
        )}
        <div className="space-y-5">
          {a?.monthly && <ChartCard title="Billed and collected, last 6 months" to="/analytics" linkLabel="Analytics" rows={a.monthly} columns={[{ key: 'month', label: 'Month', show: (r) => monthName(r.month, 'long') }, ...MONEY.map(({ key, label }) => ({ key, label, right: true, show: (r) => money(r[key]) }))]}><Suspense fallback={<div className="h-64"><Spinner /></div>}><TimeChart kind="bar" rows={a.monthly} x="month" title={(m) => monthName(m, 'long')} axisLabel={monthShort} format={money} tick={moneyShort} series={MONEY} /></Suspense></ChartCard>}
          {waiting}
          {o && <Card title="Beds right now" action={<Link to="/occupancy" className="-my-2 py-2 text-sm font-semibold text-brand-text">Open bed map</Link>}><BedRing data={o.total} /></Card>}
          {o && <Moves title="Arriving soon" rows={o.arriving} empty="No bookings are waiting for check-in." />}
          {o && <Moves title="Leaving soon" rows={o.leaving} empty="No one has given notice." />}
        </div>
        {make && <CreateDialog resource={make} onClose={() => setMake(null)} />}
      </>
    );
  }
  return (
    <>
      <Banner name={first} place={place} />
      {(o || a) && (
        <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {o && <DashStat icon={BedDouble} label="Occupied beds" value={`${number(o.total.occupied ?? 0)} of ${number(o.total.total)}`} part={full} note={`${number(o.total.vacant ?? 0)} vacant`} to="/occupancy" />}
          {a?.finance && <DashStat icon={Wallet} label="Collected" value={moneyShort(a.finance.collected)} trend={change(last?.collected, before?.collected)} note={`of ${moneyShort(a.finance.billed)} billed this month`} spark={monthly.map((m) => m.collected)} />}
          {a?.finance && <DashStat icon={Hourglass} label="Outstanding" value={moneyShort(a.finance.due)} trend={change(due(last), due(before))} upGood={false} note={a.ageing['90+'] > 0 ? `${money(a.ageing['90+'], { round: true })} over 90 days old` : 'Nothing over 90 days old'} spark={monthly.map(due)} />}
          {a && <DashStat icon={MessageSquareWarning} label="Open complaints" value={number(a.operations.open)} valueTone={a.operations.open ? 'bad' : undefined} note={a.operations.breached ? `${number(a.operations.breached)} past the time limit` : 'All within the time limit'} spark={buckets((a.daily ?? []).map((d) => d.complaints ?? 0), 6)} to="/r/complaints" />}
          {a && <DashStat icon={CalendarCheck} label="Roll call" value={`${a.operations.attendance}%`} part={a.operations.attendance} note="Present this month" />}
        </div>
      )}
      {/* Two columns that stack on their own, so a short card leaves no gap beside a tall one. */}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
        {a?.monthly && <ChartCard icon={ChartColumn} pill title="Billed and collected, last 6 months" to="/analytics" linkLabel="Analytics" rows={a.monthly} columns={[{ key: 'month', label: 'Month', show: (r) => monthName(r.month, 'long') }, ...MONEY.map(({ key, label }) => ({ key, label, right: true, show: (r) => money(r[key]) }))]}><Suspense fallback={<div className="h-64"><Spinner /></div>}><TimeChart kind="bar" rows={a.monthly} x="month" title={(m) => monthName(m, 'long')} axisLabel={monthShort} format={money} tick={moneyShort} series={MONEY} /></Suspense></ChartCard>}
        {can('audit') ? <Recent meta={meta} /> : waiting}
        {can('audit') && waiting}
        </div>
        <div className="min-w-0 space-y-5">
        {o && <Card title={<Title icon={BedDouble}>Beds right now</Title>} action={<MoreLink to="/occupancy">View details</MoreLink>}><BedRing data={o.total} /></Card>}
        {actions.length > 0 && (
          <Card title={<Title icon={LayoutGrid}>Quick actions</Title>}>
            <div className="grid grid-cols-2 gap-2.5">{actions.map((x) => (x.to
              ? <Button key={x.key} as={Link} to={x.to} icon={x.icon} kind={x.primary ? 'primary' : 'plain'} className="w-full">{x.label}</Button>
              : <Button key={x.key} icon={x.icon} kind={x.primary ? 'primary' : 'plain'} className="w-full" onClick={() => setMake(x.key)}>{x.label}</Button>))}</div>
          </Card>
        )}
        {o && <div className="min-w-0 space-y-5"><Moves title="Arriving soon" rows={o.arriving} empty="No bookings are waiting for check-in." /><Moves title="Leaving soon" rows={o.leaving} empty="No one has given notice." /></div>}
        </div>
      </div>
      {make && <CreateDialog resource={make} onClose={() => setMake(null)} />}
    </>
  );
}
