// Search, filters, table, create, import and export for any resource.
import { createPortal } from 'react-dom';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, ChevronRight, Phone, Download, FileSpreadsheet, FileText, ListFilter, Plus, Search, SlidersHorizontal, Upload, X } from 'lucide-react';
import { optionLabel, optionValue } from '../../../shared/fields.js';
import { api, download, facility, qs, useAct, useApi } from '../lib/api.js';
import { label } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';
import { FormDialog } from './Form.jsx';
import { RefInput } from './inputs.jsx';
import { CreateDialog, RecordDrawer } from './Record.jsx';
import { BuildingSetup } from './BuildingSetup.jsx';
import { Avatar, Button, Dialog, Empty, Fields, Load, Menu, MenuItem, Note, PAGE_SIZE, Pager, PlainTable, Status, cx, useFits } from './ui.jsx';
import { STATES, Value } from './Value.jsx';

const RIGHT = new Set(['money', 'number']);
/** Short values that read badly when broken over lines. */
const NOWRAP = new Set(['money', 'number', 'email', 'phone', 'date', 'datetime', 'time', 'bool', 'select', 'status', 'ref', 'refs']);

/** Rows as a table when it fits; otherwise, and always on phones, one block per row with every column labelled. */
function Rows({ rows, columns, resource, sort, order, open }) {
  const [box, fits] = useFits(rows); const wide = useWide(); const [titleKey, titleDef] = columns[0] ?? ['id', { type: 'number', label: 'ID' }]; const statusKey = columns.find(([k]) => k === 'status');
  const title = (r) => <Value def={titleDef} name={titleKey} row={r} compact />;
  return (
    <div ref={box}>
      {fits && wide ? (
        <table className="w-full text-left text-[15px]">
          <thead><tr className="border-b border-line bg-sunken/50 text-sm text-soft">{columns.map(([k, x]) => <th key={k} scope="col" aria-sort={sort === k ? 'ascending' : sort === `-${k}` ? 'descending' : undefined} className={cx('p-0 align-bottom font-medium', RIGHT.has(x.type) && 'text-right')}><button type="button" onClick={() => order(k)} className={cx('inline-flex items-center gap-1 px-3 py-2.5 text-left whitespace-nowrap hover:text-ink', k === titleKey && 'pl-4')}>{x.label}{sort === k && <ArrowUp className="size-3.5 shrink-0" aria-hidden />}{sort === `-${k}` && <ArrowDown className="size-3.5 shrink-0" aria-hidden />}</button></th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id} onClick={() => open(r)} className="cursor-pointer border-b border-line last:border-0 hover:bg-sunken/60">{columns.map(([k, x], i) => <td key={k} className={cx('px-3 py-3 align-middle wrap-break-word first:pl-4 last:pr-4', RIGHT.has(x.type) && 'num text-right', NOWRAP.has(x.type) && 'whitespace-nowrap')}>{i === 0 ? <span className="flex items-center gap-3"><Face resource={resource} row={r} column={k} size="size-8" /><button type="button" className="min-w-0 text-left font-medium whitespace-nowrap hover:text-brand-text" onClick={(e) => { e.stopPropagation(); open(r); }}>{title(r)}</button></span> : <Value def={x} name={k} row={r} compact />}</td>)}</tr>)}</tbody>
        </table>
      ) : (
        <ul className="grid grid-cols-1 gap-3 bg-sunken/50 p-3">{rows.map((r) => <Card key={r.id} row={r} columns={columns} resource={resource} titleKey={titleKey} title={title(r)} statusKey={statusKey} open={open} />)}</ul>
      )}
    </div>
  );
}
/** Money that is owed, shown in red while above zero. */
const OWED = /balance|due|outstanding|pending_amount/;
/** One record as a phone card: who, then the facts as small tiles, then the money. */
function Card({ row, columns, resource, titleKey, title, statusKey, open }) {
  const rest = columns.slice(1).filter(([k]) => k !== 'status' && !(row[k] == null || row[k] === ''));
  const isSub = ([k, x]) => ['phone', 'email'].includes(x.type) || (x.type === 'select' && !STATES.has(k));
  const sub = rest.filter(isSub); const money = rest.filter(([, x]) => x.type === 'money'); const tiles = rest.filter((c) => !isSub(c) && !money.includes(c));
  return (
    <li className="min-w-0"><button type="button" onClick={() => open(row)} className="press block w-full rounded-2xl border border-line bg-surface p-4 text-left shadow-low active:bg-sunken">
      <span className="flex items-center gap-3">
        <Face resource={resource} row={row} column={titleKey} size="size-12" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] leading-snug font-semibold">{title}</span>
          {sub.length > 0 && <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm text-soft">{sub[0][1].type === 'phone' && <Phone className="size-3.5 shrink-0" aria-hidden />}{sub.map(([k, x], i) => <span key={k} className="whitespace-nowrap">{i > 0 && <span aria-hidden className="mr-1.5 text-faint">·</span>}<Value def={x} name={k} row={row} compact /></span>)}</span>}
        </span>
        {statusKey ? <Status value={row.status} text={label(statusKey[1], row.status)} /> : <ChevronRight className="size-4 shrink-0 text-faint" aria-hidden />}
      </span>
      {tiles.length > 0 && <span className="mt-3.5 grid grid-cols-2 gap-2">{tiles.map(([k, x]) => <span key={k} className={cx('min-w-0 rounded-xl bg-sunken/70 px-3 py-2', (x.type === 'textarea' || (tiles.length % 2 && k === tiles.at(-1)[0])) && 'col-span-2')}><span className="block text-xs text-faint">{x.label}</span><span className="mt-0.5 block truncate text-sm font-medium"><Value def={x} name={k} row={row} compact /></span></span>)}</span>}
      {money.length > 0 && <span className={cx('mt-3 grid gap-2 border-t border-dashed border-line-strong pt-3', money.length === 1 ? 'grid-cols-1' : money.length === 2 ? 'grid-cols-2' : 'grid-cols-3')}>{money.map(([k, x], i) => <span key={k} className={cx('min-w-0', money.length === 1 ? 'flex items-center justify-between' : i > 0 && 'text-right')}><span className={cx('block truncate text-faint', money.length === 1 ? 'text-sm' : 'text-xs')}>{x.label}</span><span className={cx('num block font-semibold', money.length === 1 ? 'text-lg' : 'text-base', OWED.test(k) && Number(row[k]) > 0 && 'text-bad')}><Value def={x} name={k} row={row} compact /></span></span>)}</span>}
    </button></li>
  );
}
/** Phones always get blocks: a table of more than two columns is too cramped there. */
const useWide = () => { const q = '(min-width: 768px)'; const [wide, setWide] = useState(() => window.matchMedia(q).matches); useEffect(() => { const m = window.matchMedia(q); const on = () => setWide(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on); }, []); return wide; };
/** Lists of people start each row with a photo or initials. */
const PEOPLE = new Set(['residents', 'users', 'enquiries', 'visitors', 'saved_visitors', 'waitlist']);
/** The picture beside the first column. That column can be a linked record, such as the resident of an approved visitor. */
const Face = ({ resource, row, column, size }) => PEOPLE.has(resource) && <Avatar name={String(row[`${column}__label`] ?? row[column] ?? '')} photo={column === 'name' ? row.photo : undefined} size={size} />;
/** On phone cards these values need their label to make sense. */

export function ImportDialog({ resource, onClose }) {
  const meta = useSession().meta[resource]; const { me } = useSession(); const pick = useRef(null);
  const [errors, setErrors] = useState(null); const needFacility = meta.scope === 'facility' && me.facilities.length > 1 && !facility.get();
  const run = useAct(async (file) => (await api.raw('POST', `/r/${resource}/import`, file)).json(), { onDone: (r) => { if (r.ok) onClose(); else setErrors(r.errors); } });
  return (
    <Dialog title={`Import ${meta.plural.toLowerCase()}`} onClose={onClose} wide={Boolean(errors)}>
      {needFacility ? <Note tone="warn">Choose one facility in the header first, so the records go to the right place.</Note> : (
        <ol className="space-y-5">
          <li><p className="font-semibold">Step 1: fill in the template</p><p className="mb-2 text-soft">Required columns are marked with *. Keep the header row as it is.</p><Button icon={Download} onClick={() => download(`/r/${resource}/template`)}>Download template</Button></li>
          <li><p className="font-semibold">Step 2: upload the file</p><p className="mb-2 text-soft">Every row is checked first. Nothing is saved until all rows are correct.</p>
            <input ref={pick} type="file" accept=".xlsx" aria-label="Excel file" className="sr-only" onChange={(e) => { if (e.target.files[0]) run.mutate(e.target.files[0]); e.target.value = ''; }} />
            <Button kind="primary" icon={Upload} busy={run.isPending} onClick={() => pick.current.click()}>Choose Excel file</Button></li>
        </ol>
      )}
      {errors && <div className="mt-5"><Note tone="bad" title={`${errors.length} ${errors.length === 1 ? 'row needs' : 'rows need'} fixing`}>Correct these in your file and upload it again.</Note><div className="mt-3 rounded-xl border border-line"><PlainTable columns={[{ key: 'row', label: 'Row' }, { key: 'message', label: 'Problem' }]} rows={errors.map((e, i) => ({ id: i, ...e }))} /></div></div>}
    </Dialog>
  );
}

function FilterInput({ def, name, value, onChange, full }) {
  if (def.type === 'ref') { const box = <div className={full ? 'w-full' : 'w-full sm:w-56'}><RefInput def={{ ...def, params: {} }} value={Number(value) || null} onChange={(v) => onChange(v ? String(v) : '')} inputProps={{ 'aria-label': def.label, placeholder: full ? 'All' : def.label }} /></div>; return full ? <div className="grid gap-1.5 text-sm text-soft"><span>{def.label}</span>{box}</div> : box; }
  const options = def.type === 'bool' ? [{ value: '1', label: 'Yes' }, { value: '0', label: 'No' }] : def.options ?? [];
  const select = (
    <select aria-label={`Filter by ${def.label.toLowerCase()}`} className={cx('input pr-8', full ? 'w-full text-ink' : 'w-auto max-w-44', value && 'border-brand-text bg-brand-wash')} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
      <option value="">{full ? 'All' : `${def.label}: all`}</option>
      {value?.includes(',') && <option value={value}>{value.split(',').map((v) => label(def, v)).join(', ')}</option>}
      {options.map((o) => <option key={optionValue(o)} value={optionValue(o)}>{optionLabel(o)}</option>)}
    </select>
  );
  // In the phone sheet each filter has its name above it, so a chosen value still says what it filters.
  return full ? <label className="grid gap-1.5 text-sm text-soft">{def.label}{select}</label> : select;
}

/** Query-string state, so a filtered list can be bookmarked and shared. */
export function useFilters() {
  const [params, setParams] = useSearchParams();
  const values = Object.fromEntries(params);
  const set = (patch) => setParams((p) => { const next = new URLSearchParams(p); for (const [k, v] of Object.entries(patch)) if (v === '' || v == null) next.delete(k); else next.set(k, v); if (!('page' in patch)) next.delete('page'); return next; }, { replace: true });
  return [values, set];
}

export function SearchBox({ value, onChange, placeholder = 'Search', className }) {
  const [text, setText] = useState(value ?? ''); const last = useRef(value ?? '');
  useEffect(() => { if ((value ?? '') !== last.current) { last.current = value ?? ''; setText(value ?? ''); } }, [value]);
  useEffect(() => { if (text === last.current) return undefined; const t = setTimeout(() => { last.current = text; onChange(text); }, 300); return () => clearTimeout(t); }, [text]);
  return <div className={cx('relative w-full sm:w-64', className)}><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" aria-hidden /><input type="search" aria-label={placeholder} placeholder={placeholder} className="input pl-9" value={text} onChange={(e) => setText(e.target.value)} /></div>;
}

const BulkDialog = ({ resource, name, action, onClose }) => { const meta = useSession().meta[resource]; const run = useAct((data) => api.post(`/r/${resource}/bulk/${name}`, data), { onDone: onClose }); return <FormDialog title={action.label} fields={action.fields ?? {}} scope={action.anyFacility ? null : meta.scope} submit={action.label} onClose={onClose} onSubmit={(data) => run.mutateAsync(data)}>{(action.help || typeof action.confirm === 'string') && <p className="mb-4 text-soft">{action.help ?? action.confirm}</p>}</FormDialog>; };

/** `fixed` limits the list to linked records, for example one resident's invoices. */
export function ResourceList({ resource, fixed = {}, initial, embedded, onOpen, createLabel, hide = [] }) {
  const { meta: all, me } = useSession(); const meta = all[resource]; const navigate = useNavigate(); const { id } = useParams();
  const url = useFilters(); const local = useState({}); const [filters, setFilters] = embedded ? [local[0], (p) => local[1]((s) => ({ ...s, page: undefined, ...p }))] : url;
  // `built`: a facility just created, whose blocks and rooms are set up next.
  const [dialog, setDialog] = useState(null); const [built, setBuilt] = useState(null); const [localId, setLocalId] = useState(null); const [more, setMore] = useState(false);
  const { page = 1, sort = '', q = '', from = '', to = '', ...rest } = filters;
  const asked = { q, sort, from, to, ...Object.fromEntries(Object.entries(rest).filter(([k]) => k.startsWith('f_'))), ...fixed };
  const query = useApi(`/r/${resource}${qs({ ...asked, page, size: PAGE_SIZE })}`);
  const defs = useMemo(() => ({ ...meta.fields, ...meta.computed }), [meta]);
  const hidden = new Set([...hide, ...Object.keys(fixed).map((k) => k.slice(2))]);
  const columns = [...Object.entries(defs).filter(([k, x]) => x.list && !hidden.has(k)), ...(meta.scope === 'facility' && me.facilities.length > 1 && !facility.get() ? [['facility_id', { label: 'Facility', type: 'ref' }]] : [])];
  const filterable = Object.entries(meta.fields).filter(([k, x]) => x.filter && !hidden.has(k)); const inline = filterable.filter(([, x]) => x.type !== 'ref').sort(([a], [b]) => (b === 'status') - (a === 'status')).slice(0, 2); const others = filterable.filter((x) => !inline.includes(x));
  const open = (row) => (onOpen ? onOpen(row) : embedded ? setLocalId(row.id) : navigate(`/r/${resource}/${row.id}${window.location.search}`)); const close = () => (embedded ? setLocalId(null) : navigate(`/r/${resource}${window.location.search}`));
  const active = Object.entries(asked).filter(([k, v]) => v && k !== 'sort' && !(k in fixed)); const current = embedded ? localId : id;
  const order = (k) => setFilters({ sort: sort === k ? `-${k}` : sort === `-${k}` ? '' : k });
  const phone = !useWide() && !embedded; const [sheet, setSheet] = useState(false); const filterCount = active.filter(([k]) => k !== 'q').length;
  const exportMenu = (button) => !embedded && (meta.can.export || meta.importable) && (
    <Menu label="Import and export" button={button}>
      {meta.can.export && <><MenuItem icon={FileSpreadsheet} onClick={() => download(`/r/${resource}/export${qs({ ...asked, format: 'xlsx' })}`)}>Excel</MenuItem><MenuItem icon={FileText} onClick={() => download(`/r/${resource}/export${qs({ ...asked, format: 'pdf' })}`)}>PDF</MenuItem><MenuItem icon={FileText} onClick={() => download(`/r/${resource}/export${qs({ ...asked, format: 'csv' })}`)}>CSV</MenuItem></>}
      {meta.importable && <MenuItem icon={Upload} onClick={() => setDialog('import')}>Import from Excel</MenuItem>}
    </Menu>
  );
  const allFilters = (full) => <>{[...inline, ...others].map(([k, x]) => <FilterInput key={k} full={full} def={x} name={k} value={filters[`f_${k}`]} onChange={(v) => setFilters({ [`f_${k}`]: v })} />)}</>;
  return (
    <section className={cx('min-w-0 rounded-2xl border border-line bg-surface shadow-low', phone && meta.can.create && 'mb-16')}>
      {phone ? (
        <div className="no-print flex flex-wrap items-center gap-2 border-b border-line p-3">
          <div className="min-w-0 flex-1"><SearchBox value={q} onChange={(v) => setFilters({ q: v })} placeholder={`Search ${meta.plural.toLowerCase()}`} /></div>
          <button type="button" aria-label={filterCount ? `Filters, ${filterCount} on` : 'Filters'} onClick={() => setSheet(true)} className={cx('relative grid size-12 shrink-0 place-items-center rounded-xl border', filterCount ? 'border-brand-text bg-brand-wash text-brand-text' : 'border-line-strong text-soft')}><SlidersHorizontal className="size-5" aria-hidden />{filterCount > 0 && <span className="num absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-brand text-[11px] font-bold text-on-brand">{filterCount}</span>}</button>
          {exportMenu((p) => <button type="button" {...p} aria-label="Import and export" className="grid size-12 shrink-0 place-items-center rounded-xl border border-line-strong text-soft"><Download className="size-5" aria-hidden /></button>)}
          {Object.keys(meta.bulk).length > 0 && <div className="flex w-full flex-wrap gap-2">{Object.entries(meta.bulk).map(([k, a]) => <Button key={k} small onClick={() => setDialog({ bulk: k, action: a })}>{a.label}</Button>)}</div>}
        </div>
      ) : (
      <div className="no-print @container flex flex-wrap items-center gap-2 border-b border-line p-3">
        {!embedded && <SearchBox value={q} onChange={(v) => setFilters({ q: v })} placeholder={`Search ${meta.plural.toLowerCase()}`} className="sm:w-auto sm:min-w-36 sm:max-w-64 sm:flex-1" />}
        {inline.map(([k, x]) => <FilterInput key={k} def={x} name={k} value={filters[`f_${k}`]} onChange={(v) => setFilters({ [`f_${k}`]: v })} />)}
        {!embedded && <Button kind={more ? 'plain' : 'ghost'} icon={ListFilter} aria-expanded={more} onClick={() => setMore(!more)}><span className="@max-5xl:hidden">More filters</span><span className="@5xl:hidden">Filters</span></Button>}
        {active.length > 0 && <Button kind="ghost" icon={X} onClick={() => setFilters(Object.fromEntries(active.map(([k]) => [k, ''])))}>Clear</Button>}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
        {Object.entries(meta.bulk).map(([k, a]) => <Button key={k} onClick={() => setDialog({ bulk: k, action: a })}>{a.label}</Button>)}
        {!embedded && (meta.can.export || meta.importable) && (
          <Menu label="Import and export" button={(p) => <Button icon={Download} aria-label="Export" title="Export" {...p}><span className="@max-4xl:hidden">Export</span></Button>}>
            {meta.can.export && <><MenuItem icon={FileSpreadsheet} onClick={() => download(`/r/${resource}/export${qs({ ...asked, format: 'xlsx' })}`)}>Excel</MenuItem><MenuItem icon={FileText} onClick={() => download(`/r/${resource}/export${qs({ ...asked, format: 'pdf' })}`)}>PDF</MenuItem><MenuItem icon={FileText} onClick={() => download(`/r/${resource}/export${qs({ ...asked, format: 'csv' })}`)}>CSV</MenuItem></>}
            {meta.importable && <MenuItem icon={Upload} onClick={() => setDialog('import')}>Import from Excel</MenuItem>}
          </Menu>
        )}
        {meta.can.create && <Button kind="primary" icon={Plus} aria-label={createLabel ?? `New ${meta.title.toLowerCase()}`} onClick={() => setDialog('create')}>{createLabel ?? <span>New<span className="@max-5xl:hidden"> {meta.title.toLowerCase()}</span></span>}</Button>}
        </div>
        {more && <div className="flex w-full flex-wrap items-center gap-2 pt-1">{others.map(([k, x]) => <FilterInput key={k} def={x} name={k} value={filters[`f_${k}`]} onChange={(v) => setFilters({ [`f_${k}`]: v })} />)}<label className="flex items-center gap-2 text-sm text-soft">From<input type="date" className="input w-40" value={from} onChange={(e) => setFilters({ from: e.target.value })} /></label><label className="flex items-center gap-2 text-sm text-soft">To<input type="date" className="input w-40" value={to} onChange={(e) => setFilters({ to: e.target.value })} /></label></div>}
      </div>
      )}
      {sheet && (
        <Dialog title="Filters" sub={filterCount ? `${filterCount} on` : null} onClose={() => setSheet(false)} footer={<>{filterCount > 0 && <Button icon={X} onClick={() => setFilters(Object.fromEntries(active.filter(([k]) => k !== 'q').map(([k]) => [k, ''])))}>Clear all</Button>}<Button kind="primary" onClick={() => setSheet(false)}>Show results</Button></>}>
          <div className="grid gap-3">{allFilters(true)}<div className="grid grid-cols-2 gap-3"><label className="grid gap-1.5 text-sm text-soft">From<input type="date" className="input w-full" value={from} onChange={(e) => setFilters({ from: e.target.value })} /></label><label className="grid gap-1.5 text-sm text-soft">To<input type="date" className="input w-full" value={to} onChange={(e) => setFilters({ to: e.target.value })} /></label></div></div>
        </Dialog>
      )}
      {/* Drawn on <body>: inside the page it would ride along with the page's slide-in animation (a moving parent moves fixed children too). */}
      {phone && meta.can.create && createPortal(<button type="button" onClick={() => setDialog('create')} className="press no-print fixed right-4 bottom-[calc(5.25rem_+_var(--sab))] z-30 flex h-11 items-center gap-1.5 rounded-full bg-brand pr-4 pl-3.5 text-sm font-semibold text-on-brand shadow-[0_8px_18px_-8px_rgb(0_0_0/0.45)] lg:hidden"><Plus className="size-4.5" strokeWidth={2.4} aria-hidden />{createLabel ?? `New ${meta.title.toLowerCase()}`}</button>, document.body)}
      <Load query={query}>{(d) => (!d.rows.length ? (
        <Empty title={active.length ? 'Nothing matches these filters' : `No ${meta.plural.toLowerCase()} yet`} action={active.length ? null : meta.can.create && <Button icon={Plus} onClick={() => setDialog('create')}>New {meta.title.toLowerCase()}</Button>}>{active.length ? 'Try a different search or clear the filters.' : null}</Empty>
      ) : (
        <div className={cx(query.isPlaceholderData && 'opacity-60 transition-opacity')}>
          <Rows rows={d.rows} columns={columns} resource={resource} sort={sort} order={order} open={open} />
          <Pager page={d.page} size={d.size} total={d.total} onPage={(p) => setFilters({ page: p })} />
        </div>
      ))}</Load>
      {dialog === 'create' && <CreateDialog resource={resource} initial={initial} extra={initial} onClose={() => setDialog(null)} onCreated={(row) => { if (resource === 'facilities' && row?.id) setBuilt(row); }} />}
      {built && <BuildingSetup withStaff facility={built} onClose={() => setBuilt(null)} />}
      {dialog === 'import' && <ImportDialog resource={resource} onClose={() => setDialog(null)} />}
      {dialog?.bulk && <BulkDialog resource={resource} name={dialog.bulk} action={dialog.action} onClose={() => setDialog(null)} />}
      {current && <RecordDrawer key={current} resource={resource} id={current} onClose={close} />}
    </section>
  );
}
