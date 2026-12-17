// The step after creating a facility: its blocks, floors and rooms (with beds), in four short steps,
// then (for a facility just created) which staff work there.
// Everything is created together by POST /facilities/:id/layout, so a mistake never leaves half a building.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BedDouble, Building2, Check, CheckCircle2, DoorOpen, Layers, Plus, Trash2, Users } from 'lucide-react';
import { api, useAct, useApi } from '../lib/api.js';
import { label as optionText } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';
import { Button, Dialog, IconButton, Note, cx } from './ui.jsx';
import { StaffPicker, useFacilityStaff } from './FacilityStaff.jsx';

const BEDS = { single: 1, double: 2, triple: 3, dormitory: 4 };
const BUILD = [['blocks', 'Blocks', Building2], ['floors', 'Floors', Layers], ['rooms', 'Rooms', DoorOpen], ['review', 'Review', Check]];
const STAFF = 4;
const floorName = (level) => (level === 0 ? 'Ground floor' : `Floor ${level}`);
/** Same numbering as the server: ground floor 101, 102…, floor 1 201…, with the block's prefix. */
const roomNumber = (prefix, level, i) => `${prefix}${(level + 1) * 100 + i}`;
/** "A Block" → "A", "Tower North" → "TN". */
const autoPrefix = (name) => { const words = name.trim().toUpperCase().split(/\s+/).filter((w) => /^[A-Z0-9]/.test(w)); const short = words.find((w) => /^[A-Z0-9]{1,2}$/.test(w)); return (short ?? words.map((w) => w[0]).join('')).replace(/[^A-Z0-9]/g, '').slice(0, 4); };
const newFloor = (level, like) => ({ level, rooms: like?.rooms ?? 6, type: like?.type ?? 'double', ac: like?.ac ?? false, bath: like?.bath ?? 'common', beds: like?.beds ?? '' });
const newBlock = (name, like) => ({ key: Math.random().toString(36).slice(2), name, prefix: '', ground: true, upper: like?.upper ?? 2, floors: {} });
const levelsOf = (b) => [...(b.ground ? [0] : []), ...Array.from({ length: Math.max(0, Number(b.upper) || 0) }, (_, i) => i + 1)];
const perRoom = (f) => (f.type === 'dormitory' || f.beds !== '' ? Number(f.beds) || BEDS[f.type] : BEDS[f.type]);

/** `withStaff`: a facility just created, so the last step chooses its staff. */
export function BuildingSetup({ facility, onClose, withStaff = false }) {
  const { meta } = useSession(); const typeDef = meta.rooms?.fields.type; const types = typeDef?.options ?? Object.keys(BEDS);
  const [step, setStep] = useState(0); const [blocks, setBlocks] = useState([newBlock('A Block')]); const [done, setDone] = useState(null);
  // `built`: what the layout call added (null if the building was skipped). `finished`: the summary screen, with the staff result if any.
  const [built, setBuilt] = useState(null); const [finished, setFinished] = useState(false); const [staffed, setStaffed] = useState(null);
  const staff = useFacilityStaff(facility, withStaff); const STEPS = withStaff ? [...BUILD, ['staff', 'Staff', Users]] : BUILD;
  const taken = useApi(`/options/rooms?all=1&facility=${facility.id}`); // room numbers already in this facility
  const existing = useApi(`/options/blocks?all=1&facility=${facility.id}`);
  // Adding to a facility that already has blocks: start with the next free block letter, and use room prefixes.
  const touched = useRef(false);
  useEffect(() => {
    const used = new Set((existing.data ?? []).map((o) => String(o.label).trim().toLowerCase())); if (touched.current || !used.size) return;
    const letter = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].find((l) => !used.has(`${l} block`.toLowerCase())); if (letter) setBlocks([newBlock(`${letter} Block`)]);
  }, [existing.data]);
  const multi = blocks.length > 1 || (taken.data?.length ?? 0) > 0;
  const prefixOf = (b) => (b.prefix.trim() ? b.prefix.trim().toUpperCase() : multi ? autoPrefix(b.name) : '');
  const floorOf = (b, level) => b.floors[level] ?? newFloor(level);
  const set = (key, patch) => { touched.current = true; setBlocks((all) => all.map((b) => (b.key === key ? { ...b, ...(typeof patch === 'function' ? patch(b) : patch) } : b))); };
  const setFloor = (key, level, patch) => set(key, (b) => ({ floors: { ...b.floors, [level]: { ...floorOf(b, level), ...patch } } }));

  // The plan as the server takes it, and what it adds up to.
  const plan = useMemo(() => blocks.map((b) => ({ name: b.name.trim(), prefix: prefixOf(b), floors: levelsOf(b).map((level) => { const f = floorOf(b, level); return { name: floorName(level), level, rooms: Number(f.rooms) || 0, type: f.type, ac: f.ac, bath: f.bath, beds: f.type === 'dormitory' || f.beds !== '' ? perRoom(f) : null }; }) })), [blocks]); // eslint-disable-line react-hooks/exhaustive-deps
  const totals = plan.reduce((t, b) => b.floors.reduce((u, f) => ({ floors: u.floors + 1, rooms: u.rooms + f.rooms, beds: u.beds + f.rooms * (f.beds ?? BEDS[f.type]) }), t), { floors: 0, rooms: 0, beds: 0 });
  const clashes = useMemo(() => {
    const used = new Set((taken.data ?? []).map((o) => String(o.label).toUpperCase())); const out = [];
    for (const b of plan) for (const f of b.floors) for (let i = 1; i <= f.rooms; i++) { const n = roomNumber(b.prefix, f.level, i); if (used.has(n)) out.push(n); used.add(n); }
    return out;
  }, [plan, taken.data]);

  // What stops each step from going on, so Next is simply not offered until it is fixed.
  const names = blocks.map((b) => b.name.trim().toLowerCase());
  const problem = [
    !blocks.length ? 'Add a block.' : names.some((n) => !n) ? 'Give every block a name.' : new Set(names).size !== names.length ? 'Two blocks have the same name.' : blocks.some((b) => b.prefix && !/^[A-Za-z0-9-]{1,6}$/.test(b.prefix.trim())) ? 'A room number prefix can have up to 6 letters, numbers or hyphens.' : null,
    blocks.some((b) => !levelsOf(b).length) ? 'Every block needs at least one floor.' : blocks.some((b) => Number(b.upper) > 59) ? 'Up to 59 floors above ground.' : null,
    plan.some((b) => b.floors.some((f) => f.rooms > 99)) ? 'Up to 99 rooms on a floor.' : totals.rooms === 0 ? 'Add rooms to at least one floor.' : totals.rooms > 1000 ? 'Up to 1000 rooms at a time.' : plan.some((b) => b.floors.some((f) => f.rooms && f.beds != null && (f.beds < 1 || f.beds > 60))) ? 'Beds per room must be 1 to 60.' : null,
    clashes.length ? `Room numbers already used: ${clashes.slice(0, 6).join(', ')}${clashes.length > 6 ? '…' : ''}. Change a block's prefix.` : null,
  ][step];

  const save = useAct(() => api.post(`/facilities/${facility.id}/layout`, { blocks: plan }), { onDone: (r) => { setBuilt(r); if (withStaff) setStep(STAFF); else { setDone(r); setFinished(true); } } });
  const finish = (result) => { setStaffed(result); setDone(built); setFinished(true); };
  const saveStaff = () => staff.save.mutate(undefined, { onSuccess: finish });
  const footer = finished ? <>{done && <Button as={Link} to="/occupancy" icon={BedDouble} onClick={onClose}>Open bed map</Button>}<Button kind="primary" onClick={onClose}>Done</Button></>
    : step === STAFF ? <>
      {built ? <Button onClick={() => finish(null)}>Skip for now</Button> : <Button icon={ArrowLeft} onClick={() => setStep(0)}>Back to the building</Button>}
      <Button kind="primary" icon={Check} busy={staff.save.isPending} disabled={staff.query.isLoading} onClick={saveStaff}>{staff.chosen.size ? `Save ${staff.chosen.size} staff and finish` : 'Finish'}</Button>
    </>
    : <>
      {step === 0 ? <Button onClick={withStaff ? () => setStep(STAFF) : onClose}>{withStaff ? 'Skip the building' : 'Skip for now'}</Button> : <Button icon={ArrowLeft} onClick={() => setStep(step - 1)}>Back</Button>}
      {step < 3 ? <Button kind="primary" disabled={Boolean(problem)} onClick={() => setStep(step + 1)}>Next<ArrowRight className="size-4" aria-hidden /></Button>
        : <Button kind="primary" icon={Check} busy={save.isPending} disabled={Boolean(problem) || taken.isLoading} onClick={() => save.mutate()}>Create {totals.rooms} rooms</Button>}
    </>;

  return (
    <Dialog wide title={finished ? (done ? 'Building ready' : 'Facility ready') : step === STAFF ? 'Staff for this facility' : 'Set up the building'} sub={facility.name} onClose={onClose} footer={footer}>
      {finished ? (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <span aria-hidden className="grid size-14 place-items-center rounded-full bg-good-wash text-good"><CheckCircle2 className="size-8" /></span>
          <p className="text-lg font-semibold">{facility.name} is {done ? 'ready for residents' : 'created'}</p>
          {done ? <p className="text-soft">Added {done.blocks} {done.blocks === 1 ? 'block' : 'blocks'}, {done.floors} floors, {done.rooms} rooms and {done.beds} beds. Every bed is free and shows on the bed map.</p>
            : <p className="text-soft">No rooms yet. Add them any time with “Set up blocks and rooms” on the facility.</p>}
          {withStaff && <p className="text-soft">{staffed?.staff ? `${staffed.staff} staff ${staffed.staff === 1 ? 'works' : 'work'} here.` : 'No staff chosen yet. Use “Assign staff” on the facility when you are ready.'}</p>}
        </div>
      ) : (
        <div className="space-y-5">
          <ol className={cx('grid gap-2', withStaff ? 'grid-cols-5' : 'grid-cols-4')} aria-label="Steps">
            {STEPS.map(([k, text, Icon], i) => { const past = i < step && (step !== STAFF || Boolean(built)); return (
              <li key={k} aria-current={i === step ? 'step' : undefined} className={cx('flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium max-sm:justify-center', i === step ? 'bg-brand-wash text-brand-text ring-1 ring-brand/25' : past ? 'text-good' : 'text-faint')}>
                <span aria-hidden className={cx('grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold', i === step ? 'bg-brand text-on-brand' : past ? 'bg-good-wash' : 'bg-sunken')}>{past ? <Check className="size-3.5" /> : <Icon className="size-3.5" />}</span>
                <span className="max-sm:sr-only">{text}</span>
              </li>
            ); })}
          </ol>

          {step === 0 && (
            <section className="space-y-3">
              <p className="text-soft">A block is a building or wing. Most hostels have one. Room numbers get the block's prefix when there is more than one block, so A101 and B101 can both exist.</p>
              {blocks.map((b, i) => (
                <div key={b.key} className="flex flex-wrap items-end gap-3 rounded-2xl border border-line p-3">
                  <label className="min-w-44 flex-1"><span className="mb-1 block text-sm font-medium">Block name</span><input className="input" value={b.name} maxLength={50} autoFocus={i === blocks.length - 1 && i > 0} onChange={(e) => set(b.key, { name: e.target.value })} /></label>
                  <label className="w-36"><span className="mb-1 block text-sm font-medium">Room prefix <span className="font-normal text-faint">(optional)</span></span><input className="input uppercase" value={b.prefix} maxLength={6} placeholder={multi ? autoPrefix(b.name) || 'None' : 'None'} onChange={(e) => set(b.key, { prefix: e.target.value })} /></label>
                  <span className="pb-2.5 text-sm text-soft">Rooms like <b className="font-semibold text-ink">{roomNumber(prefixOf(b), 0, 1)}</b></span>
                  {blocks.length > 1 && <IconButton label={`Remove ${b.name || 'block'}`} icon={Trash2} onClick={() => setBlocks(blocks.filter((x) => x.key !== b.key))} />}
                </div>
              ))}
              {blocks.length < 20 && <Button small icon={Plus} onClick={() => setBlocks([...blocks, newBlock(`${String.fromCharCode(65 + blocks.length)} Block`, blocks.at(-1))])}>Add another block</Button>}
            </section>
          )}

          {step === 1 && (
            <section className="space-y-3">
              <p className="text-soft">How many floors each block has. Floors are numbered from the ground floor up.</p>
              {blocks.map((b) => (
                <div key={b.key} className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-line p-3">
                  <p className="min-w-28 font-semibold">{b.name}</p>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[var(--brand)]" checked={b.ground} onChange={(e) => set(b.key, { ground: e.target.checked })} />Ground floor</label>
                  <label className="flex items-center gap-2 text-sm">Floors above ground<input type="number" inputMode="numeric" min={0} max={59} className="input w-20" value={b.upper} onChange={(e) => set(b.key, { upper: e.target.value === '' ? '' : Math.max(0, Math.min(59, Math.trunc(Number(e.target.value)))) })} /></label>
                  <span className="text-sm text-soft">{levelsOf(b).length} {levelsOf(b).length === 1 ? 'floor' : 'floors'}{levelsOf(b).length ? `: ${levelsOf(b).map(floorName).slice(0, 4).join(', ')}${levelsOf(b).length > 4 ? '…' : ''}` : ''}</span>
                </div>
              ))}
              {multi && <Button small onClick={() => setBlocks(blocks.map((b) => ({ ...b, ground: blocks[0].ground, upper: blocks[0].upper })))}>Same floors for every block</Button>}
            </section>
          )}

          {step === 2 && (
            <section className="space-y-4">
              <p className="text-soft">Rooms on each floor and their type. Beds are added from the room type (a double room gets beds A and B); change the beds only for dormitories or unusual rooms.</p>
              {blocks.map((b) => (
                <div key={b.key} className="overflow-hidden rounded-2xl border border-line">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-sunken/60 px-3 py-2"><p className="font-semibold">{b.name}</p>
                    {levelsOf(b).length > 1 && <Button small onClick={() => { const first = floorOf(b, levelsOf(b)[0]); set(b.key, { floors: Object.fromEntries(levelsOf(b).map((l) => [l, { ...first, level: l }])) }); }}>Copy the first floor to all</Button>}
                  </div>
                  <div className="divide-y divide-line">
                    {levelsOf(b).map((level) => { const f = floorOf(b, level); const n = Number(f.rooms) || 0; return (
                      <div key={level} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5">
                        <p className="w-28 shrink-0 text-sm font-medium">{floorName(level)}</p>
                        <label className="flex items-center gap-1.5 text-sm"><span className="sr-only">Rooms on {floorName(level)}</span><input type="number" inputMode="numeric" min={0} max={99} className="input w-18" value={f.rooms} onChange={(e) => setFloor(b.key, level, { rooms: e.target.value === '' ? '' : Math.max(0, Math.min(99, Math.trunc(Number(e.target.value)))) })} />rooms</label>
                        <select aria-label={`Room type on ${floorName(level)}`} className="input w-auto" value={f.type} onChange={(e) => setFloor(b.key, level, { type: e.target.value, beds: '' })}>{types.map((o) => { const v = o.value ?? o; return <option key={v} value={v}>{optionText(typeDef, v)}</option>; })}</select>
                        <label className="flex items-center gap-1.5 text-sm"><input type="number" inputMode="numeric" min={1} max={60} aria-label={`Beds per room on ${floorName(level)}`} className="input w-16" placeholder={String(BEDS[f.type] ?? 4)} value={f.beds} onChange={(e) => setFloor(b.key, level, { beds: e.target.value === '' ? '' : Math.trunc(Number(e.target.value)) })} />beds each</label>
                        <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" className="size-4 accent-[var(--brand)]" checked={f.ac} onChange={(e) => setFloor(b.key, level, { ac: e.target.checked })} />AC</label>
                        <select aria-label={`Bathroom on ${floorName(level)}`} className="input w-auto" value={f.bath} onChange={(e) => setFloor(b.key, level, { bath: e.target.value })}><option value="common">Common bathroom</option><option value="attached">Attached bathroom</option></select>
                        <span className="ml-auto text-sm text-soft">{n ? `${roomNumber(prefixOf(b), level, 1)}${n > 1 ? `–${roomNumber(prefixOf(b), level, n)}` : ''}` : 'No rooms'}</span>
                      </div>
                    ); })}
                  </div>
                </div>
              ))}
            </section>
          )}

          {step === 3 && (
            <section className="space-y-3">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[['Blocks', plan.length], ['Floors', totals.floors], ['Rooms', totals.rooms], ['Beds', totals.beds]].map(([k, v]) => <div key={k} className="rounded-2xl border border-line px-4 py-3"><p className="text-sm text-soft">{k}</p><p className="text-2xl font-bold">{v}</p></div>)}</div>
              <div className="overflow-hidden rounded-2xl border border-line"><table className="w-full text-left text-sm">
                <thead><tr className="bg-sunken/60 text-soft"><th scope="col" className="px-3 py-2 font-medium">Floor</th><th scope="col" className="px-3 py-2 font-medium">Rooms</th><th scope="col" className="px-3 py-2 font-medium">Type</th><th scope="col" className="px-3 py-2 text-right font-medium">Beds</th></tr></thead>
                <tbody className="divide-y divide-line">{plan.flatMap((b) => b.floors.map((f) => (
                  <tr key={`${b.name}-${f.level}`}><td className="px-3 py-2">{multi ? `${b.name}, ` : ''}{f.name}</td><td className="px-3 py-2">{f.rooms ? `${roomNumber(b.prefix, f.level, 1)}${f.rooms > 1 ? ` to ${roomNumber(b.prefix, f.level, f.rooms)}` : ''}` : '–'}</td><td className="px-3 py-2">{f.rooms ? `${optionText(typeDef, f.type)}${f.ac ? ', AC' : ''}, ${f.bath} bath` : '–'}</td><td className="num px-3 py-2 text-right">{f.rooms * (f.beds ?? BEDS[f.type])}</td></tr>
                )))}</tbody>
              </table></div>
            </section>
          )}

          {step === STAFF && (<>
            {built ? <Note tone="good">Added {built.rooms} rooms and {built.beds} beds. Last step: who works here.</Note> : null}
            <StaffPicker facility={facility} {...staff} />
          </>)}

          {problem && <Note tone="warn">{problem}</Note>}
        </div>
      )}
    </Dialog>
  );
}
