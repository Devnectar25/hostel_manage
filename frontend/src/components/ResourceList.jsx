// Search, filters, table, create, import and export for any resource.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, Download, FileSpreadsheet, FileText, ListFilter, Plus, Search, Upload, X } from 'lucide-react';
import { optionLabel, optionValue } from '../../../shared/fields.js';
import { api, download, facility, qs, useAct, useApi } from '../lib/api.js';
import { label } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';
import { FormDialog } from './Form.jsx';
import { RefInput } from './inputs.jsx';
import { CreateDialog, RecordDrawer } from './Record.jsx';
import { Avatar, Button, Dialog, Empty, Fields, Load, Menu, MenuItem, Note, PAGE_SIZE, Pager, PlainTable, Status, cx, useFits } from './ui.jsx';
import { Value } from './Value.jsx';

const RIGHT = new Set(['money', 'number']);

/** Rows as a table when it fits; otherwise, and always on phones, one block per row with every column labelled. */
function Rows({ rows, columns, resource, sort, order, open }) {
  const [box, fits] = useFits(rows); const wide = useWide(); const [titleKey, titleDef] = columns[0] ?? ['id', { type: 'number', label: 'ID' }]; const statusKey = columns.find(([k]) => k === 'status');
  const title = (r) => <Value def={titleDef} name={titleKey} row={r} compact />;
  return (
    <div ref={box}>
      {fits && wide ? (
        <table className="w-full text-left text-[15px]">
          <thead><tr className="border-b border-line bg-sunken/50 text-sm text-soft">{columns.map(([k, x]) => <th key={k} scope="col" aria-sort={sort === k ? 'ascending' : sort === `-${k}` ? 'descending' : undefined} className={cx('p-0 align-bottom font-medium', RIGHT.has(x.type) && 'text-right')}><button type="button" onClick={() => order(k)} className={cx('inline-flex items-center gap-1 px-3 py-2.5 text-left hover:text-ink', k === titleKey && 'pl-4')}>{x.label}{sort === k && <ArrowUp className="size-3.5 shrink-0" aria-hidden />}{sort === `-${k}` && <ArrowDown className="size-3.5 shrink-0" aria-hidden />}</button></th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id} onClick={() => open(r)} className="cursor-pointer border-b border-line last:border-0 hover:bg-sunken/60">{columns.map(([k, x], i) => <td key={k} className={cx('px-3 py-3 align-middle wrap-break-word first:pl-4 last:pr-4', RIGHT.has(x.type) && 'num text-right whitespace-nowrap')}>{i === 0 ? <span className="flex items-center gap-3"><Face resource={resource} row={r} column={k} size="size-8" /><button type="button" className="min-w-0 text-left font-medium hover:text-brand-text" onClick={(e) => { e.stopPropagation(); open(r); }}>{title(r)}</button></span> : <Value def={x} name={k} row={r} compact />}</td>)}</tr>)}</tbody>
        </table>
      ) : (
        <ul className="divide-y divide-line">{rows.map((r) => <li key={r.id}><button type="button" onClick={() => open(r)} className="block w-full px-4 py-3.5 text-left hover:bg-sunken/60">
          <span className="mb-2.5 flex items-center gap-3"><Face resource={resource} row={r} column={titleKey} size="size-8" /><span className="min-w-0 flex-1 font-medium">{title(r)}</span>{statusKey && <Status value={r.status} text={label(statusKey[1], r.status)} />}</span>
          <Fields items={columns.slice(1).filter(([k]) => k !== 'status').map(([k, x]) => [k, x.label, r[k] == null || r[k] === '' ? null : <Value def={x} name={k} row={r} compact />, RIGHT.has(x.type)])} />
        </button></li>)}</ul>
      )}
    </div>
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

function FilterInput({ def, name, value, onChange }) {
  if (def.type === 'ref') return <div className="w-full sm:w-56"><RefInput def={{ ...def, params: {} }} value={Number(value) || null} onChange={(v) => onChange(v ? String(v) : '')} inputProps={{ 'aria-label': def.label, placeholder: def.label }} /></div>;
  const options = def.type === 'bool' ? [{ value: '1', label: 'Yes' }, { value: '0', label: 'No' }] : def.options ?? [];
  return (
    <select aria-label={`Filter by ${def.label.toLowerCase()}`} className={cx('input w-auto max-w-52 pr-8', value && 'border-brand-text bg-brand-wash')} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
      <option value="">{def.label}: all</option>
      {value?.includes(',') && <option value={value}>{value.split(',').map((v) => label(def, v)).join(', ')}</option>}
      {options.map((o) => <option key={optionValue(o)} value={optionValue(o)}>{optionLabel(o)}</option>)}
    </select>
  );
}

/** Query-string state, so a filtered list can be bookmarked and shared. */
export function useFilters() {
  const [params, setParams] = useSearchParams();
  const values = Object.fromEntries(params);
  const set = (patch) => setParams((p) => { const next = new URLSearchParams(p); for (const [k, v] of Object.entries(patch)) if (v === '' || v == null) next.delete(k); else next.set(k, v); if (!('page' in patch)) next.delete('page'); return next; }, { replace: true });
  return [values, set];
}

export function SearchBox({ value, onChange, placeholder = 'Search' }) {
  const [text, setText] = useState(value ?? ''); const last = useRef(value ?? '');
  useEffect(() => { if ((value ?? '') !== last.current) { last.current = value ?? ''; setText(value ?? ''); } }, [value]);
  useEffect(() => { if (text === last.current) return undefined; const t = setTimeout(() => { last.current = text; onChange(text); }, 300); return () => clearTimeout(t); }, [text]);
  return <div className="relative w-full sm:w-64"><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" aria-hidden /><input type="search" aria-label={placeholder} placeholder={placeholder} className="input pl-9" value={text} onChange={(e) => setText(e.target.value)} /></div>;
}

const BulkDialog = ({ resource, name, action, onClose }) => { const meta = useSession().meta[resource]; const run = useAct((data) => api.post(`/r/${resource}/bulk/${name}`, data), { onDone: onClose }); return <FormDialog title={action.label} fields={action.fields ?? {}} scope={action.anyFacility ? null : meta.scope} submit={action.label} onClose={onClose} onSubmit={(data) => run.mutateAsync(data)}>{(action.help || typeof action.confirm === 'string') && <p className="mb-4 text-soft">{action.help ?? action.confirm}</p>}</FormDialog>; };

/** `fixed` limits the list to linked records, for example one resident's invoices. */
export function ResourceList({ resource, fixed = {}, initial, embedded, onOpen, createLabel, hide = [] }) {
  const { meta: all, me } = useSession(); const meta = all[resource]; const navigate = useNavigate(); const { id } = useParams();
  const url = useFilters(); const local = useState({}); const [filters, setFilters] = embedded ? [local[0], (p) => local[1]((s) => ({ ...s, page: undefined, ...p }))] : url;
  const [dialog, setDialog] = useState(null); const [localId, setLocalId] = useState(null); const [more, setMore] = useState(false);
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
  return (
    <section className="min-w-0 rounded-2xl border border-line bg-surface shadow-low">
      <div className="no-print flex flex-wrap items-center gap-2 border-b border-line p-3">
        {!embedded && <SearchBox value={q} onChange={(v) => setFilters({ q: v })} placeholder={`Search ${meta.plural.toLowerCase()}`} />}
        {inline.map(([k, x]) => <FilterInput key={k} def={x} name={k} value={filters[`f_${k}`]} onChange={(v) => setFilters({ [`f_${k}`]: v })} />)}
        {!embedded && <Button kind={more ? 'plain' : 'ghost'} icon={ListFilter} aria-expanded={more} onClick={() => setMore(!more)}>More filters</Button>}
        {active.length > 0 && <Button kind="ghost" icon={X} onClick={() => setFilters(Object.fromEntries(active.map(([k]) => [k, ''])))}>Clear</Button>}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
        {Object.entries(meta.bulk).map(([k, a]) => <Button key={k} onClick={() => setDialog({ bulk: k, action: a })}>{a.label}</Button>)}
        {!embedded && (meta.can.export || meta.importable) && (
          <Menu label="Import and export" button={(p) => <Button icon={Download} {...p}>Export</Button>}>
            {meta.can.export && <><MenuItem icon={FileSpreadsheet} onClick={() => download(`/r/${resource}/export${qs({ ...asked, format: 'xlsx' })}`)}>Excel</MenuItem><MenuItem icon={FileText} onClick={() => download(`/r/${resource}/export${qs({ ...asked, format: 'pdf' })}`)}>PDF</MenuItem><MenuItem icon={FileText} onClick={() => download(`/r/${resource}/export${qs({ ...asked, format: 'csv' })}`)}>CSV</MenuItem></>}
            {meta.importable && <MenuItem icon={Upload} onClick={() => setDialog('import')}>Import from Excel</MenuItem>}
          </Menu>
        )}
        {meta.can.create && <Button kind="primary" icon={Plus} onClick={() => setDialog('create')}>{createLabel ?? `New ${meta.title.toLowerCase()}`}</Button>}
        </div>
        {more && <div className="flex w-full flex-wrap items-center gap-2 pt-1">{others.map(([k, x]) => <FilterInput key={k} def={x} name={k} value={filters[`f_${k}`]} onChange={(v) => setFilters({ [`f_${k}`]: v })} />)}<label className="flex items-center gap-2 text-sm text-soft">From<input type="date" className="input w-40" value={from} onChange={(e) => setFilters({ from: e.target.value })} /></label><label className="flex items-center gap-2 text-sm text-soft">To<input type="date" className="input w-40" value={to} onChange={(e) => setFilters({ to: e.target.value })} /></label></div>}
      </div>
      <Load query={query}>{(d) => (!d.rows.length ? (
        <Empty title={active.length ? 'Nothing matches these filters' : `No ${meta.plural.toLowerCase()} yet`} action={active.length ? null : meta.can.create && <Button icon={Plus} onClick={() => setDialog('create')}>New {meta.title.toLowerCase()}</Button>}>{active.length ? 'Try a different search or clear the filters.' : null}</Empty>
      ) : (
        <div className={cx(query.isPlaceholderData && 'opacity-60 transition-opacity')}>
          <Rows rows={d.rows} columns={columns} resource={resource} sort={sort} order={order} open={open} />
          <Pager page={d.page} size={d.size} total={d.total} onPage={(p) => setFilters({ page: p })} />
        </div>
      ))}</Load>
      {dialog === 'create' && <CreateDialog resource={resource} initial={initial} extra={initial} onClose={() => setDialog(null)} />}
      {dialog === 'import' && <ImportDialog resource={resource} onClose={() => setDialog(null)} />}
      {dialog?.bulk && <BulkDialog resource={resource} name={dialog.bulk} action={dialog.action} onClose={() => setDialog(null)} />}
      {current && <RecordDrawer key={current} resource={resource} id={current} onClose={close} />}
    </section>
  );
}
