import { useState } from 'react';
import { ChevronLeft, ChevronRight, Coffee, Cookie, Pencil, Plus, Soup, Utensils } from 'lucide-react';
import { CreateDialog, RecordDrawer } from '../components/Record.jsx';
import { Button, Card, DayStrip, Empty, IconButton, IconTile, Load, Note, PageHeader, PlainTable, Stat, Stats, cx } from '../components/ui.jsx';
import { facility, useApi } from '../lib/api.js';
import { addDays, humanize, number, shortDate, today } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';

const DOT = { veg: ['bg-good', 'Veg'], non_veg: ['bg-bad', 'Non-veg'], jain: ['bg-warn', 'Jain'] };
export const Dishes = ({ dishes }) => (dishes.length ? <ul className="space-y-0.5">{dishes.map((d) => <li key={d.name} className="flex items-start gap-2"><span className={cx('mt-[0.45rem] size-2 shrink-0 rounded-[2px]', DOT[d.tag]?.[0])} role="img" aria-label={DOT[d.tag]?.[1]} title={DOT[d.tag]?.[1]} />{d.name}</li>)}</ul> : <span className="text-faint">Not planned</span>);
export const FoodKey = () => <ul className="flex flex-wrap gap-4 text-sm text-soft">{Object.values(DOT).map(([c, l]) => <li key={l} className="flex items-center gap-1.5"><span className={cx('size-2 rounded-[2px]', c)} aria-hidden />{l}</li>)}</ul>;

const MEAL_ICON = { breakfast: Coffee, lunch: Soup, snacks: Cookie, dinner: Utensils };
const editButton = (onMeal, date, m) => onMeal && <Button small kind="ghost" className="mt-1 -ml-3" icon={m.dishes.length ? Pencil : Plus} onClick={() => onMeal(date, m)} aria-label={`${m.dishes.length ? 'Change' : 'Add'} ${m.meal} on ${shortDate(date)}`}>{m.dishes.length ? 'Change' : 'Add'}</Button>;

/** Phones: pick a day, then see its meals as cards. */
const Pills = ({ dishes }) => (dishes.length ? <ul className="flex flex-wrap gap-1.5">{dishes.map((d) => <li key={d.name} className="inline-flex items-center gap-1.5 rounded-full bg-sunken px-2.5 py-1 text-sm"><span className={cx('size-2 shrink-0 rounded-[2px]', DOT[d.tag]?.[0])} role="img" aria-label={DOT[d.tag]?.[1]} title={DOT[d.tag]?.[1]} />{d.name}</li>)}</ul> : <p className="text-sm text-faint">Not planned yet</p>);
function DayMenu({ days, onMeal, from, setFrom }) {
  const [pick, setPick] = useState(null); const day = days.find((d) => d.date === pick) ?? days.find((d) => d.date === today()) ?? days[0];
  const long = new Date(`${day.date}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <>
      <div className="mb-4 rounded-2xl border border-line bg-surface p-3 shadow-low">
        <div className="mb-2.5 flex items-center justify-between gap-2"><IconButton small label="Previous week" icon={ChevronLeft} onClick={() => setFrom(addDays(from, -7))} /><span className="num text-sm font-semibold">{shortDate(days[0].date)} – {shortDate(days[6].date)}</span><IconButton small label="Next week" icon={ChevronRight} onClick={() => setFrom(addDays(from, 7))} /></div>
        <DayStrip className="" days={days.map((d) => d.date)} value={day.date} onChange={setPick} />
      </div>
      <h2 className="mb-2.5 flex items-center gap-2 px-1 text-base">{long}{day.date === today() && <span className="rounded-full bg-brand-wash px-2 py-0.5 text-xs font-semibold text-brand-text">Today</span>}</h2>
      <ul className="grid gap-3">{day.meals.map((m) => (
        <li key={m.meal} className="rounded-2xl border border-line bg-surface p-4 shadow-low">
          <div className="flex items-center gap-3">
            <IconTile icon={MEAL_ICON[m.meal] ?? Utensils} />
            <div className="min-w-0 flex-1"><h3 className="text-base leading-tight">{humanize(m.meal)}</h3>{m.time && <p className="num text-sm text-soft">{m.time}</p>}</div>
            {onMeal && <button type="button" onClick={() => onMeal(day.date, m)} aria-label={`${m.dishes.length ? 'Change' : 'Add'} ${m.meal} on ${shortDate(day.date)}`} className="grid size-9 shrink-0 place-items-center rounded-full border border-line text-soft active:bg-sunken">{m.dishes.length ? <Pencil className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}</button>}
          </div>
          {m.occasion && <p className="mt-3 inline-flex rounded-full bg-brand-wash px-2.5 py-0.5 text-sm font-semibold text-brand-text">{m.occasion}</p>}
          <div className="mt-3"><Pills dishes={m.dishes} /></div>
        </li>))}</ul>
      <div className="mt-4 flex justify-center"><FoodKey /></div>
    </>
  );
}

/** A week of meals. `onMeal` makes each cell editable. */
export function WeekMenu({ path = '/menu', onMeal }) {
  const [from, setFrom] = useState(today()); const query = useApi(`${path}${path.includes('?') ? '&' : '?'}from=${from}`);
  return (
    <Load query={query}>{(days) => (
      <>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 max-sm:hidden"><div className="flex items-center gap-1"><IconButton small label="Previous week" icon={ChevronLeft} onClick={() => setFrom(addDays(from, -7))} /><span className="num min-w-44 text-center font-medium">{shortDate(days[0].date)} – {shortDate(days[6].date)}</span><IconButton small label="Next week" icon={ChevronRight} onClick={() => setFrom(addDays(from, 7))} /></div><FoodKey /></div>
        <div className="sm:hidden"><DayMenu key={days[0].date} days={days} onMeal={onMeal} from={from} setFrom={setFrom} /></div>
        <div className="scroll-x rounded-xl border border-line bg-surface max-sm:hidden">
          <table className="w-full min-w-[52rem] text-left text-[15px]"><thead><tr className="border-b border-line text-sm text-soft"><th scope="col" className="w-28 px-4 py-2.5 font-medium">Day</th>{days[0].meals.map((m) => <th key={m.meal} scope="col" className="px-4 py-2.5 font-medium">{humanize(m.meal)}{m.time && <span className="block font-normal text-faint">{m.time}</span>}</th>)}</tr></thead>
            <tbody>{days.map((d) => <tr key={d.date} className={cx('border-b border-line align-top last:border-0', d.date === today() && 'bg-brand-wash')}><th scope="row" className="px-4 py-3 text-left font-medium">{shortDate(d.date)}{d.date === today() && <span className="block text-sm font-normal text-brand-text">Today</span>}</th>{d.meals.map((m) => <td key={m.meal} className="px-4 py-3">{m.occasion && <p className="mb-1 font-semibold text-brand-text">{m.occasion}</p>}<Dishes dishes={m.dishes} />{editButton(onMeal, d.date, m)}</td>)}</tr>)}</tbody></table>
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
