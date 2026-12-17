// Page frame for staff and platform users: navigation, facility picker, notifications and account menu.
import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Building2, Camera, CalendarDays, CheckCheck, ChevronDown, ClipboardCheck, ClipboardList, Gavel, IndianRupee, LogOut, Megaphone, Menu as MenuIcon, Moon, Package, ScanFace, Siren, Smartphone, Sparkles, Sun, UserRound, X } from 'lucide-react';
import { api, fileUrl, useAct, useApi } from '../lib/api.js';
import { addDays, ago, date, humanize, initials, today } from '../lib/format.js';
import { navFor, sectionOf } from '../lib/nav.js';
import { haptic, isNative, notifyNew, openSetup, useBackClose } from '../lib/native.js';
import { useAppBar } from '../lib/appbar.js';
import { theme, useSession } from '../lib/session.jsx';
import { Face, PhotoDialog } from './ProfilePhoto.jsx';
import { QuickFind } from './QuickFind.jsx';
import { SideNav } from './SideNav.jsx';
import { Avatar, Button, Dialog, Empty, IconTile, LinkTabs, Menu, MenuItem, cx } from './ui.jsx';

export function Brand({ vendor, small }) {
  const name = vendor?.name ?? 'Hostel platform'; const cut = name.indexOf(' '); const [first, rest] = cut > 0 ? [name.slice(0, cut), name.slice(cut)] : [name, ''];
  const logo = cx('shrink-0 rounded-xl bg-white object-contain p-0.5 shadow-[0_2px_6px_rgb(0_0_0/0.18)] ring-1 ring-black/5', small ? 'size-8' : 'size-10');
  return (
    <span className="flex min-w-0 items-center gap-3">
      <img src={vendor?.logo ? fileUrl(vendor.logo) : '/icon.svg'} alt="" className={logo} />
      <span title={name} className={cx('min-w-0 truncate leading-none tracking-[-0.015em] text-side-ink', small ? 'text-base' : 'text-[19px]')}><span className="font-extrabold">{first}</span><span className="font-normal opacity-80">{rest}</span></span>
    </span>
  );
}

/** Icon and colour for each kind of notification. */
const LOOKS = [
  [/^(invoice|payment|fine|refund|deposit)/, IndianRupee, 'good'], [/^complaint/, ClipboardList, 'brand'], [/^(leave|late_return|absent|stay)/, CalendarDays, 'info'],
  [/^parcel/, Package, 'warn'], [/^(visitor|guest)/, UserRound, 'info'], [/^(sos|emergency)/, Siren, 'bad'], [/^(notice|survey|suggestion)/, Megaphone, 'brand'],
  [/^face/, ScanFace, 'warn'], [/^disciplinary/, Gavel, 'bad'], [/^(laundry|amenity)/, Sparkles, 'info'], [/^(low_stock|approval|report)/, ClipboardCheck, 'brand'],
];
const lookOf = (n) => { const [, icon, tone] = LOOKS.find(([re]) => re.test(n.event ?? '')) ?? [null, Bell, 'brand']; return { icon, tone: n.urgent ? 'bad' : tone }; };
const usePhone = () => { const q = '(max-width: 639px)'; const [on, setOn] = useState(() => matchMedia(q).matches); useEffect(() => { const m = matchMedia(q); const f = () => setOn(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []); return on; };

function NotificationList({ rows, onOpen }) {
  if (!rows) return null;
  if (!rows.length) return <Empty icon={Bell} title="You are up to date">New messages from your hostel show here.</Empty>;
  return (
    <ul className="grid gap-1">
      {rows.map((n) => {
        const { icon, tone } = lookOf(n); const unread = !n.read_at;
        return (
          <li key={n.id}>
            <button type="button" onClick={() => onOpen(n)} className={cx('flex w-full items-start gap-3 rounded-2xl p-3 text-left hover:bg-sunken', unread && 'bg-brand-wash/50')}>
              <IconTile icon={icon} tone={tone} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2"><span className={cx('min-w-0 flex-1 text-[15px] leading-snug', unread ? 'font-semibold' : 'font-medium', n.urgent && 'text-bad')}>{n.title}</span><span className="shrink-0 text-xs text-faint">{ago(n.at)}</span></span>
                <span className="mt-0.5 line-clamp-2 text-sm text-soft">{n.body}</span>
              </span>
              <span aria-label={unread ? 'Unread' : undefined} className={cx('mt-1.5 size-2 shrink-0 rounded-full', unread ? 'bg-brand' : 'bg-transparent')} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function NotificationBell({ onNavigate }) {
  // The app keeps checking while in the background, so new ones can show as Android notifications.
  const { data } = useApi('/notifications', { refetchInterval: 30_000, refetchIntervalInBackground: isNative() }); const navigate = useNavigate();
  useEffect(() => { notifyNew(data?.rows); }, [data]);
  const read = useAct((ids) => api.post('/notifications/read', ids ? { ids } : {}), { quiet: true });
  const unread = data?.unread ?? 0; const phone = usePhone(); const [sheet, setSheet] = useState(false);
  const open = (n) => { setSheet(false); if (!n.read_at) read.mutate([n.id]); if (n.link) (onNavigate ?? navigate)(n.link); };
  const label = unread ? `Notifications, ${unread} unread` : 'Notifications';
  const bell = (p) => <button type="button" {...p} className="press relative grid size-10 shrink-0 place-items-center rounded-xl text-soft hover:bg-sunken hover:text-ink lg:border lg:border-line lg:bg-surface lg:hover:border-line-strong"><Bell className="size-5" aria-hidden />{unread > 0 && <span className="num absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-bad px-1 text-[10.5px] leading-none font-bold text-surface ring-2 ring-surface">{unread > 99 ? '99+' : unread}</span>}</button>;
  const markAll = () => read.mutate();
  // Phones get a bottom sheet; wider screens a dropdown under the bell.
  if (phone) return <>
    {bell({ onClick: () => { haptic(); setSheet(true); }, 'aria-label': label })}
    {sheet && <Dialog title="Notifications" sub={unread ? `${unread} unread` : 'All caught up'} onClose={() => setSheet(false)} footer={unread > 0 && <Button icon={CheckCheck} onClick={markAll}>Mark all as read</Button>}><div className="-mx-3 -my-2"><NotificationList rows={data?.rows} onOpen={open} /></div></Dialog>}
  </>;
  return (
    <Menu label={label} button={bell}>
      <div className="w-[24rem]">
        <div className="flex items-center justify-between px-3 pt-1.5 pb-2"><h2 className="text-base">Notifications</h2>{unread > 0 && <button type="button" className="text-sm font-medium text-brand-text" onClick={(e) => { e.stopPropagation(); markAll(); }}>Mark all read</button>}</div>
        <div className="max-h-[65dvh] overflow-y-auto"><NotificationList rows={data?.rows} onOpen={open} /></div>
      </div>
    </Menu>
  );
}

export function AccountMenu({ to = '/account' }) {
  const { me, signOut } = useSession();
  return (
    <><span aria-hidden className="mx-1 h-8 w-px shrink-0 bg-line max-lg:hidden" /><Menu label="Your account" button={(p) => <button type="button" {...p} className="press flex shrink-0 items-center gap-2.5 rounded-full lg:rounded-xl lg:py-1 lg:pr-2 lg:pl-1 lg:hover:bg-sunken"><span className="block rounded-full ring-2 ring-brand/35 ring-offset-2 ring-offset-surface"><Avatar name={me.user.name} photo={me.user.photo} size="size-9" /></span><span className="min-w-0 text-left max-lg:hidden"><span className="block max-w-36 truncate text-[14.5px] leading-tight font-semibold text-ink">{me.user.name.split(' ')[0]}</span><span className="mt-0.5 block max-w-36 truncate text-xs text-soft">{me.role || humanize(me.portal)}</span></span><ChevronDown className="size-4 text-soft max-lg:hidden" aria-hidden /></button>}>
      <div className="px-3 pt-1.5 pb-2.5"><p className="font-semibold">{me.user.name}</p><p className="text-sm text-soft">{me.role || (me.portal === 'platform' ? me.platform?.label ?? 'Super admin' : me.portal === 'parent' ? 'Parent' : 'Resident')}</p></div>
      <div className="mx-1 mb-1"><ThemeSwitch /></div>
      <MenuItem as={Link} to={to} icon={UserRound}>Account and security</MenuItem>
      {isNative() && <MenuItem icon={Smartphone} onClick={openSetup}>App permissions</MenuItem>}
      <MenuItem icon={LogOut} onClick={signOut}>Sign out</MenuItem>
    </Menu></>
  );
}

function FacilityPicker() {
  const { me, facilityId, setFacility } = useSession();
  const tile = <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-wash text-brand-text"><Building2 className="size-[18px]" /></span>;
  if (me.facilities.length < 2) return me.facilities[0] ? <span className="hidden min-w-0 items-center gap-3 text-base font-semibold text-ink sm:flex">{tile}<span className="truncate">{me.facilities[0].name}</span></span> : null;
  const current = me.facilities.find((x) => String(x.id) === facilityId);
  return (
    <Menu label="Choose facility" align="left" className="min-w-0" button={(p) => <button type="button" {...p} className="press flex h-11 max-w-full items-center gap-3 rounded-xl border border-line bg-surface pr-3 pl-1.5 text-base font-semibold text-ink shadow-[0_1px_2px_rgb(23_43_60/0.04)] hover:border-line-strong sm:max-w-80">{tile}<span className="truncate">{current?.name ?? 'All facilities'}</span><ChevronDown className="ml-0.5 size-[18px] shrink-0 text-soft" aria-hidden /></button>}>
      <MenuItem active={!current} onClick={() => setFacility('')}>All facilities</MenuItem>
      {me.facilities.map((x) => <MenuItem key={x.id} active={x === current} onClick={() => setFacility(x.id)}>{x.name}</MenuItem>)}
    </Menu>
  );
}

/** Keeps a live emergency visible on every page. */
function SosBanner() {
  const { can } = useSession(); const { data } = useApi(can('emergency') && '/r/emergencies?f_status=active&size=3', { refetchInterval: 15_000 });
  if (!data?.total) return null;
  const e = data.rows[0];
  return <Link to={`/r/emergencies/${e.id}`} role="alert" className="flex items-center gap-3 bg-bad px-4 py-2.5 font-semibold text-surface lg:px-8"><Siren className="size-5 shrink-0 animate-pulse" aria-hidden /><span className="min-w-0 flex-1 truncate">SOS: {e._label}{e.resident_id__label ? `, ${e.resident_id__label}` : ''}{data.total > 1 ? ` and ${data.total - 1} more` : ''}</span><span className="underline">Respond</span></Link>;
}

function SupportBanner() {
  const { me } = useSession(); const end = useMutation({ mutationFn: () => api.del('/platform/support'), onSuccess: () => window.location.assign('/') });
  return me.support ? <div className="flex flex-wrap items-center justify-between gap-3 bg-warn-wash px-4 py-2 text-warn lg:px-8"><span>Support access to <strong>{me.vendor.name}</strong>. Everything you do is recorded.</span><Button small busy={end.isPending} onClick={() => end.mutate()}>End access</Button></div> : null;
}

/** Tells staff when the subscription is about to end, or why changes are blocked. */
function SubscriptionBanner() {
  const { me } = useSession(); const until = me.vendor?.subscription_until; if (!until || until > addDays(today(), 14)) return null;
  const over = until < today(); if (!over && !me.owner) return null;
  return <p role="status" className={cx('px-4 py-2 lg:px-8', over ? 'bg-bad-wash text-bad' : 'bg-warn-wash text-warn')}>{over ? `The subscription ended on ${date(until)}. You can read and export records, but not change them until it is renewed.` : `The subscription ends on ${date(until)}. Renew it to keep making changes.`}</p>;
}

/** Sections that earn a place in the phone tab bar, most used first. The rest are in the menu. */
const TAB_ORDER = ['Gate', 'Residents', 'Complaints', 'Billing', 'Attendance', 'Food', 'Laundry', 'Occupancy'];
/** Phone tab bar for staff: Home, up to three of their sections, and the full menu. */
function TabBar({ nav, section, onMenu }) {
  const items = nav.flatMap((g) => g.items);
  const tabs = [items.find((i) => i.label === 'Home'), ...TAB_ORDER.map((l) => items.find((i) => i.label === l)).filter(Boolean).slice(0, 3)].filter(Boolean);
  const cell = 'flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium';
  const pill = (on) => cx('grid h-8 w-14 place-items-center rounded-full transition-colors', on && 'bg-brand-wash');
  return (
    <nav aria-label="Quick links" className="no-print fixed inset-x-0 bottom-0 z-20 grid border-t border-line bg-surface pb-(--sab) lg:hidden" style={{ gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))` }}>
      {tabs.map((i) => { const on = section?.label === i.label; const Icon = i.icon; return <Link key={i.label} to={i.tabs[0].to} onClick={() => haptic()} aria-current={on ? 'page' : undefined} className={cx(cell, on ? 'text-brand-text' : 'text-soft')}><span className={pill(on)}><Icon className="size-5" aria-hidden /></span>{i.label}</Link>; })}
      <button type="button" onClick={() => { haptic(); onMenu(); }} className={cx(cell, 'text-soft')}><span className={pill(false)}><MenuIcon className="size-5" aria-hidden /></span>Menu</button>
    </nav>
  );
}

/** Light or dark, with the one in use highlighted. Until someone picks, the app follows the phone. */
function ThemeSwitch() {
  const [mode, setMode] = useState(() => document.documentElement.dataset.theme ?? 'light');
  return <div className="grid grid-cols-2 gap-1 rounded-xl bg-side-on/70 p-1" role="group" aria-label="Appearance">{[['light', Sun, 'Light'], ['dark', Moon, 'Dark']].map(([t, Icon, name]) => <button key={t} type="button" aria-pressed={mode === t} onClick={(e) => { e.stopPropagation(); theme.set(t); setMode(t); haptic(); }} className={cx('flex h-9 items-center justify-center gap-2 rounded-lg text-sm font-medium', mode === t ? 'bg-raised text-ink shadow-sm ring-1 ring-line' : 'text-soft hover:text-ink')}><Icon className="size-4" aria-hidden />{name}</button>)}</div>;
}

/** Phone menu: who is signed in, the sections as tiles, then appearance and sign out. */
function Drawer({ groups, onClose }) {
  const { me, signOut } = useSession(); const [photo, setPhoto] = useState(false); const staff = ['staff', 'platform'].includes(me.portal);
  return (
    <div className="fixed inset-0 z-40 lg:hidden">
      <div className="drawer-fade absolute inset-0 bg-black/45" onClick={onClose} />
      <aside aria-label="Menu" className="drawer-in absolute inset-y-0 left-0 flex w-[19rem] max-w-[86vw] flex-col overflow-hidden rounded-r-3xl bg-side text-side-ink shadow-pop">
        <div className="relative overflow-hidden border-b border-side-line bg-linear-to-br from-[color-mix(in_oklab,var(--brand)_34%,var(--surface))] to-[color-mix(in_oklab,var(--brand)_18%,var(--surface))] px-5 pt-[calc(var(--sat)_+_1.1rem)] pb-5 text-ink">
          <span aria-hidden className="pointer-events-none absolute -top-10 -right-8 size-36 rounded-full bg-surface/35" /><span aria-hidden className="pointer-events-none absolute -bottom-14 left-20 size-28 rounded-full bg-surface/25" />
          <button type="button" aria-label="Close menu" onClick={onClose} className="absolute top-[calc(var(--sat)_+_0.75rem)] right-3 grid size-9 place-items-center rounded-full bg-surface/70 text-ink shadow-sm hover:bg-surface"><X className="size-5" aria-hidden /></button>
          {staff ? <button type="button" onClick={() => setPhoto(true)} aria-label={me.user.photo ? 'Change profile photo' : 'Add a profile photo'} className="relative block rounded-full active:scale-95">
            <Face name={me.user.name} photo={me.user.photo} className="size-16 bg-surface text-xl text-brand-text ring-[3px] ring-white shadow-lg" />
            <span aria-hidden className="absolute -right-0.5 -bottom-0.5 grid size-6 place-items-center rounded-full bg-white text-brand shadow-md"><Camera className="size-3.5" /></span>
          </button> : <Face name={me.user.name} photo={me.user.photo} className="size-14 bg-surface text-xl text-brand-text ring-2 ring-white" />}
          <p className="relative mt-3 truncate text-lg font-bold">{me.user.name}</p>
          <p className="relative mt-1 flex min-w-0 items-center gap-2 text-sm text-soft"><span className="shrink-0 rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-brand-text shadow-sm ring-1 ring-brand/25">{me.role || 'Staff'}</span>{me.vendor?.name && <span className="truncate">{me.vendor.name}</span>}</p>
        </div>
        <SideNav groups={groups} tiles />
        <div className="space-y-2.5 border-t border-side-line px-4 pt-3 pb-[calc(var(--sab)_+_0.75rem)]">
          <ThemeSwitch />
          <button type="button" onClick={signOut} className="nav-item flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-surface text-[15px] font-semibold text-bad ring-1 ring-bad/20 hover:bg-bad-wash"><LogOut className="size-4" aria-hidden />Sign out</button>
        </div>
      </aside>
      {photo && <PhotoDialog onClose={() => setPhoto(false)} />}
    </div>
  );
}

export function Shell({ children }) {
  const session = useSession(); const { me } = session; const { pathname } = useLocation(); const [open, setOpen] = useState(false); const bar = useAppBar();
  const nav = navFor(session); const section = sectionOf(nav, pathname);
  useEffect(() => setOpen(false), [pathname]); useBackClose(open, () => setOpen(false));
  const groups = nav.map((g) => ({ ...g, items: g.items.map((x) => ({ to: x.tabs[0].to, label: x.label, icon: x.icon, on: section?.label === x.label })) }));
  const menu = <SideNav groups={groups} />;
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand">Skip to content</a>
      <aside className="no-print rail sticky top-0 hidden h-dvh flex-col border-r border-side-line bg-side text-side-ink lg:flex"><Link to="/" className="mx-3 mb-2 flex h-16 shrink-0 items-center border-b border-side-line px-2"><Brand vendor={me.vendor} /></Link>{menu}</aside>
      {open && <Drawer groups={groups} onClose={() => setOpen(false)} />}
      <div className="flex min-w-0 flex-col">
        <SosBanner /><SupportBanner /><SubscriptionBanner />
        <header className="no-print sticky top-(--sat) z-20 flex h-16 items-center gap-2 border-b border-line bg-surface px-4 sm:gap-3 lg:gap-3.5 lg:px-8">
          <button type="button" aria-label="Open menu" title="Open menu" onClick={() => setOpen(true)} className="press -ml-1.5 grid size-11 shrink-0 place-items-center rounded-xl text-ink hover:bg-sunken lg:hidden"><MenuIcon className="size-6.5" strokeWidth={2.1} aria-hidden /></button>{bar.show && <span className="appbar-title min-w-0 flex-1 truncate text-[17px] font-semibold lg:hidden">{bar.title}</span>}<div className={cx('flex min-w-0', bar.show && 'max-lg:hidden')}><FacilityPicker /></div><span className={cx('flex-1', bar.show && 'max-lg:hidden')} /><QuickFind nav={nav} /><NotificationBell /><AccountMenu />
        </header>
        <main id="main" className="mx-auto w-full max-w-[90rem] flex-1 px-4 py-6 pb-[calc(6rem_+_var(--sab))] lg:px-8 lg:pb-6">{section && <LinkTabs bar items={section.tabs.map((t) => ({ to: t.to, label: t.label, end: !t.resource }))} label={section.label} />}<div key={pathname.replace(/\/\d+$/, '')} className="page-in">{children}</div></main>
        <TabBar nav={nav} section={section} onMenu={() => setOpen(true)} />
      </div>
    </div>
  );
}
