import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { cx } from './ui.jsx';

/** Side menu shared by staff, residents and parents. `groups` is `[{ title, items: [{ to, label, icon, on }] }]`. */
export function SideNav({ groups, tiles }) {
  const ref = useRef(null); const current = groups.flatMap((g) => g.items).find((i) => i.on)?.to;
  // Keeps the open page in view, because the menu has no scroll bar.
  useEffect(() => { const el = ref.current; const on = el?.querySelector('[aria-current=page]'); if (on && (on.offsetTop < el.scrollTop + 24 || on.offsetTop + on.offsetHeight > el.scrollTop + el.clientHeight - 56)) el.scrollTop = on.offsetTop - el.clientHeight / 2; }, [current]);
  return (
    <nav ref={ref} aria-label="Main" className="fade-y relative min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 pt-2 pb-10">
      {groups.map((g, i) => (
        <div key={g.title ?? i}>
          {g.title && <h2 className="mb-1.5 px-3 text-[11px] font-semibold tracking-[0.08em] text-faint uppercase">{g.title}</h2>}
          <ul className="space-y-0.5">{g.items.map(({ to, label, icon: Icon, on }) => <li key={to}>{tiles
            ? <NavLink to={to} end aria-current={on ? 'page' : undefined} className={cx('flex items-center gap-3 rounded-xl px-2 py-1.5 text-[15px] transition-colors active:scale-[0.98]', on ? 'bg-brand font-semibold text-on-brand shadow-sm' : 'text-side-ink hover:bg-side-on/60')}><span aria-hidden className={cx('grid size-8 shrink-0 place-items-center rounded-[10px]', on ? 'bg-white/20' : 'bg-brand-wash text-brand-text')}><Icon className="size-[1.05rem]" /></span>{label}</NavLink>
            : <NavLink to={to} end aria-current={on ? 'page' : undefined} className={cx('flex items-center gap-3 rounded-lg px-3 py-[0.44rem] text-[15px]', on ? 'bg-side-on font-semibold text-brand-text' : 'text-side-soft hover:bg-side-on/60 hover:text-side-ink')}><Icon className="size-[1.15rem] shrink-0" aria-hidden />{label}</NavLink>}</li>)}</ul>
        </div>
      ))}
    </nav>
  );
}
