// First-open introduction on phones: three slides that glide sideways, then the sign-in page.
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BedDouble, Bell, CalendarCheck, CheckCircle2, IndianRupee, Megaphone, ReceiptText, ShieldCheck, Siren, Utensils, Wallet } from 'lucide-react';
import { haptic } from '../lib/native.js';
import { cx } from './ui.jsx';

const KEY = 'intro-seen';
/** Show the slides once per device, and only on phone-sized screens. */
export const phoneSized = () => matchMedia('(max-width: 1023px)').matches;
export const needsIntro = () => { try { return !localStorage.getItem(KEY) && phoneSized(); } catch { return false; } };
const markSeen = () => { try { localStorage.setItem(KEY, '1'); } catch { /* private mode: show again next time */ } };

/** A floating card in an illustration. */
const Chip = ({ icon: Icon, tone, children, className }) => (
  <span className={cx('absolute flex items-center gap-2 rounded-2xl bg-surface px-3 py-2 text-sm font-semibold text-ink shadow-[0_12px_28px_-12px_rgb(18_30_60/0.45)] ring-1 ring-line', className)}>
    <span className={cx('grid size-7 place-items-center rounded-lg', tone)}><Icon className="size-4" aria-hidden /></span>{children}
  </span>
);
/** The large picture at the top of a slide: a glowing circle, a main icon and a few floating cards. */
const Art = ({ icon: Icon, chips }) => (
  <div aria-hidden className="relative mx-auto aspect-square w-[min(78vw,20rem)]">
    <span className="absolute inset-[6%] rounded-full bg-brand-wash" />
    <span className="absolute inset-[18%] rounded-full bg-[color-mix(in_oklab,var(--brand)_18%,var(--surface))]" />
    <span className="absolute inset-[30%] grid place-items-center rounded-[2rem] bg-linear-to-br from-brand to-[color-mix(in_oklab,var(--brand)_55%,#7c3aed)] text-white shadow-[0_20px_40px_-16px_rgb(21_87_199/0.7)]"><Icon className="size-[42%]" strokeWidth={1.6} /></span>
    {chips}
  </div>
);

const SLIDES = [
  { title: 'Your hostel in your pocket', text: 'See your room, notices and the day’s menu the moment you open the app.',
    art: <Art icon={BedDouble} chips={<><Chip icon={BedDouble} tone="bg-brand-wash text-brand-text" className="top-[8%] -left-[2%] intro-float">Room 101-A</Chip><Chip icon={Utensils} tone="bg-warn-wash text-warn" className="right-[-4%] bottom-[14%] intro-float [animation-delay:1.2s]">Lunch at 12:30</Chip><Chip icon={Megaphone} tone="bg-info-wash text-info" className="bottom-[2%] left-[4%] intro-float [animation-delay:.6s]">New notice</Chip></>} /> },
  { title: 'Pay and track every bill', text: 'Rent, mess and electricity in one place. Pay online and keep every receipt.',
    art: <Art icon={Wallet} chips={<><Chip icon={CheckCircle2} tone="bg-good-wash text-good" className="top-[10%] -right-[4%] intro-float">Paid ₹8,500</Chip><Chip icon={ReceiptText} tone="bg-brand-wash text-brand-text" className="bottom-[16%] -left-[4%] intro-float [animation-delay:1s]">Receipt saved</Chip><Chip icon={IndianRupee} tone="bg-warn-wash text-warn" className="right-[2%] bottom-[2%] intro-float [animation-delay:.5s]">Due on 5th</Chip></>} /> },
  { title: 'Safe, on time, connected', text: 'Check in for roll call, raise a complaint and reach help fast if you ever need it.',
    art: <Art icon={ShieldCheck} chips={<><Chip icon={CalendarCheck} tone="bg-good-wash text-good" className="top-[8%] -left-[3%] intro-float">Checked in</Chip><Chip icon={Bell} tone="bg-info-wash text-info" className="-right-[3%] bottom-[18%] intro-float [animation-delay:.8s]">Visitor at gate</Chip><Chip icon={Siren} tone="bg-bad-wash text-bad" className="bottom-[2%] left-[8%] intro-float [animation-delay:1.4s]">SOS ready</Chip></>} /> },
];

export function Intro({ onDone }) {
  const [at, setAt] = useState(0); const [auto, setAuto] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches); const touch = useRef(null);
  const last = at === SLIDES.length - 1;
  const go = (n) => setAt(Math.max(0, Math.min(SLIDES.length - 1, n)));
  const finish = () => { markSeen(); haptic(); onDone(); };
  // Moves on by itself until the person touches it.
  useEffect(() => { if (!auto || last) return undefined; const t = setTimeout(() => go(at + 1), 4500); return () => clearTimeout(t); }, [at, auto, last]);
  const onStart = (e) => { setAuto(false); touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onEnd = (e) => { const s = touch.current; touch.current = null; if (!s) return; const dx = e.changedTouches[0].clientX - s.x; const dy = e.changedTouches[0].clientY - s.y; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { haptic(); go(at + (dx < 0 ? 1 : -1)); } };
  return (
    <main className="flex min-h-[calc(100dvh_-_var(--sat))] flex-col overflow-hidden bg-surface pb-[calc(1.25rem_+_var(--sab))]" aria-roledescription="carousel" aria-label="Welcome">
      <div className="flex items-center justify-between px-5 pt-4">
        <span className="flex items-center gap-2 font-semibold"><img src="/icon.svg" alt="" className="size-8 rounded-lg" />Hostel</span>
        {!last && <button type="button" onClick={finish} className="rounded-full px-3 py-1.5 text-[15px] font-semibold text-soft active:bg-sunken">Skip</button>}
      </div>
      <div className="relative flex-1 touch-pan-y" onTouchStart={onStart} onTouchEnd={onEnd}>
        <div className="flex h-full transition-transform duration-500 ease-[cubic-bezier(.22,.8,.2,1)] motion-reduce:transition-none" style={{ transform: `translateX(-${at * 100}%)` }}>
          {SLIDES.map((s, i) => (
            <section key={s.title} aria-roledescription="slide" aria-label={`${i + 1} of ${SLIDES.length}`} aria-hidden={i !== at} className="flex w-full shrink-0 flex-col items-center justify-center px-7 text-center">
              <div className={cx('transition-all duration-700', i === at ? 'scale-100 opacity-100' : 'scale-90 opacity-0')}>{s.art}</div>
              <h1 className={cx('mt-8 text-[1.75rem] leading-tight transition-all delay-100 duration-500', i === at ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0')}>{s.title}</h1>
              <p className={cx('mt-2.5 max-w-[22rem] text-[17px] text-soft transition-all delay-200 duration-500', i === at ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0')}>{s.text}</p>
            </section>
          ))}
        </div>
      </div>
      <div className="px-6">
        <div className="mb-6 flex justify-center gap-2">{SLIDES.map((s, i) => <button key={s.title} type="button" aria-label={`Slide ${i + 1}`} aria-current={i === at || undefined} onClick={() => { setAuto(false); go(i); }} className={cx('h-2 rounded-full transition-all duration-300', i === at ? 'w-7 bg-brand' : 'w-2 bg-line-strong')} />)}</div>
        <div className="flex gap-3">
          {at > 0 && <button type="button" aria-label="Back" onClick={() => { setAuto(false); haptic(); go(at - 1); }} className="press grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-line-strong text-ink active:bg-sunken"><ArrowLeft className="size-5" aria-hidden /></button>}
          <button type="button" onClick={() => { setAuto(false); haptic(); if (last) finish(); else go(at + 1); }} className="press btn-brand flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl text-[17px] font-semibold text-on-brand shadow-[0_12px_24px_-12px_rgb(21_87_199/0.8)]">
            {last ? 'Get started' : 'Next'}<ArrowRight className="size-5" aria-hidden />
          </button>
        </div>
      </div>
    </main>
  );
}
