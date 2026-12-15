// Jump to any page or resident from anywhere. Opens with Ctrl+K or the search box in the top bar.
import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CornerDownLeft, Search, UserRound } from 'lucide-react';
import { useApi } from '../lib/api.js';
import { useSession } from '../lib/session.jsx';
import { Dialog, Empty, Spinner, cx } from './ui.jsx';

export function QuickFind({ nav }) {
  const { has } = useSession(); const navigate = useNavigate(); const [open, setOpen] = useState(false); const [q, setQ] = useState(''); const [at, setAt] = useState(0); const box = useRef(null); const list = useRef(null);
  const text = useDeferredValue(q.trim()); const people = useApi(open && text.length > 1 && has('residents') && `/options/residents?q=${encodeURIComponent(text)}`);
  useEffect(() => { const key = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(true); } }; document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key); }, []);
  useEffect(() => { if (open) { setQ(''); setAt(0); requestAnimationFrame(() => box.current?.focus()); } }, [open]);
  const words = text.toLowerCase(); const pages = nav.flatMap((g) => g.items).flatMap((i) => i.tabs.map((t) => ({ to: t.to, label: t.label, note: t.label === i.label ? '' : i.label, icon: i.icon }))).filter((p) => !words || `${p.label} ${p.note}`.toLowerCase().includes(words));
  const found = [...pages.slice(0, words ? 6 : 8), ...(words.length > 1 ? (people.data ?? []).slice(0, 6).map((p) => ({ to: `/residents/${p.value}`, label: p.label, note: 'Resident', icon: UserRound })) : [])]; const current = Math.min(at, found.length - 1);
  const go = (x) => { setOpen(false); navigate(x.to); };
  const move = (n) => { const next = (current + n + found.length) % found.length; setAt(next); list.current?.children[next]?.scrollIntoView({ block: 'nearest' }); };
  const keys = (e) => { if (!found.length) return; if (e.key === 'ArrowDown') { e.preventDefault(); move(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); } else if (e.key === 'Enter') { e.preventDefault(); go(found[current]); } };
  return (
    <>
      <button type="button" aria-label="Find a page or resident" onClick={() => setOpen(true)} className="flex h-10 items-center gap-2.5 rounded-xl px-2.5 text-soft transition-colors hover:text-ink md:w-64 md:border md:border-line md:bg-page md:px-3.5 md:hover:border-brand/40 md:hover:bg-surface xl:w-80"><Search className="size-5 md:size-[1.05rem]" aria-hidden /><span className="hidden flex-1 text-left text-[15px] md:block">Find anything</span><kbd className="hidden rounded-md border border-line bg-surface px-1.5 py-0.5 font-sans text-[11px] leading-none font-medium text-soft shadow-[0_1px_0_var(--line)] md:block">Ctrl K</kbd></button>
      {open && (
        <Dialog title="Find a page or resident" onClose={() => setOpen(false)}>
          <div className="relative"><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" aria-hidden /><input ref={box} role="combobox" aria-expanded="true" aria-controls="quick-find" aria-activedescendant={found.length ? `quick-${current}` : undefined} aria-label="Page, name, mobile or room" placeholder="Page, name, mobile or room" className="input pl-9" value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} onKeyDown={keys} /></div>
          <div className="mt-3 h-80 max-h-[50dvh] overflow-y-auto">
          <ul ref={list} id="quick-find" role="listbox" aria-label="Results" className="space-y-0.5">
            {found.map((x, i) => <li key={x.to} id={`quick-${i}`} role="option" aria-selected={i === current} onMouseMove={() => setAt(i)} onClick={() => go(x)} className={cx('flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5', i === current && 'bg-brand-wash text-brand-text')}><x.icon className="size-4 shrink-0" aria-hidden /><span className="min-w-0 flex-1 truncate font-medium text-ink">{x.label}</span><span className="text-sm text-soft">{x.note}</span>{i === current && <CornerDownLeft className="size-4" aria-hidden />}</li>)}
          </ul>
          {!found.length && (people.isFetching ? <Spinner /> : <Empty icon={Search} title="Nothing found">Check the spelling, or try a room number.</Empty>)}
          </div>
        </Dialog>
      )}
    </>
  );
}
