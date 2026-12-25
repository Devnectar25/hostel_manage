// Builds a validated form from field definitions. The same definitions are checked again by the API.
import { useId, useMemo, useRef, useState } from 'react';
import { f, isRequired, isVisible, validate } from '../../../shared/fields.js';
import { facility as activeFacility } from '../lib/api.js';
import { today } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';
import { Button, Dialog, Note, cx } from './ui.jsx';
import { Input } from './inputs.jsx';
import { LocationPicker } from './LocationPicker.jsx';

const WIDE = new Set(['textarea', 'items', 'files', 'file', 'audience', 'refs', 'tags', 'multi', 'json', 'rating']);
/** Required dates that start as today. */
const TODAY = new Set(['date', 'paid_on', 'exit_date', 'start_date', 'incident_date', 'pickup_date', 'visit_date', 'from_date', 'check_in']);
const NOT_IN_FACILITY = new Set(['facilities', 'roles', 'users', 'charge_heads', 'vendors']);

export const Field = ({ id, def, error, children, required = def.required }) => (
  <div className={cx('min-w-0', WIDE.has(def.type) && 'sm:col-span-2', def.type === 'bool' && 'self-end')}>
    {def.type !== 'bool' && <label htmlFor={id} className="mb-1 block text-sm font-medium">{def.label}{!required && <span className="font-normal text-faint"> (optional)</span>}</label>}
    {children}
    {error ? <p id={`${id}-error`} className="mt-1 text-sm text-bad">{error}</p> : def.help && <p className="mt-1 text-sm text-faint">{def.help}</p>}
  </div>
);

/** Adds a facility picker when the record needs one and the header shows all facilities. */
function withFacility(fields, me, { scope, facilityOptional, editing }) {
  if (scope !== 'facility' || editing || activeFacility.get() || me.facilities.length < 2) return fields;
  if (Object.values(fields).some((x) => x.type === 'ref' && x.required && !x.when && !NOT_IN_FACILITY.has(x.ref))) return fields;
  const all = facilityOptional && me.owner;
  const options = me.facilities.map((x) => ({ value: String(x.id), label: x.name }));
  return { facility_id: f.select('Facility', options, { required: !all, ...(all ? { help: 'Leave empty to apply to every facility' } : {}) }), ...fields };
}
/** `with` fits a picker to other choices in the form, such as beds to the chosen resident: { name in the request: field }.
 * With `first`, the picker waits for that choice and says so, and is cleared when it changes. */
const fitted = (x, values) => { const by = Object.entries(x.with ?? {}).filter(([, k]) => values[k]); return x.with ? { ...x, params: { ...x.params, ...Object.fromEntries(by.map(([name, k]) => [name, values[k]])) }, none: by.length ? x.none : undefined, first: by.length ? undefined : x.first } : x; };
const waitsFor = (x, k) => Boolean(x.first) && Object.values(x.with ?? {}).includes(k);
const startValue = ([k, x]) => (x.default !== undefined ? [[k, x.default]] : x.type === 'date' && x.required && TODAY.has(k) ? [[k, today()]] : []);

/** `aside(values, set)` adds live content below the fields, such as a settlement preview. `stacked` gives one column and a full-width button. */
/** `derive(values, changed)` returns values to change along with the one just edited (for example, capping a number when a choice changes). */
export function Form({ fields: given, initial, onSubmit, onCancel, submit = 'Save', scope, facilityOptional, editing, kind = 'primary', children, aside, stacked, derive }) {
  const { me } = useSession();
  const fields = useMemo(() => withFacility(given, me, { scope, facilityOptional, editing }), [given]);
  const [values, setValues] = useState(() => ({ ...(editing ? {} : Object.fromEntries(Object.entries(fields).flatMap(startValue))), ...initial }));
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);
  const id = useId(); const form = useRef(null);
  const set = (k, v) => {
    const stale = v === values[k] ? [] : Object.keys(fields).filter((n) => waitsFor(fields[n], k)); const blank = Object.fromEntries(stale.map((n) => [n, null]));
    setValues((s) => { const next = { ...s, ...blank, [k]: v }; return derive ? { ...next, ...derive(next, k) } : next; }); setErrors((e) => ([k, ...stale].some((n) => e[n]) ? Object.fromEntries(Object.entries(e).filter(([n]) => n !== k && !stale.includes(n))) : e));
  };
  // Mobile and email are checked as soon as the person leaves the box, not only on Save.
  const check = (k) => { const x = fields[k]; if (!['phone', 'email'].includes(x.type) || values[k] == null || values[k] === '') return; const found = validate({ [k]: x }, { [k]: values[k] }, { partial: true }).errors[k]; if (found) setErrors((s) => ({ ...s, [k]: found })); };
  const show = (e) => { setErrors(e); requestAnimationFrame(() => form.current?.querySelector('[aria-invalid=true]')?.focus()); };
  async function save(e) {
    e.preventDefault(); e.stopPropagation(); setProblem(null);
    const { data, errors: found } = validate(fields, values);
    if (Object.keys(found).length) { show(found); return; }
    for (const [k, x] of Object.entries(fields)) if (!isVisible(x, values)) delete data[k];
    if (data.facility_id) data.facility_id = Number(data.facility_id);
    else if (data.facility_id === null && !facilityOptional) delete data.facility_id;
    setBusy(true);
    try { await onSubmit(data, values); } catch (err) {
      const known = Object.fromEntries(Object.entries(err.fields ?? {}).filter(([k]) => fields[k]));
      show(known);
      if (!Object.keys(known).length) setProblem(Object.values(err.fields ?? {}).join('. ') || err.message);
    }
    setBusy(false);
  }
  return (
    <form ref={form} noValidate onSubmit={save}>
      {problem && <Note tone="bad" className="mb-4"><span role="alert">{problem}</span></Note>}
      {children}
      <div className={cx('grid gap-4', !stacked && 'sm:grid-cols-2')}>
        {Object.entries(fields).filter(([, x]) => isVisible(x, values)).map(([k, x]) => (
          <Field key={k} id={`${id}-${k}`} def={x} error={errors[k]} required={isRequired(x, values)}>
            <Input id={`${id}-${k}`} name={k} def={fitted(x, values)} value={values[k]} error={errors[k]} onChange={(v) => set(k, v)} onBlur={() => check(k)} facility={values.facility_id} />
          </Field>
        ))}
      </div>
      {fields.latitude && fields.longitude && <LocationPicker lat={values.latitude} lng={values.longitude} onPick={(a, b) => { set('latitude', a); set('longitude', b); }} />}
      {aside?.(values, set)}
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        {onCancel && <Button onClick={onCancel}>Cancel</Button>}
        <Button type="submit" kind={kind} busy={busy} className={stacked && 'w-full'}>{submit}</Button>
      </div>
    </form>
  );
}
export const FormDialog = ({ title, sub, onClose, wide, ...p }) => (
  <Dialog title={title} sub={sub} onClose={onClose} wide={wide ?? Object.keys(p.fields).length > 6}><Form onCancel={onClose} {...p} /></Dialog>
);
