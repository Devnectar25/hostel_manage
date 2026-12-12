import { useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Plus } from 'lucide-react';
import { CreateDialog, RecordDrawer } from '../components/Record.jsx';
import { Button, Card, Empty, IconButton, Load, Note, PageHeader, PlainTable, Stat, Stats, cx } from '../components/ui.jsx';
import { facility, useApi } from '../lib/api.js';
import { addDays, humanize, number, shortDate, today } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';

const DOT = { veg: ['bg-good', 'Veg'], non_veg: ['bg-bad', 'Non-veg'], jain: ['bg-warn', 'Jain'] };
export const Dishes = ({ dishes }) => (dishes.length ? <ul className="space-y-0.5">{dishes.map((d) => <li key={d.name} className="flex items-start gap-2"><span className={cx('mt-[0.45rem] size-2 shrink-0 rounded-[2px]', DOT[d.tag]?.[0])} role="img" aria-label={DOT[d.tag]?.[1]} title={DOT[d.tag]?.[1]} />{d.name}</li>)}</ul> : <span className="text-faint">Not planned</span>);
export const FoodKey = () => <ul className="flex flex-wrap gap-4 text-sm text-soft">{Object.values(DOT).map(([c, l]) => <li key={l} className="flex items-center gap-1.5"><span className={cx('size-2 rounded-[2px]', c)} aria-hidden />{l}</li>)}</ul>;

/** A week of meals. `onMeal` makes each cell editable. */
export function WeekMenu({ path = '/menu', onMeal }) {
  const [from, setFrom] = useState(today()); const query = useApi(`${path}${path.includes('?') ? '&' : '?'}from=${from}`);
  return (
    <Load query={query}>{(days) => (
      <>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-1"><IconButton small label="Previous week" icon={ChevronLeft} onClick={() => setFrom(addDays(from, -7))} /><span className="num min-w-44 text-center font-medium">{shortDate(days[0].date)} – {shortDate(days[6].date)}</span><IconButton small label="Next week" icon={ChevronRight} onClick={() => setFrom(addDays(from, 7))} /></div><FoodKey /></div>
        <div className="scroll-x rounded-xl border border-line bg-surface">
          <table className="w-full min-w-[52rem] text-left text-[15px]"><thead><tr className="border-b border-line text-sm text-soft"><th scope="col" className="w-28 px-4 py-2.5 font-medium">Day</th>{days[0].meals.map((m) => <th key={m.meal} scope="col" className="px-4 py-2.5 font-medium">{humanize(m.meal)}{m.time && <span className="block font-normal text-faint">{m.time}</span>}</th>)}</tr></thead>
            <tbody>{days.map((d) => <tr key={d.date} className={cx('border-b border-line align-top last:border-0', d.date === today() && 'bg-brand-wash')}><th scope="row" className="px-4 py-3 text-left font-medium">{shortDate(d.date)}{d.date === today() && <span className="block text-sm font-normal text-brand-text">Today</span>}</th>{d.meals.map((m) => <td key={m.meal} className="px-4 py-3">{m.occasion && <p className="mb-1 font-semibold text-brand-text">{m.occasion}</p>}<Dishes dishes={m.dishes} />{onMeal && <Button small kind="ghost" className="mt-1 -ml-3" icon={m.dishes.length ? Pencil : Plus} onClick={() => onMeal(d.date, m)} aria-label={`${m.dishes.length ? 'Change' : 'Add'} ${m.meal} on ${shortDate(d.date)}`}>{m.dishes.length ? 'Change' : 'Add'}</Button>}</td>)}</tr>)}</tbody></table>
        </div>
      </>
    )}</Load>
  );
}

const PickFacility = () => { const { me, setFacility } = useSession(); return <Card><Empty title="Choose one facility" action={<div className="flex flex-wrap justify-center gap-2">{me.facilities.map((x) => <Button key={x.id} onClick={() => setFacility(x.id)}>{x.name}</Button>)}</div>}>Each kitchen has its own menu.</Empty></Card>; };
const weekday = (d) => String(((new Date(`${d}T12:00:00`).getDay() + 6) % 7) + 1);

export function FoodMenu() {
  const { me, meta, can } = useSession(); const [dialog, setDialog] = useState(null);
  if (!facility.get() && me.facilities.length > 1) return <><PageHeader title="Food menu" /><PickFacility /></>;
  /** Opens the menu entry behind a meal, or starts a new one. */
  const edit = (date, m) => setDialog(m.id ? { view: m.id } : { create: { kind: 'cycle', week: m.week, weekday: weekday(date), meal: m.meal, date } });
  return (
    <>
      <PageHeader title="Food menu" about="The weekly menu repeats. A special day replaces it on one date.">{meta.menus?.can.create && <Button kind="primary" icon={Plus} onClick={() => setDialog({ create: { kind: 'special', date: today() } })}>Special day</Button>}</PageHeader>
      <WeekMenu onMeal={can('food', 'edit') ? edit : null} />
      {dialog?.view && <RecordDrawer resource="menus" id={dialog.view} onClose={() => setDialog(null)} />}
      {dialog?.create && <CreateDialog resource="menus" initial={dialog.create} onClose={() => setDialog(null)} />}
    </>
  );
}

export function Headcount() {
  const { me } = useSession(); const [date, setDate] = useState(addDays(today(), 1)); const pick = !facility.get() && me.facilities.length > 1; const query = useApi(!pick && `/menu/headcount?date=${date}`);
  return (
    <>
      <PageHeader title="Meal headcount" about="Residents minus skipped meals, so the kitchen knows how much to cook."><input type="date" aria-label="Date" className="input w-44" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></PageHeader>
      {pick ? <PickFacility /> : <Load query={query}>{(h) => <>
        <Stats>{h.meals.map((m) => <Stat key={m.meal} label={humanize(m.meal)} value={number(m.expected)} note={m.skipped ? `${m.skipped} skipped` : 'No one skipped'} />)}</Stats>
        <div className="grid gap-5 lg:grid-cols-2"><Card title="Food preference" flush><PlainTable rows={h.prefs.map((p) => ({ id: p.pref, ...p }))} columns={[{ key: 'pref', label: 'Preference', show: (r) => humanize(r.pref) }, { key: 'n', label: 'Residents', right: true }]} /></Card><Note>{number(h.total)} residents are checked in. People on approved leave are counted as skipped if they chose to skip meals.</Note></div>
      </>}</Load>}
    </>
  );
}
