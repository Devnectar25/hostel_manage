// Shared building blocks. Every page is made from these.
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Inbox, Info, Loader2, RotateCw, X } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { dismiss, useToasts } from '../lib/toast.js';
import { fileUrl } from '../lib/api.js';
import { haptic, useBackClose } from '../lib/native.js';
import { setAppBar } from '../lib/appbar.js';
import { humanize, initials, number, today, tone as toneOf } from '../lib/format.js';

export const cx = (...c) => c.filter(Boolean).join(' ');

const BUTTON = {
  primary: 'btn-brand text-on-brand hover:brightness-110 active:brightness-95',
  plain: 'border border-brand/25 bg-brand-wash text-brand-text shadow-[0_1px_2px_rgb(15_23_42/0.05)] hover:border-brand/45 hover:bg-brand-soft',
  ghost: 'text-soft hover:bg-sunken hover:text-ink',
  danger: 'border border-bad/40 bg-surface text-bad hover:bg-bad-wash',
  'danger-solid': 'bg-bad text-surface hover:brightness-110',
};
export function Button({ kind = 'plain', small, icon: Icon, busy, children, className, as: As = 'button', ...p }) {
  return (
    <As {...(As === 'button' ? { type: 'button', disabled: busy || p.disabled } : {})} {...p} aria-busy={busy || undefined}
      className={cx('press inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap disabled:opacity-55', small ? 'h-9 px-3 text-sm' : 'h-[2.625rem] px-4 text-[15px]', !children && (small ? 'w-9 px-0' : 'w-[2.625rem] px-0'), BUTTON[kind], className)}>
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : Icon && <Icon className="size-4 shrink-0" aria-hidden />}{children}
    </As>
  );
}
export const IconButton = ({ label, className, ...p }) => <Button kind="ghost" aria-label={label} title={label} className={className} {...p} />;

const BADGE = { good: 'bg-good-wash text-good', warn: 'bg-warn-wash text-warn', bad: 'bg-bad-wash text-bad', info: 'bg-info-wash text-info', plain: 'bg-sunken text-soft' };
export const Badge = ({ tone = 'plain', children, className }) => <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-medium whitespace-nowrap', BADGE[tone], className)}><span className="size-1.5 rounded-full bg-current" aria-hidden />{children}</span>;
export const Status = ({ value, text, tone }) => (value ? <Badge tone={tone ?? toneOf(value)}>{text ?? humanize(value)}</Badge> : null);
export const RoomTag = ({ children }) => (!children || children === 'No room' ? <span className="text-sm text-faint">No room</span> : <span className="key-tag">{children}</span>);

const TILE = { brand: 'bg-brand-wash text-brand-text', good: 'bg-good-wash text-good', warn: 'bg-warn-wash text-warn', bad: 'bg-bad-wash text-bad', info: 'bg-info-wash text-info', plain: 'bg-surface text-soft' };
/** Icon on a tinted square, used to lead titles, figures and list rows. */
export const IconTile = ({ icon: Icon, tone = 'brand', large }) => <span aria-hidden className={cx('grid shrink-0 place-items-center', large ? 'size-12 rounded-2xl' : 'size-10 rounded-xl', TILE[tone] ?? TILE.brand)}><Icon className={large ? 'size-6' : 'size-5'} /></span>;
/** Short facts in one strip: `{ icon, label, value, tone }`. */
export const Facts = ({ items }) => <dl className="mb-5 grid gap-x-6 gap-y-4 rounded-2xl border border-line bg-surface p-4 shadow-low sm:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">{items.filter(Boolean).map((x) => <div key={x.label} className="flex items-center gap-3"><IconTile icon={x.icon} tone={x.tone} /><div className="min-w-0"><dt className="text-sm text-soft">{x.label}</dt><dd className="font-semibold">{x.value}</dd></div></div>)}</dl>;

export const Card = ({ title, action, children, className, flush }) => (
  <section className={cx('min-w-0 rounded-2xl border border-line bg-surface shadow-low', className)}>
    {title && <header className="flex min-h-14 flex-wrap items-center justify-between gap-2 px-5 pt-3"><h2 className="text-base">{title}</h2>{action}</header>}
    <div className={flush ? 'rounded-[inherit]' : cx('p-5', title && 'pt-3')}>{children}</div>
  </section>
);
export function PageHeader({ title, about, children, back, icon: Icon, tile }) {
  const heading = useRef(null);
  // When the large title scrolls under the top bar, the bar shows it instead (phones only; see Shell and ClientShell).
  useEffect(() => {
    const el = heading.current; if (!el || typeof title !== 'string' || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([e]) => setAppBar({ title, show: !e.isIntersecting && e.boundingClientRect.top < 80 }), { rootMargin: '-72px 0px 0px 0px' });
    io.observe(el); return () => { io.disconnect(); setAppBar({ show: false }); };
  }, [title]);
  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 sm:items-end sm:gap-x-6">
      <div className="flex min-w-0 items-center gap-4">{tile ?? (Icon && <IconTile icon={Icon} large />)}<div className="min-w-0">{back}<h1 ref={heading} className="text-[1.65rem] leading-tight">{title}</h1>{about && <p className="mt-0.5 max-w-prose text-soft">{about}</p>}</div></div>
      {children && <div className="no-print flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}
/** Three bouncing dots for small waits. The word stays for screen readers. */
export const Spinner = ({ text = 'Loading' }) => <div role="status" className="flex items-center justify-center p-12"><span className="flex items-end gap-1.5" aria-hidden>{[0, 1, 2].map((i) => <span key={i} className="dot-bounce size-2.5 rounded-full bg-brand" style={{ animationDelay: `${i * 0.15}s` }} />)}</span><span className="sr-only">{text}</span></div>;
/** Full-screen loader while the app starts: the app icon breathing above a sliding bar. Identical to the loader in index.html.
 * Its animations are timed from page load (start time 0), like the one in index.html, so each hand-over on the way in
 * (index.html, then every AppLoader React mounts) lands on the same frame and looks like one loader. */
export function AppLoader() {
  const box = useRef(null);
  useLayoutEffect(() => { box.current?.getAnimations({ subtree: true }).forEach((a) => { a.startTime = 0; }); }, []);
  return (
    <div ref={box} role="status" className="fixed inset-0 z-50 grid place-items-center bg-page">
      <div className="flex flex-col items-center">
        <span className="relative grid size-20 place-items-center"><span aria-hidden className="loader-ring absolute inset-0 rounded-[1.6rem] bg-brand/25" /><img src="/icon.svg" alt="" className="loader-breathe relative size-16 rounded-2xl" /></span>
        <span aria-hidden className="mt-7 block h-1 w-28 overflow-hidden rounded-full bg-line"><span className="loader-bar block h-full w-2/5 rounded-full bg-brand" /></span>
        <span className="sr-only">Loading</span>
      </div>
    </div>
  );
}
/** Placeholder in the shape of a page (title, figures, a list) while a page's code downloads. */
export const PageLoader = () => (
  <div role="status" aria-label="Loading" className="page-in">
    <span className="skeleton mb-2 block h-8 w-48" /><span className="skeleton mb-6 block h-4 w-72 max-w-full" />
    <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="rounded-2xl border border-line bg-surface p-4"><span className="skeleton mb-3 block size-9 rounded-xl" /><span className="skeleton mb-2 block h-3.5 w-2/3" /><span className="skeleton block h-6 w-1/2" /></div>)}</div>
    <div className="rounded-2xl border border-line bg-surface"><Skeleton rows={5} /></div>
  </div>
);
export const Empty = ({ icon: Icon = Inbox, title, children, action, tone = 'brand' }) => (
  <div className="flex flex-col items-center px-6 py-12 text-center"><span className={cx('mb-4 grid size-14 place-items-center rounded-2xl', TILE[tone] ?? TILE.brand)}><Icon className="size-6" aria-hidden /></span><p className="text-[17px] font-semibold">{title}</p>{children && <p className="mt-1 max-w-sm text-soft">{children}</p>}{action && <div className="mt-5">{action}</div>}</div>
);
export const Problem = ({ error, retry }) => <Empty icon={AlertTriangle} tone="bad" title={error?.status === 0 ? 'No internet connection' : 'This could not be loaded'} action={retry && <Button icon={RotateCw} onClick={() => retry()}>Try again</Button>}>{error?.status === 0 ? 'Check your connection and try again.' : error?.message}</Empty>;
/** Placeholder rows in the shape of a list while it loads. */
export const Skeleton = ({ rows = 4 }) => (
  <div role="status" aria-label="Loading" className="space-y-4 p-5">
    {Array.from({ length: rows }, (_, i) => <div key={i} className="flex items-center gap-3"><span className="skeleton size-10 shrink-0 rounded-xl" /><span className="flex-1 space-y-2"><span className="skeleton block h-3.5" style={{ width: `${70 - i * 9}%` }} /><span className="skeleton block h-3 w-1/3" /></span></div>)}
  </div>
);
/** Shows loading, error or content for a query. */
export const Load = ({ query, children }) => (query.data !== undefined && query.data !== null ? children(query.data) : query.isError ? <Problem error={query.error} retry={query.refetch} /> : <Skeleton />);

export const Note = ({ tone = 'info', title, children, action, className }) => <div className={cx('flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3 text-[15px]', BADGE[tone], className)}><div className="min-w-0 flex-1 basis-60">{title && <p className="font-semibold">{title}</p>}{children && <div className={tone === 'plain' ? '' : 'text-ink/85'}>{children}</div>}</div>{action}</div>;

/** One figure. `part` (0–100) adds a thin bar under it. */
/** Card colours by tone: a soft wash from the top-left corner, a round icon tile and a faint wave. Matches TintStat in bars.jsx. */
const STAT_TINT = {
  brand: ['from-brand-wash', 'bg-brand-soft text-brand-text', 'text-brand'], good: ['from-good-wash', 'bg-good/15 text-good', 'text-good'], info: ['from-info-wash', 'bg-info/15 text-info', 'text-info'],
  warn: ['from-warn-wash', 'bg-warn/15 text-warn', 'text-warn'], bad: ['from-bad-wash', 'bg-bad/15 text-bad', 'text-bad'],
};
export const Stat = ({ label, value, note, tone, icon: Icon, part, to }) => {
  const As = to ? NavLink : 'div'; const [wash, tile, ink] = STAT_TINT.brand; // One blue look for every card; tone colours the value.
  const badge = Icon && <span aria-hidden className={cx('grid size-11 shrink-0 place-items-center rounded-full', tile)}><Icon className="size-[1.35rem]" /></span>;
  return (
    <As {...(to ? { to } : {})} className={cx('relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-linear-to-br to-surface to-75% p-4 shadow-low', wash, to && 'hover:border-brand-text')}>
      <svg aria-hidden viewBox="0 0 200 80" preserveAspectRatio="none" className={cx('pointer-events-none absolute right-0 bottom-0 h-12 w-3/5 opacity-[0.13]', ink)}><path d="M0 80 C40 66 64 34 112 38 S172 12 200 8 V80Z" fill="currentColor" /></svg>
      {badge && <span className="relative mb-2.5 sm:hidden">{badge}</span>}
      <span className="relative flex items-start justify-between gap-2"><span className="min-w-0"><span className="block text-[15px] font-medium text-soft">{label}</span><span className={cx('mt-0.5 block text-2xl leading-tight font-bold tracking-tight sm:text-[1.7rem]', tone === 'bad' && 'text-bad', tone === 'good' && 'text-good')}>{value}</span></span>{badge && <span className="max-sm:hidden">{badge}</span>}</span>
      {part != null && <span aria-hidden className="relative mt-2.5 block h-1.5 overflow-hidden rounded-full bg-surface/70"><span className="block h-full rounded-full bg-brand" style={{ width: `${Math.min(Math.max(part, 0), 100)}%` }} /></span>}
      {note && <span className="relative mt-1.5 text-sm text-soft">{note}</span>}
    </As>
  );
};

export const Stats = ({ children }) => <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] lg:gap-4 max-md:[&>*:last-child:nth-child(odd)]:col-span-2">{children}</div>;

export const Avatar = ({ name, photo, size = 'size-9' }) => (photo ? <img src={fileUrl(photo)} alt="" className={cx('shrink-0 rounded-full bg-sunken object-cover', size)} /> : <span aria-hidden className={cx('grid shrink-0 place-items-center rounded-full bg-brand-wash text-sm font-semibold text-brand-text', size)}>{initials(name)}</span>);

// Phones show tabs as an even grid of segments so every one is in view; wider screens use an underlined row.
const tabClass = (on, span = '') => cx('inline-flex items-center gap-2 font-medium transition-[color,background-color,transform] sm:whitespace-nowrap', span,
  'max-sm:min-h-9 max-sm:justify-center max-sm:rounded-lg max-sm:px-2 max-sm:py-1.5 max-sm:text-center max-sm:text-[13px] max-sm:leading-tight sm:border-b-2 sm:px-3 sm:py-3 sm:text-[15px] max-sm:active:scale-[0.97]',
  on ? 'max-sm:bg-brand max-sm:text-on-brand max-sm:shadow-sm sm:border-brand-text sm:text-brand-text' : 'max-sm:text-soft sm:border-transparent sm:text-soft hover:text-ink');
/** Phone grid of six columns: tabs share rows evenly and the last row stretches to fill. */
const SPAN = { 2: 'max-sm:col-span-2', 3: 'max-sm:col-span-3', 6: 'max-sm:col-span-6' };
const tabSpan = (i, n) => { const cols = n <= 3 ? n : n === 4 ? 2 : 3; const rem = n % cols; return SPAN[rem && i >= n - rem ? 6 / rem : 6 / cols]; };
/** Seven days in one row that fits a phone: weekday, date and a dot on today. */
export function DayStrip({ days, value, onChange, label = 'Day', className = 'mb-4' }) {
  return (
    <div role="tablist" aria-label={label} className={cx('grid grid-cols-7 gap-1.5', className)}>{days.map((iso) => { const d = new Date(`${iso}T00:00:00`); const on = iso === value; return (
      <button key={iso} type="button" role="tab" aria-selected={on} onClick={() => onChange(iso)} className={cx('flex h-16 min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl border text-sm transition-transform active:scale-[0.97]', on ? 'border-brand bg-brand text-on-brand shadow-sm' : 'border-line bg-surface text-soft hover:bg-sunken')}>
        <span className="text-xs font-medium">{d.toLocaleDateString('en-IN', { weekday: 'short' })}</span><span className={cx('num text-lg leading-none font-semibold', !on && 'text-ink')}>{d.getDate()}</span>
        <span aria-hidden className={cx('size-1 rounded-full', iso === today() ? (on ? 'bg-on-brand' : 'bg-brand') : 'bg-transparent')} />
      </button>); })}</div>
  );
}
/** One line of tabs. Arrows appear at an edge that hides more tabs, for people without touch or a sideways wheel. */
function TabRow({ children, label, role, bar }) {
  const ref = useRef(null); const shown = useRef(null); const [more, setMore] = useState([false, false]);
  const measure = () => { const r = ref.current; if (!r) return; const next = [r.scrollLeft > 4, r.scrollLeft + r.clientWidth < r.scrollWidth - 4]; setMore((m) => (m[0] === next[0] && m[1] === next[1] ? m : next)); };
  useEffect(() => { const el = ref.current?.querySelector('[aria-current=page],[aria-selected=true]'); if (el && el !== shown.current) { shown.current = el; if (el.offsetLeft < ref.current.scrollLeft + 40 || el.offsetLeft + el.offsetWidth > ref.current.scrollLeft + ref.current.clientWidth - 40) ref.current.scrollLeft = el.offsetLeft - 56; } measure(); });
  useEffect(() => { const o = new ResizeObserver(measure); o.observe(ref.current); return () => o.disconnect(); }, []);
  const arrow = (on, side, Icon) => on && <button type="button" tabIndex={-1} aria-hidden onMouseDown={(e) => e.preventDefault()} onClick={() => ref.current.scrollBy({ left: side * ref.current.clientWidth * 0.7, behavior: 'smooth' })} className={cx('absolute inset-y-0 flex w-14 items-center text-soft hover:text-ink max-sm:hidden', side < 0 ? 'left-0 justify-start pl-1' : 'right-0 justify-end pr-1', bar ? (side < 0 ? 'bg-linear-to-r from-surface from-55% to-transparent' : 'bg-linear-to-l from-surface from-55% to-transparent') : (side < 0 ? 'bg-linear-to-r from-page from-55% to-transparent' : 'bg-linear-to-l from-page from-55% to-transparent'))}><Icon className="size-5" /></button>;
  return <div className={cx('no-print relative sm:border-b sm:border-line', bar ? '-mx-4 -mt-6 mb-3 border-b sm:mb-6 border-line bg-surface px-4 py-3 sm:px-1 sm:py-0 lg:-mx-8 lg:px-5' : 'mb-5')}><div ref={ref} role={role} aria-label={label} onScroll={measure} className="relative flex max-sm:grid max-sm:grid-cols-6 max-sm:gap-1 max-sm:rounded-xl max-sm:bg-sunken max-sm:p-1 sm:overflow-x-auto sm:overflow-y-hidden">{children}</div>{arrow(more[0], -1, ChevronLeft)}{arrow(more[1], 1, ChevronRight)}</div>;
}
/** `bar` joins the tabs to the top bar of the page. */
export const LinkTabs = ({ items, label = 'Section', bar }) => (items.length > 1 ? <nav><TabRow label={label} bar={bar}>{items.map((t, i) => <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => tabClass(isActive, tabSpan(i, items.length))}>{t.label}</NavLink>)}</TabRow></nav> : null);
export const Tabs = ({ items, value, onChange, label }) => <TabRow role="tablist" label={label}>{items.map((t, i) => <button key={t.value} type="button" role="tab" aria-selected={t.value === value} onClick={() => onChange(t.value)} className={tabClass(t.value === value, tabSpan(i, items.length))}>{t.icon && <t.icon className="size-[1.1rem] shrink-0" aria-hidden />}{t.label}{t.count > 0 && <span className="num rounded-md bg-sunken px-1.5 text-[13px] text-soft">{number(t.count)}</span>}</button>)}</TabRow>;
export const Segmented = ({ options, value, onChange, label, full }) => <div role="group" aria-label={label} className={cx('max-w-full gap-0.5 rounded-xl bg-sunken p-1', full ? 'flex' : 'inline-flex flex-wrap')}>{options.map((o) => <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)} className={cx(full ? 'h-10 flex-1' : 'h-8', 'rounded-lg px-3 text-sm font-medium whitespace-nowrap', o.value === value ? 'bg-raised text-ink shadow-sm ring-1 ring-line' : 'text-soft hover:text-ink')}>{o.label}</button>)}</div>;

/** Modal dialog. `side` slides in from the right for record details. */
export function Dialog({ title, sub, onClose, children, footer, side, wide }) {
  const ref = useRef(null); const id = useId(); const close = useRef(onClose); close.current = onClose; const downOutside = useRef(false);
  useBackClose(true, () => close.current());
  // On phones a dialog is a bottom sheet: drag its handle or header down to close it, like a native sheet.
  const panel = useRef(null); const drag = useRef(null);
  const onDown = (e) => {
    if (side || window.innerWidth >= 640 || e.target.closest('button, a, input, select, textarea')) return;
    drag.current = { y: e.clientY, dy: 0, t: performance.now() }; e.currentTarget.setPointerCapture?.(e.pointerId); panel.current.style.transition = 'none';
  };
  const onMove = (e) => { const d = drag.current; if (!d) return; d.dy = Math.max(0, e.clientY - d.y); panel.current.style.transform = `translateY(${d.dy}px)`; };
  const onUp = () => {
    const d = drag.current; if (!d) return; drag.current = null; const p = panel.current; p.style.transition = 'transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1)';
    if (d.dy > 110 || (d.dy > 40 && d.dy / (performance.now() - d.t) > 0.6)) { p.style.transform = 'translateY(100%)'; haptic(); setTimeout(() => close.current(), 180); } else p.style.transform = '';
  };
  useEffect(() => { const d = ref.current; if (!d.open) { d.showModal(); if (!d.querySelector('[autofocus]')) d.focus(); } document.documentElement.style.overflow = 'hidden'; return () => { if (document.querySelectorAll('dialog[open]').length <= 1) document.documentElement.style.overflow = ''; }; }, []);
  return createPortal(
    <dialog ref={ref} tabIndex={-1} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); if (e.target === ref.current) close.current(); }}
      onMouseDown={(e) => { downOutside.current = e.target === ref.current; }} onClick={(e) => { if (e.target === ref.current && downOutside.current) close.current(); }}
      className={cx('fixed m-0 max-h-none max-w-none bg-transparent p-0 text-ink', side ? 'sheet top-0 right-0 left-auto h-dvh w-full sm:w-[min(40rem,94vw)]' : cx('pop inset-x-0 bottom-0 top-auto w-full sm:inset-0 sm:m-auto sm:h-fit', wide ? 'sm:w-[min(54rem,94vw)]' : 'sm:w-[min(33rem,94vw)]'))}>
      <div ref={panel} className={cx('flex flex-col overflow-hidden bg-raised shadow-pop', side ? 'h-full pt-(--sat) pb-(--sab) sm:rounded-l-2xl' : 'max-h-[92dvh] rounded-t-3xl pb-(--sab) sm:rounded-2xl sm:pb-0')}>
        <div className="touch-none sm:touch-auto" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          {!side && <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden><span className="h-1.5 w-10 rounded-full bg-line-strong" /></div>}
        <header className="flex items-start gap-3 border-b border-line px-5 py-3.5 max-sm:pt-2"><div className="min-w-0 flex-1 pt-1"><h2 id={id} className="text-lg leading-snug wrap-break-word">{title}</h2>{sub && <div className="mt-0.5 text-sm text-soft">{sub}</div>}</div><IconButton label="Close" icon={X} small onClick={() => onClose()} /></header>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3.5 max-sm:*:flex-1">{footer}</footer>}
      </div>
    </dialog>, document.body);
}
export const Confirm = ({ title, text, confirm = 'Confirm', danger, busy, onConfirm, onClose }) => <Dialog title={title} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind={danger ? 'danger-solid' : 'primary'} busy={busy} onClick={onConfirm}>{confirm}</Button></>}><p className="text-soft">{text}</p></Dialog>;

/** Small menu that opens under a button. */
export function Menu({ button, children, label, align = 'right', className }) {
  const [open, setOpen] = useState(false); const ref = useRef(null); useBackClose(open, () => setOpen(false));
  // Closes on Escape, a tap or click outside, scrolling the page (not the menu itself) and resizing.
  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => !ref.current?.contains(e.target);
    const off = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : e.type === 'resize' || outside(e)) setOpen(false); };
    const events = [['pointerdown', document], ['keydown', document], ['scroll', document, true], ['resize', window]];
    events.forEach(([t, el, capture]) => el.addEventListener(t, off, capture));
    return () => events.forEach(([t, el, capture]) => el.removeEventListener(t, off, capture));
  }, [open]);
  return <div ref={ref} className={cx('relative', className)}>{button({ onClick: () => setOpen(!open), 'aria-expanded': open, 'aria-label': label })}{open && <div className={cx('absolute z-30 mt-1.5 min-w-52 rounded-xl border border-line bg-raised p-1.5 shadow-pop', align === 'right' ? 'right-0' : 'left-0')} onClick={() => setOpen(false)}>{children}</div>}</div>;
}
export const MenuItem = ({ icon: Icon, children, active, as: As = 'button', ...p }) => <As {...(As === 'button' ? { type: 'button' } : {})} {...p} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[15px] hover:bg-sunken">{Icon && <Icon className="size-4 text-soft" aria-hidden />}<span className="min-w-0 flex-1">{children}</span>{active && <Check className="size-4 text-brand-text" aria-hidden />}</As>;

/** Rows per page in every list. */
export const PAGE_SIZE = 10;
/** Page numbers to show: the first, the last and two either side of the current one, with gaps as null. */
const pageList = (page, pages) => { const keep = [...new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages))].sort((x, y) => x - y); return keep.flatMap((n, i) => (i && n - keep[i - 1] > 1 ? [null, n] : [n])); };
export function Pager({ page, size, total, onPage }) {
  const pages = Math.max(Math.ceil(total / size), 1); if (total <= size) return null; page = Math.min(Math.max(Number(page) || 1, 1), pages);
  const step = (cls, n) => cx('grid h-9 min-w-9 place-items-center rounded-lg px-2 text-sm font-medium', cls, n === page ? 'btn-brand text-on-brand' : 'text-soft hover:bg-sunken hover:text-ink');
  const from = number((page - 1) * size + 1); const to = number(Math.min(page * size, total));
  const round = 'grid size-10 place-items-center rounded-full border border-line bg-raised text-ink shadow-low press disabled:opacity-40 disabled:shadow-none';
  return (
    <nav aria-label="Pages" className="border-t border-line px-4 py-3 text-sm text-soft">
      <div className="flex items-center justify-between gap-3 sm:hidden">
        <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)} className={round}><ChevronLeft className="size-5" aria-hidden /></button>
        <p className="num text-center leading-tight"><span className="block font-semibold text-ink">Page {number(page)} of {number(pages)}</span><span className="text-xs text-faint">{from}–{to} of {number(total)}</span></p>
        <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)} className={round}><ChevronRight className="size-5" aria-hidden /></button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 max-sm:hidden">
        <span className="num">Showing {from}–{to} of {number(total)}</span>
        <span className="flex items-center gap-1">
          <IconButton small label="Previous page" icon={ChevronLeft} disabled={page <= 1} onClick={() => onPage(page - 1)} />
          {pageList(page, pages).map((n, i) => (n === null ? <span key={`gap${i}`} aria-hidden className="w-6 text-center">…</span> : <button key={n} type="button" aria-label={`Page ${n}`} aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)} className={step('num', n)}>{n}</button>))}
          <IconButton small label="Next page" icon={ChevronRight} disabled={page >= pages} onClick={() => onPage(page + 1)} />
        </span>
      </div>
    </nav>
  );
}

/** Whether this browser has the popover API (Chrome 114+). Checked once: older WebViews throw on ':popover-open'. */
const POPOVER = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype;
/** Messages sit in the top layer so open dialogs never cover them. */
export function Toasts() {
  const items = useToasts(); const ref = useRef(null);
  // Older Android WebViews have no popover support: there the messages are a plain layer above the page instead.
  useEffect(() => { const el = ref.current; if (!POPOVER || !el) return; if (el.matches(':popover-open')) el.hidePopover(); if (items.length) el.showPopover(); }, [items]);
  const last = items.at(-1); useEffect(() => { if (last && last.tone !== 'info') haptic(last.tone === 'bad' ? 'error' : 'success'); }, [last]);
  return <div ref={ref} popover={POPOVER ? 'manual' : undefined} role="status" aria-live="polite" className="fixed inset-x-0 z-[200] top-auto bottom-[calc(5rem_+_var(--sab))] m-0 mx-auto w-[min(26rem,92vw)] space-y-2 border-0 bg-transparent p-0 sm:bottom-6">{items.map((t) => <div key={t.id} className="flex items-start gap-3 rounded-xl border border-line bg-raised px-4 py-3 text-ink shadow-pop">{t.tone === 'bad' ? <AlertTriangle className="mt-0.5 size-5 shrink-0 text-bad" aria-hidden /> : t.tone === 'info' ? <Info className="mt-0.5 size-5 shrink-0 text-info" aria-hidden /> : <Check className="mt-0.5 size-5 shrink-0 text-good" aria-hidden />}<p className="min-w-0 flex-1 wrap-break-word">{t.text}</p><button type="button" aria-label="Dismiss" className="text-faint hover:text-ink" onClick={() => dismiss(t.id)}><X className="size-4" /></button></div>)}</div>;
}
/** Simple static table for figures already loaded. */
/**
 * Tells whether a table fits its box without sideways scrolling. Tables that do not fit are shown as
 * one block per row with every value labelled. Checks again when the box is resized or the rows change.
 */
export function useFits(rows) {
  const box = useRef(null); const key = rows.map((r, i) => r.id ?? i).join(',');
  const [tooWide, setTooWide] = useState(null); const [width, setWidth] = useState(0);
  // A table that did not fit is tried again only when the box is wider than when it failed, or the rows change.
  const fits = !(tooWide && tooWide.key === key && width <= tooWide.width + 8);
  useLayoutEffect(() => { const el = box.current; const t = el?.querySelector('table'); if (fits && t && t.scrollWidth > el.clientWidth + 1) setTooWide({ key, width: el.clientWidth }); });
  useEffect(() => { const el = box.current; if (!el) return undefined; const o = new ResizeObserver(() => setWidth(el.clientWidth)); o.observe(el); return () => o.disconnect(); }, [rows.length > 0]);
  return [box, fits];
}
/** Labelled values of one row, for tables too wide for their box. */
export const Fields = ({ items }) => <dl className="grid grid-cols-2 gap-x-5 gap-y-2 text-sm sm:grid-cols-3 xl:grid-cols-4">{items.map(([k, label, value, right]) => <div key={k} className="min-w-0"><dt className="text-xs text-faint">{label}</dt><dd className={cx('wrap-break-word text-ink', right && 'num')}>{value ?? '–'}</dd></div>)}</dl>;

/** `paged` splits long tables into pages of PAGE_SIZE rows. */
export function PlainTable({ columns, rows: all, empty = 'Nothing to show yet', paged }) {
  const [page, setPage] = useState(1); const last = Math.max(Math.ceil(all.length / PAGE_SIZE), 1); const at = Math.min(page, last);
  const rows = paged ? all.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE) : all; const [box, fits] = useFits(rows);
  if (!all.length) return <Empty title={empty} />;
  const show = (r, c) => (c.show ? c.show(r) : r[c.key]);
  return (
    <div ref={box} className="rounded-[inherit]">
      {fits ? <table className="w-full text-left text-[15px]"><thead><tr className="border-b border-line bg-sunken/50 text-sm text-soft">{columns.map((c) => <th key={c.key} scope="col" className={cx('px-3 py-2.5 align-bottom font-medium first:pl-4 last:pr-4', c.right && 'text-right')}>{c.label}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={r.id ?? i} className="border-b border-line last:border-0">{columns.map((c) => <td key={c.key} className={cx('px-3 py-2.5 align-middle wrap-break-word first:pl-4 last:pr-4', c.right && 'num text-right whitespace-nowrap')}>{show(r, c)}</td>)}</tr>)}</tbody></table>
        : <ul className="divide-y divide-line">{rows.map((r, i) => <li key={r.id ?? i} className="px-4 py-3"><p className="mb-2 font-medium">{show(r, columns[0])}</p><Fields items={columns.slice(1).map((c) => [c.key, c.label, show(r, c), c.right])} /></li>)}</ul>}
      {paged && <Pager page={at} size={PAGE_SIZE} total={all.length} onPage={setPage} />}
    </div>
  );
}
