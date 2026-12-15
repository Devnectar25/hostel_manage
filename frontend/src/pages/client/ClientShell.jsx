// Frame for residents and parents: built for phones first.
import { createContext, useContext, useMemo, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { BedDouble, CircleUserRound, ClipboardCheck, ClipboardList, Dumbbell, House, IndianRupee, LayoutGrid, Lightbulb, Luggage, Megaphone, MessageCircleHeart, Package, ReceiptText, Scale, Siren, UsersRound, Utensils, WashingMachine } from 'lucide-react';
import { AccountMenu, Brand, NotificationBell } from '../../components/Shell.jsx';
import { SideNav } from '../../components/SideNav.jsx';
import { Button, Dialog, RoomTag, cx } from '../../components/ui.jsx';
import { api, refresh, useAct } from '../../lib/api.js';
import { haptic } from '../../lib/native.js';
import { useAppBar } from '../../lib/appbar.js';
import { useSession } from '../../lib/session.jsx';

const Client = createContext(null);
/** The resident being viewed. Parents can switch between children. */
export const useClient = () => useContext(Client);

/** path, name, icon, resource the person must be able to open */
const GROUPS = [{ items: [
  ['/', 'Home', House], ['/pay', 'Pay', IndianRupee, 'invoices'], ['/complaints', 'Complaints', ClipboardList, 'complaints'], ['/leave', 'Leave', Luggage, 'leaves'], ['/notices', 'Notices', Megaphone, 'notices'],
  ['/food', 'Food', Utensils],
] }, { title: 'Services', items: [
  ['/visitors', 'Visitors', UsersRound, 'visitors'], ['/parcels', 'Parcels', Package, 'parcels'], ['/laundry', 'Laundry', WashingMachine, 'laundry_orders'], ['/amenities', 'Amenities', Dumbbell, 'amenity_bookings'], ['/guesthouse', 'Guest house', BedDouble, 'guest_bookings'],
] }, { title: 'My record', items: [
  ['/profile', 'Profile', CircleUserRound], ['/attendance', 'Attendance', ClipboardCheck, 'attendance'], ['/fines', 'Fines', ReceiptText, 'fines'], ['/discipline', 'Discipline', Scale, 'discipline'],
] }, { title: 'Help and ideas', items: [
  ['/suggestions', 'Suggestions', Lightbulb, 'suggestions'], ['/feedback', 'Feedback', MessageCircleHeart, 'resident'], ['/emergency', 'Emergency', Siren, 'emergencies'],
] }];
/** Menu groups this person may open. */
export const useMenu = () => { const { has, me } = useSession(); return GROUPS.map((g) => ({ ...g, items: g.items.filter(([, , , need]) => !need || (need === 'resident' ? me.portal === 'resident' : has(need))) })); };
export const pageIcon = (path) => GROUPS.flatMap((g) => g.items).find(([to]) => to === path)?.[2];
/** Menu and page icons: one brand-coloured tile, matching the app icon. */
export function AppIcon({ path, large }) {
  const Icon = pageIcon(path); if (!Icon) return null;
  return <span aria-hidden className={cx('grid shrink-0 place-items-center bg-linear-to-b from-[color-mix(in_oklab,var(--brand)_78%,white)] to-brand text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_1px_2px_rgb(0_0_0/0.15)]', large ? 'size-12 rounded-[14px]' : 'size-9 rounded-[10px]')}><Icon className={large ? 'size-6' : 'size-5'} strokeWidth={2.1} /></span>;
}

function Consent() {
  const { signOut } = useSession(); const agree = useAct(() => api.post('/me/consent', {}), { quiet: true, onDone: refresh });
  return <Dialog title="Before you continue" onClose={signOut} footer={<><Button onClick={signOut}>Not now</Button><Button kind="primary" busy={agree.isPending} onClick={() => agree.mutate()}>I agree</Button></>}><div className="space-y-3 text-soft"><p>Your hostel stores your contact details, ID documents, payments, attendance and entry records so it can run your stay and keep residents safe.</p><p>Only staff who need this information can see it. ID documents are stored encrypted, and every time staff open one it is recorded.</p><p>Personal details are removed after you leave, once the period set by your hostel is over. Payment records are kept as the law requires.</p></div></Dialog>;
}

export function ClientShell({ children }) {
  const { me } = useSession(); const { pathname } = useLocation(); const bar = useAppBar(); const menu = useMenu(); const items = menu.flatMap((g) => g.items); const [id, setId] = useState(() => Number(localStorage.getItem('resident')) || me.residents[0]?.id);
  const resident = me.residents.find((r) => r.id === id) ?? me.residents[0]; const value = useMemo(() => ({ resident, id: resident?.id, pick: (x) => { localStorage.setItem('resident', x); setId(x); } }), [resident]);
  const bottom = ['/', '/pay', '/complaints', '/notices'].map((p) => items.find((i) => i[0] === p)).filter(Boolean); const inMore = !bottom.some(([p]) => p === pathname);
  return (
    <Client.Provider value={value}>
      <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="rail sticky top-0 hidden h-dvh flex-col border-r border-side-line bg-side text-side-ink lg:flex"><Link to="/" className="mx-3 mb-2 flex h-16 shrink-0 items-center border-b border-side-line px-2"><Brand vendor={me.vendor} /></Link><SideNav groups={menu.map((g) => ({ ...g, items: g.items.map(([to, label, icon]) => ({ to, label, icon, on: to === pathname })) }))} /></aside>
        <div className="min-w-0 pb-[calc(6rem_+_var(--sab))] lg:pb-8">
          <header className="sticky top-(--sat) z-20 flex h-16 items-center gap-2 border-b border-line bg-surface px-4 lg:px-8">{bar.show ? <span className="appbar-title min-w-0 truncate text-[17px] font-semibold lg:hidden">{bar.title}</span> : <Link to="/" className="min-w-0 lg:hidden"><Brand small vendor={me.vendor} /></Link>}
            {me.residents.length > 1 && <select aria-label="Child" className="input ml-auto w-auto max-w-40 lg:ml-0" value={resident.id} onChange={(e) => value.pick(Number(e.target.value))}>{me.residents.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>}
            {me.residents.length < 2 && <p className="hidden items-center gap-2.5 text-[15px] text-soft lg:flex"><RoomTag>{resident?.room}</RoomTag>{me.facilities.find((x) => x.id === resident?.facility_id)?.name}</p>}
            <span className="flex-1" /><NotificationBell /><AccountMenu />
          </header>
          <main key={resident?.id} className="mx-auto w-full max-w-6xl px-4 py-5 lg:px-8 lg:py-7"><div key={pathname.replace(/\/\d+$/, '')} className="page-in">{children}</div></main>
        </div>
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-surface pb-(--sab) lg:hidden">{[...bottom, ['/more', 'More', LayoutGrid]].map(([to, label, Icon]) => { const on = to === '/more' ? inMore : to === pathname; return <NavLink key={to} to={to} onClick={() => haptic()} aria-current={on ? 'page' : undefined} className={cx('flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium', on ? 'text-brand-text' : 'text-soft')}><span className={cx('grid h-8 w-14 place-items-center rounded-full transition-colors', on && 'bg-brand-wash')}><Icon className="size-5" aria-hidden /></span>{label}</NavLink>; })}</nav>
      </div>
      {!me.consent && <Consent />}
    </Client.Provider>
  );
}
