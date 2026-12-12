// Page frame for staff and platform users: navigation, facility picker, notifications and account menu.
import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Building2, ChevronDown, LogOut, Menu as MenuIcon, Moon, Siren, Smartphone, Sun, SunMoon, UserRound, X } from 'lucide-react';
import { api, fileUrl, useAct, useApi } from '../lib/api.js';
import { addDays, ago, date, today } from '../lib/format.js';
import { navFor, sectionOf } from '../lib/nav.js';
import { haptic, isNative, notifyNew, openSetup, useBackClose } from '../lib/native.js';
import { theme, useSession } from '../lib/session.jsx';
import { QuickFind } from './QuickFind.jsx';
import { SideNav } from './SideNav.jsx';
import { Avatar, Button, Empty, IconButton, LinkTabs, Menu, MenuItem, cx } from './ui.jsx';

export function Brand({ vendor, small }) {
  return <span className="flex min-w-0 items-center gap-2.5">{vendor?.logo ? <img src={fileUrl(vendor.logo)} alt="" className="size-8 rounded-lg object-contain" /> : <img src="/icon.svg" alt="" className="size-8 rounded-lg" />}<span className={cx('truncate font-semibold tracking-tight', small ? 'text-base' : 'text-[17px]')}>{vendor?.name ?? 'Hostel platform'}</span></span>;
}

export function NotificationBell({ onNavigate }) {
  // The app keeps checking while in the background, so new ones can show as Android notifications.
  const { data } = useApi('/notifications', { refetchInterval: 30_000, refetchIntervalInBackground: isNative() }); const navigate = useNavigate();
  useEffect(() => { notifyNew(data?.rows); }, [data]);
  const read = useAct((ids) => api.post('/notifications/read', ids ? { ids } : {}), { quiet: true });
  const unread = data?.unread ?? 0;
  return (
    <Menu label={unread ? `Notifications, ${unread} unread` : 'Notifications'} button={(p) => <button type="button" {...p} className="relative grid size-10 place-items-center rounded-lg text-soft hover:bg-sunken hover:text-ink"><Bell className="size-5" aria-hidden />{unread > 0 && <span className="num absolute top-1 right-0.5 grid min-w-4.5 place-items-center rounded-full bg-bad px-1 text-[11px] font-bold text-surface">{unread > 99 ? '99+' : unread}</span>}</button>}>
      <div className="w-[min(23rem,86vw)]">
        <div className="flex items-center justify-between px-3 py-1.5"><h2 className="text-base">Notifications</h2>{unread > 0 && <button type="button" className="text-sm font-medium text-brand-text" onClick={(e) => { e.stopPropagation(); read.mutate(); }}>Mark all read</button>}</div>
        <ul className="max-h-[60dvh] overflow-y-auto">
          {(data?.rows ?? []).map((n) => <li key={n.id}><button type="button" className={cx('flex w-full gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-sunken', !n.read_at && 'bg-brand-wash')} onClick={() => { if (!n.read_at) read.mutate([n.id]); if (n.link) (onNavigate ?? navigate)(n.link); }}><span className="min-w-0 flex-1"><span className={cx('block font-medium', n.urgent && 'text-bad')}>{n.title}</span><span className="line-clamp-2 text-sm text-soft">{n.body}</span><span className="text-xs text-faint">{ago(n.at)}</span></span></button></li>)}
          {data && !data.rows.length && <li><Empty icon={Bell} title="You are up to date" /></li>}
        </ul>
      </div>
    </Menu>
  );
}

export function AccountMenu({ to = '/account' }) {
  const { me, signOut } = useSession(); const [mode, setMode] = useState(theme.get());
  const pick = (t) => { theme.set(t); setMode(t); };
  return (
    <Menu label="Your account" button={(p) => <button type="button" {...p} className="rounded-full"><Avatar name={me.user.name} /></button>}>
      <div className="px-3 pt-1.5 pb-2.5"><p className="font-semibold">{me.user.name}</p><p className="text-sm text-soft">{me.role || (me.portal === 'platform' ? 'Platform owner' : me.portal === 'parent' ? 'Parent' : 'Resident')}</p></div>
      <div className="mx-1 mb-1 grid grid-cols-3 gap-0.5 rounded-lg bg-sunken p-1" role="group" aria-label="Appearance">{[['system', SunMoon, 'Auto'], ['light', Sun, 'Light'], ['dark', Moon, 'Dark']].map(([t, Icon, name]) => <button key={t} type="button" aria-pressed={mode === t} title={name} onClick={(e) => { e.stopPropagation(); pick(t); }} className={cx('flex items-center justify-center gap-1.5 rounded-md py-1.5 text-sm', mode === t ? 'bg-surface font-medium shadow-sm' : 'text-soft')}><Icon className="size-4" aria-hidden />{name}</button>)}</div>
      <MenuItem as={Link} to={to} icon={UserRound}>Account and security</MenuItem>
      {isNative() && <MenuItem icon={Smartphone} onClick={openSetup}>App permissions</MenuItem>}
      <MenuItem icon={LogOut} onClick={signOut}>Sign out</MenuItem>
    </Menu>
  );
}

function FacilityPicker() {
  const { me, facilityId, setFacility } = useSession();
  if (me.facilities.length < 2) return me.facilities[0] ? <span className="hidden truncate text-sm text-soft sm:block">{me.facilities[0].name}</span> : null;
  const current = me.facilities.find((x) => String(x.id) === facilityId);
  return (
    <Menu label="Choose facility" align="left" className="min-w-0" button={(p) => <button type="button" {...p} className="flex h-10 max-w-full items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 text-[15px] font-medium hover:bg-sunken sm:max-w-72"><Building2 className="size-4 shrink-0 text-soft" aria-hidden /><span className="truncate">{current?.name ?? 'All facilities'}</span><ChevronDown className="size-4 shrink-0 text-faint" aria-hidden /></button>}>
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
    <nav aria-label="Quick links" className="no-print fixed inset-x-0 bottom-0 z-20 grid border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden" style={{ gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))` }}>
      {tabs.map((i) => { const on = section?.label === i.label; const Icon = i.icon; return <Link key={i.label} to={i.tabs[0].to} onClick={() => haptic()} aria-current={on ? 'page' : undefined} className={cx(cell, on ? 'text-brand-text' : 'text-soft')}><span className={pill(on)}><Icon className="size-5" aria-hidden /></span>{i.label}</Link>; })}
      <button type="button" onClick={() => { haptic(); onMenu(); }} className={cx(cell, 'text-soft')}><span className={pill(false)}><MenuIcon className="size-5" aria-hidden /></span>Menu</button>
    </nav>
  );
}

export function Shell({ children }) {
  const session = useSession(); const { me } = session; const { pathname } = useLocation(); const [open, setOpen] = useState(false);
  const nav = navFor(session); const section = sectionOf(nav, pathname);
  useEffect(() => setOpen(false), [pathname]); useBackClose(open, () => setOpen(false));
  const menu = <SideNav groups={nav.map((g) => ({ ...g, items: g.items.map((x) => ({ to: x.tabs[0].to, label: x.label, icon: x.icon, on: section?.label === x.label })) }))} />;
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand">Skip to content</a>
      <aside className="no-print sticky top-0 hidden h-dvh flex-col border-r border-side-line bg-side text-side-ink lg:flex"><Link to="/" className="flex h-16 items-center px-5"><Brand vendor={me.vendor} /></Link>{menu}</aside>
      {open && <div className="fixed inset-0 z-40 lg:hidden"><div className="absolute inset-0 bg-black/45" onClick={() => setOpen(false)} /><aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] bg-side text-side-ink shadow-pop"><div className="flex items-center justify-between py-3 pr-3 pl-5"><Brand vendor={me.vendor} /><IconButton className="text-side-soft hover:bg-side-on hover:text-side-ink" label="Close menu" icon={X} onClick={() => setOpen(false)} /></div>{menu}</aside></div>}
      <div className="flex min-w-0 flex-col">
        <SosBanner /><SupportBanner /><SubscriptionBanner />
        <header className="no-print sticky top-[env(safe-area-inset-top)] z-20 flex h-16 items-center gap-2 border-b border-line bg-surface px-4 sm:gap-3 lg:px-8">
          <IconButton className="shrink-0 lg:hidden" label="Open menu" icon={MenuIcon} onClick={() => setOpen(true)} /><FacilityPicker /><span className="flex-1" /><QuickFind nav={nav} /><NotificationBell /><AccountMenu />
        </header>
        <main id="main" className="mx-auto w-full max-w-[90rem] flex-1 px-4 py-6 pb-[calc(6rem_+_env(safe-area-inset-bottom))] lg:px-8 lg:pb-6">{section && <LinkTabs bar items={section.tabs.map((t) => ({ to: t.to, label: t.label, end: !t.resource }))} label={section.label} />}<div key={pathname.replace(/\/\d+$/, '')} className="page-in">{children}</div></main>
        <TabBar nav={nav} section={section} onMenu={() => setOpen(true)} />
      </div>
    </div>
  );
}
