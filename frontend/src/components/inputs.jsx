// One input per field type. Form.jsx picks the right one from the field definition.
import { useEffect, useId, useRef, useState } from 'react';
import { Camera, ChevronDown, FileText, Plus, Star, Trash2, Upload, X } from 'lucide-react';
import { f, optionLabel, optionValue, phoneInput } from '../../../shared/fields.js';
import { fileUrl, isLocal, qs, upload, useApi } from '../lib/api.js';
import { fromLocalInput, humanize, toLocalInput } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';
import { keepPhoto, residentDirectory } from '../lib/offline.js';
import { toast } from '../lib/toast.js';
import { Button, Dialog, IconButton, Note, cx } from './ui.jsx';

const Chip = ({ children, onRemove, label }) => (
  <span className="inline-flex max-w-full items-center gap-1 rounded-md bg-brand-wash py-0.5 pr-1 pl-2 text-sm text-brand-text">
    <span className="truncate">{children}</span>
    <button type="button" aria-label={`Remove ${label ?? children}`} onClick={onRemove} className="rounded p-0.5 hover:bg-surface"><X className="size-3.5" /></button>
  </span>
);

/** Shows rupees, stores paise. */
function MoneyInput({ value, onChange, ...p }) {
  const shown = (v) => (v == null || v === '' ? '' : String(Number((v / 100).toFixed(4))));
  const [text, setText] = useState(shown(value));
  const last = useRef(value);
  useEffect(() => { if (value !== last.current) { last.current = value; setText(shown(value)); } }, [value]);
  const type = (t) => {
    const clean = t.replace(/[^\d.]/g, '');
    const v = clean === '' || clean === '.' ? null : Number((Number(clean) * 100).toFixed(2));
    setText(clean); last.current = v; onChange(v);
  };
  return (
    <div className="relative">
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-soft">₹</span>
      <input {...p} inputMode="decimal" autoComplete="off" className="input num pl-7" value={text} onChange={(e) => type(e.target.value)} />
    </div>
  );
}

/** Searchable picker for linked records. */
export function RefInput({ def, value, onChange, multiple, facility, inputProps = {} }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [at, setAt] = useState(0);
  const box = useRef(null);
  const list = useRef(null);
  const names = useRef({});
  const listId = useId();
  useEffect(() => { const t = setTimeout(() => setTerm(q), 200); return () => clearTimeout(t); }, [q]);
  const picked = multiple ? value ?? [] : value ? [value] : [];
  const chosen = useApi(picked.length > 0 && `/options/${def.ref}?ids=${picked.join(',')}`);
  const found = useApi(open && !def.first && `/options/${def.ref}${qs({ ...def.params, q: term, facility })}`, def.with && { placeholderData: undefined }); // never the list of an earlier choice
  for (const o of [...(chosen.data ?? []), ...(found.data ?? [])]) names.current[o.value] = o.label;
  const name = (id) => names.current[id] ?? '…';
  const offline = found.error?.status === 0 && def.ref === 'residents' ? residentDirectory().filter((o) => o.label.toLowerCase().includes(q.toLowerCase())).slice(0, 50) : null;
  const rows = (def.first ? [] : offline ?? found.data ?? []).filter((o) => !multiple || !picked.includes(o.value)).sort((x, y) => Boolean(x.why) - Boolean(y.why)); // ones that can be picked first
  useEffect(() => { if (open) list.current?.scrollIntoView({ block: 'nearest' }); }, [open, rows.length]);
  const pick = (o) => {
    if (o.why) return; // not available now (the reason is shown in the list)
    def.onPick?.(o);
    names.current[o.value] = o.label;
    onChange(multiple ? [...picked, o.value] : o.value);
    setQ(''); setAt(0);
    if (!multiple) setOpen(false);
  };
  const keys = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setAt(Math.min(at + 1, rows.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(at - 1, 0)); }
    else if (e.key === 'Enter' && open) { e.preventDefault(); if (rows[at]) pick(rows[at]); }
    else if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
    else if (e.key === 'Backspace' && !q && multiple && picked.length) onChange(picked.slice(0, -1));
  };
  return (
    <div ref={box} className="relative" onBlur={(e) => { if (!box.current.contains(e.relatedTarget)) { setOpen(false); setQ(''); } }}>
      {multiple && picked.length > 0 && <div className="mb-1.5 flex flex-wrap gap-1.5">{picked.map((id) => <Chip key={id} label={name(id)} onRemove={() => onChange(picked.filter((x) => x !== id))}>{name(id)}</Chip>)}</div>}
      <div className="relative">
        <input {...inputProps} role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list" autoComplete="off" className="input truncate pr-16"
          placeholder={multiple ? 'Search to add' : 'Search and select'} value={open || multiple || !value ? q : name(value)}
          onClick={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true); setAt(0); }} onKeyDown={keys} />
        <span className="absolute inset-y-0 right-2.5 flex items-center gap-1 text-faint">
          {!multiple && value ? <button type="button" aria-label="Clear selection" className="rounded p-0.5 hover:text-ink" onClick={() => onChange(null)}><X className="size-4" /></button> : null}
          <ChevronDown className="pointer-events-none size-4" aria-hidden />
        </span>
      </div>
      {open && (
        <ul ref={list} id={listId} role="listbox" aria-label={def.label} className="absolute z-40 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-line bg-raised p-1 shadow-pop">
          {rows.map((o, i) => <li key={o.value} role="option" aria-selected={i === at} aria-disabled={o.why ? true : undefined} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)} onMouseEnter={() => setAt(i)} className={cx('rounded-lg px-3 py-2 text-[15px]', o.why ? 'cursor-not-allowed' : 'cursor-pointer', i === at && 'bg-sunken')}>{o.why ? <><span className="block truncate text-faint">{o.label}</span><span className="block text-xs text-warn">{o.why}</span></> : o.label}</li>)}
          {!rows.length && <li className="px-3 py-2 text-soft">{def.first ? def.first : found.isFetching ? 'Searching…' : found.isError ? found.error.message : (!term && def.none) || 'No matches'}</li>}
        </ul>
      )}
    </div>
  );
}

/** Takes a photo with the device camera. */
export function CameraDialog({ title = 'Take a photo', front, onPhoto, onClose }) {
  const video = useRef(null);
  const [error, setError] = useState(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let gone = false; let stream = null;
    const open = navigator.mediaDevices?.getUserMedia({ video: { facingMode: front ? 'user' : 'environment', width: { ideal: 1280 } } }) ?? Promise.reject(new Error('No camera'));
    open.then((s) => { if (gone) { s.getTracks().forEach((t) => t.stop()); return; } stream = s; video.current.srcObject = s; })
      .catch(() => setError('The camera could not be opened. Allow camera access in your browser, or upload a photo instead.'));
    return () => { gone = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [front]);
  const snap = () => {
    const v = video.current; const c = document.createElement('canvas'); const k = Math.min(1, 960 / v.videoWidth);
    c.width = v.videoWidth * k; c.height = v.videoHeight * k; c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    c.toBlob((b) => onPhoto(new File([b], 'photo.jpg', { type: 'image/jpeg' })), 'image/jpeg', 0.85);
  };
  return (
    <Dialog title={title} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" icon={Camera} disabled={!ready} onClick={snap}>Take photo</Button></>}>
      {error ? <Note tone="warn">{error}</Note> : <video ref={video} autoPlay playsInline muted onLoadedData={() => setReady(true)} className="aspect-[4/3] w-full rounded-xl bg-black object-cover" />}
    </Dialog>
  );
}

export function FileThumb({ id, small }) {
  const local = isLocal(id); const { data: info } = useApi(!local && `/files/${id}/info`, { staleTime: Infinity }); const data = local ? { name: 'Photo', mime: 'image/jpeg' } : info;
  const image = data?.mime?.startsWith('image/');
  return (
    <a href={fileUrl(id)} target="_blank" rel="noreferrer" title={data?.name} className={cx('grid shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-sunken', small ? 'size-12' : 'size-20')}>
      {image ? <img src={fileUrl(id)} alt={data.name} className="size-full object-cover" /> : <span className="flex flex-col items-center gap-1 px-1 text-center text-[11px] text-soft"><FileText className="size-5" aria-hidden />{!small && (data?.mime?.startsWith('video/') ? 'Video' : 'Document')}</span>}
    </a>
  );
}

export function FileInput({ def, value, onChange, multiple, id, invalid }) {
  const [busy, setBusy] = useState(false);
  const [camera, setCamera] = useState(false);
  const pick = useRef(null);
  const list = multiple ? value ?? [] : value ? [value] : [];
  const add = async (files) => {
    setCamera(false); setBusy(true);
    try {
      const ids = [];
      for (const file of files) ids.push(await upload(file, { sensitive: def.sensitive }).then((r) => r.id, (e) => { if (e.status === 0 && def.offline) return keepPhoto(file); throw e; }));
      onChange(multiple ? [...list, ...ids] : ids[0]);
    } catch (e) { toast(e.message, 'bad'); }
    setBusy(false);
  };
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {list.map((x) => (
        <div key={x} className="relative">
          <FileThumb id={x} />
          <button type="button" aria-label="Remove file" onClick={() => onChange(multiple ? list.filter((y) => y !== x) : null)} className="absolute -top-2 -right-2 rounded-full border border-line bg-raised p-1 text-soft hover:text-bad"><X className="size-3.5" /></button>
        </div>
      ))}
      {(multiple || !list.length) && (
        <>
          <input ref={pick} id={id} type="file" multiple={multiple} aria-label={def.label} aria-invalid={invalid} accept="image/jpeg,image/png,image/webp,application/pdf,video/mp4" className="sr-only"
            onChange={(e) => { if (e.target.files.length) add([...e.target.files]); e.target.value = ''; }} />
          {def.capture && <Button small icon={Camera} disabled={busy} onClick={() => setCamera(true)}>Camera</Button>}
          <Button small icon={Upload} busy={busy} onClick={() => pick.current.click()}>{busy ? 'Uploading' : multiple ? 'Add files' : 'Upload'}</Button>
        </>
      )}
      {camera && <CameraDialog onPhoto={(p) => add([p])} onClose={() => setCamera(false)} />}
    </div>
  );
}

function TagsInput({ value, onChange, ...p }) {
  const [text, setText] = useState('');
  const list = value ?? [];
  const add = () => { const t = text.trim().replace(/,$/, ''); if (t && !list.includes(t)) onChange([...list, t]); setText(''); };
  return (
    <div>
      {list.length > 0 && <div className="mb-1.5 flex flex-wrap gap-1.5">{list.map((t) => <Chip key={t} onRemove={() => onChange(list.filter((x) => x !== t))}>{t}</Chip>)}</div>}
      <div className="flex gap-2">
        <input {...p} className="input" placeholder="Type and press Enter" value={text} onChange={(e) => setText(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } }} />
        <IconButton label="Add" icon={Plus} onClick={add} />
      </div>
    </div>
  );
}

export function Rating({ value, onChange, label = 'Rating', small }) {
  const star = (n) => <Star className={cx(small ? 'size-4' : 'size-7', n <= (value ?? 0) ? 'fill-[var(--c4)] text-[var(--c4)]' : 'text-line-strong')} aria-hidden />;
  return (
    <div role={onChange ? 'radiogroup' : 'img'} aria-label={onChange ? label : `${value ?? 0} out of 5`} className="inline-flex">
      {[1, 2, 3, 4, 5].map((n) => (onChange
        ? <button key={n} type="button" role="radio" aria-checked={n === value} aria-label={`${n} out of 5`} className="p-1" onClick={() => onChange(n)}>{star(n)}</button>
        : <span key={n}>{star(n)}</span>))}
    </div>
  );
}

function ItemsInput({ def, value, onChange, error, facility }) {
  const rows = value ?? []; const defs = Object.entries(def.fields);
  const badRow = Number(/row (\d+):/.exec(error ?? '')?.[1]);
  const blank = () => Object.fromEntries(defs.filter(([, x]) => x.default !== undefined).map(([k, x]) => [k, x.default]));
  const set = (i, k, v) => onChange(rows.map((r, n) => (n === i ? { ...r, [k]: v } : r)));
  const applies = (x, r) => !x.when || Object.entries(x.when).every(([k, w]) => [].concat(w).includes(r[k]));
  return (
    <div className="space-y-2">
      {rows.map((r, i) => (
        <div key={i} className={cx('flex items-start gap-1 rounded-xl border bg-sunken/50 p-3 pr-1', badRow === i + 1 ? 'border-bad' : 'border-line')}>
          <div className="grid min-w-0 flex-1 gap-2.5 sm:grid-cols-2">
            {defs.filter(([, x]) => applies(x, r)).map(([k, x]) => (
              <div key={k} className={cx('min-w-0', (x.type === 'tags' || x.type === 'textarea' || defs.length === 1) && 'sm:col-span-2')}>
                <span className="mb-1 block text-sm text-soft">{x.label}</span>
                <Input def={x} name={k} value={r[k]} onChange={(v) => set(i, k, v)} facility={facility} label={`${x.label}, row ${i + 1}`} />
              </div>
            ))}
          </div>
          <IconButton small label={`Remove row ${i + 1}`} icon={Trash2} onClick={() => onChange(rows.filter((_, n) => n !== i))} />
        </div>
      ))}
      <Button small icon={Plus} aria-label={`Add to ${def.label}`} onClick={() => onChange([...rows, blank()])}>Add row</Button>
    </div>
  );
}

const AUDIENCE = { vendor: ['All facilities'], facility: ['Whole facility'], block: ['Blocks', 'blocks'], floor: ['Floors', 'floors'], room: ['Rooms', 'rooms'], role: ['Staff roles', 'roles'], residents: ['Selected residents', 'residents'] };
function AudienceInput({ def, value, onChange, facility, invalid, id }) {
  const { me, has } = useSession();
  const v = value ?? {};
  const types = (def.types ?? Object.keys(AUDIENCE)).filter((t) => (t === 'vendor' ? me.owner : !AUDIENCE[t][1] || has(AUDIENCE[t][1])));
  const [title, ref] = AUDIENCE[v.type] ?? [];
  return (
    <div className="space-y-2">
      <select id={id} aria-invalid={invalid} className="input" value={v.type ?? ''} onChange={(e) => onChange(e.target.value ? { type: e.target.value, ids: [] } : null)}>
        <option value="">Select who this is for</option>
        {types.map((t) => <option key={t} value={t}>{AUDIENCE[t][0]}</option>)}
      </select>
      {ref && <RefInput key={v.type} multiple def={f.refs(title, ref)} value={v.ids} onChange={(ids) => onChange({ ...v, ids })} facility={facility} inputProps={{ 'aria-label': title }} />}
    </div>
  );
}

/** Permission matrix for custom roles. */
function PermissionsInput({ value, onChange }) {
  const { modules, actions } = useSession();
  const v = value ?? {};
  const set = (m, acts) => { const next = { ...v }; if (acts.length) next[m] = acts; else delete next[m]; onChange(next); };
  const toggle = (m, a) => {
    const have = v[m] ?? [];
    if (have.includes(a)) set(m, a === 'view' ? [] : have.filter((x) => x !== a));
    else set(m, actions.filter((x) => x === 'view' || x === a || have.includes(x)));
  };
  return (
    <div className="max-h-[26rem] overflow-auto rounded-xl border border-line">
      <table className="w-full text-[15px]">
        <thead className="sticky top-0 z-10 bg-sunken text-sm text-soft"><tr><th className="px-3 py-2 text-left font-medium">Module</th>{actions.map((a) => <th key={a} className="px-2 py-2 font-medium">{humanize(a)}</th>)}</tr></thead>
        <tbody>
          {Object.entries(modules).map(([m, name]) => (
            <tr key={m} className="border-t border-line">
              <th scope="row" className="px-3 py-1.5 text-left font-normal"><button type="button" title="Select or clear the whole row" className="text-left hover:text-brand-text" onClick={() => set(m, (v[m]?.length ?? 0) === actions.length ? [] : actions)}>{name}</button></th>
              {actions.map((a) => <td key={a} className="p-0"><label className="grid h-9 cursor-pointer place-items-center"><input type="checkbox" aria-label={`${name}: ${a}`} className="size-4 accent-(--brand)" checked={Boolean(v[m]?.includes(a))} onChange={() => toggle(m, a)} /></label></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CheckList({ options, value, onChange, label }) {
  const v = value ?? [];
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const x = optionValue(o); const on = v.includes(x);
        return <label key={x} className={cx('inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[15px]', on ? 'border-brand-text bg-brand-wash' : 'border-line-strong bg-surface')}><input type="checkbox" className="size-4 accent-(--brand)" checked={on} onChange={() => onChange(on ? v.filter((y) => y !== x) : [...v, x])} />{optionLabel(o)}</label>;
      })}
    </div>
  );
}

const RELATIONS = ['Parent', 'Sibling', 'Relative', 'Friend', 'Other'];
/** Residents see only the relations their hostel allows. */
function RelationInput({ value, onChange, ...p }) {
  const { client } = useSession();
  const { data } = useApi(client && '/my/visit-rules');
  const list = data?.relations ?? (client ? [] : RELATIONS);
  return <select {...p} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}><option value="">Select</option>{list.map((x) => <option key={x}>{x}</option>)}</select>;
}

export function Input({ def, name, value, onChange, onBlur, error, id, label, facility }) {
  const p = { id, name, onBlur, 'aria-label': id ? undefined : label ?? def.label, 'aria-invalid': error ? true : undefined, 'aria-describedby': error && id ? `${id}-error` : undefined };
  const text = (type, extra) => <input {...p} type={type} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...extra} />;
  if (def.optionsFrom === 'relations') return <RelationInput {...p} value={value} onChange={onChange} />;
  if (def.checklist) return <CheckList options={def.checklist} value={value} onChange={onChange} label={def.label} />;
  if (name === 'permissions') return <PermissionsInput value={value} onChange={onChange} />;
  switch (def.type) {
    case 'textarea': return <textarea {...p} rows={3} className="input h-auto py-2" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
    case 'number': return text('number', { step: def.integer ? 1 : 'any', min: def.min, max: def.max, inputMode: def.integer ? 'numeric' : 'decimal', className: 'input num', onWheel: (e) => e.currentTarget.blur(), onChange: (e) => onChange(e.target.value === '' ? null : Number(e.target.value)) });
    case 'money': return <MoneyInput {...p} value={value} onChange={onChange} />;
    case 'date': return text('date');
    case 'datetime': return text('datetime-local', { value: toLocalInput(value), onChange: (e) => onChange(fromLocalInput(e.target.value)) });
    case 'time': return text('time');
    case 'phone': return text('tel', { inputMode: 'numeric', autoComplete: 'off', placeholder: '10-digit mobile', onChange: (e) => onChange(phoneInput(e.target.value, value)) });
    case 'email': return text('email', { maxLength: 254, autoComplete: 'off', onChange: (e) => onChange(e.target.value.replace(/\s/g, '')) });
    case 'password': return text('password', { autoComplete: def.autoComplete ?? 'new-password' });
    case 'color': return <div className="flex gap-2"><input type="color" aria-label={`${def.label} picker`} className="h-[2.625rem] w-14 shrink-0 rounded-lg border border-line-strong bg-surface p-1" value={/^#[0-9a-f]{6}$/i.test(value ?? '') ? value : '#1557c7'} onChange={(e) => onChange(e.target.value)} />{text('text', { placeholder: '#1557c7' })}</div>;
    case 'bool': return <label className="flex min-h-[2.625rem] cursor-pointer items-center gap-2.5"><input {...p} aria-label={undefined} type="checkbox" className="size-[1.15rem] shrink-0 accent-(--brand)" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} /><span>{def.label}</span></label>;
    case 'select': return <select {...p} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>{(!def.required || value == null) && <option value="">{def.required ? 'Select' : 'None'}</option>}{def.options.map((o) => <option key={optionValue(o)} value={optionValue(o)}>{optionLabel(o)}</option>)}</select>;
    case 'multi': return <CheckList options={def.options} value={value} onChange={onChange} label={def.label} />;
    case 'ref': case 'refs': return <RefInput def={def} multiple={def.type === 'refs'} value={value} onChange={onChange} facility={facility} inputProps={p} />;
    case 'file': case 'files': return <FileInput id={id} def={def} multiple={def.type === 'files'} value={value} onChange={onChange} invalid={p['aria-invalid']} />;
    case 'items': return <ItemsInput def={def} value={value} onChange={onChange} error={error} facility={facility} />;
    case 'audience': return <AudienceInput id={id} def={def} value={value} onChange={onChange} facility={facility} invalid={p['aria-invalid']} />;
    case 'tags': return <TagsInput {...p} value={value} onChange={onChange} />;
    case 'rating': return <Rating value={value} onChange={onChange} label={def.label} />;
    default: return text('text', { maxLength: def.max, autoComplete: 'off' });
  }
}
