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
            ? <NavLink to={to} end aria-current={on ? 'page' : undefined} className={cx('nav-item relative flex items-center gap-3 rounded-xl px-2 py-1.5 text-[15px]', on ? 'nav-on font-semibold text-brand-text shadow-[0_6px_16px_-8px_rgb(52_179_234/0.55)] ring-1 ring-brand/25 before:absolute before:inset-y-2 before:-left-3 before:w-1 before:rounded-r-full before:bg-brand' : 'font-medium text-side-ink')}><span aria-hidden className={cx('grid size-8 shrink-0 place-items-center rounded-[10px]', on ? 'nav-icon bg-brand text-white shadow-sm' : 'bg-surface text-brand-text shadow-[0_1px_2px_rgb(15_40_70/0.08)] ring-1 ring-brand/10')}><Icon className="size-[1.05rem]" /></span>{label}</NavLink>
            : <NavLink to={to} end aria-current={on ? 'page' : undefined} className={cx('nav-item relative flex items-center gap-3 rounded-xl px-3 text-[15px]', on ? 'nav-on py-2 font-semibold text-brand-text shadow-[0_6px_16px_-8px_rgb(52_179_234/0.55)] ring-1 ring-brand/25 before:absolute before:inset-y-1.5 before:-left-3 before:w-1 before:rounded-r-full before:bg-brand' : 'py-[0.44rem] font-medium text-side-soft hover:text-brand-text')}>{on ? <span aria-hidden className="nav-icon -ml-1 grid size-7 shrink-0 place-items-center rounded-lg bg-brand text-white shadow-sm"><Icon className="size-4" /></span> : <Icon className="size-[1.15rem] shrink-0 text-brand-text" aria-hidden />}<span className="min-w-0 flex-1 truncate">{label}</span></NavLink>}</li>)}</ul>
        </div>
      ))}
    </nav>
  );
}
