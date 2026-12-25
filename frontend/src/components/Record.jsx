// Details, workflow buttons and history for any record.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, History, Pencil, Trash2 } from 'lucide-react';
import { isVisible } from '../../../shared/fields.js';
import { api, facility, useAct, useApi } from '../lib/api.js';
import { dateTime, label } from '../lib/format.js';
import { navFor, sectionOf } from '../lib/nav.js';
import { useSession } from '../lib/session.jsx';
import { toast } from '../lib/toast.js';
import { FormDialog } from './Form.jsx';
import { ACTION_SETUP, EXTRAS, VisitorPass } from './extras.jsx';
import { FileThumb } from './inputs.jsx';
import { Avatar, Button, Confirm, Dialog, IconTile, Load, Status, cx } from './ui.jsx';
import { Value } from './Value.jsx';

export const formFields = (meta, editing) => Object.fromEntries(Object.entries(meta.fields).filter(([, x]) => (editing ? x.form && !x.create : x.form)));
const BUTTON = { success: 'primary', danger: 'danger' };

/** Shown once, because the server only keeps a fingerprint of the key. */
const SecretDialog = ({ secret, onClose }) => <Dialog title="Copy this key now" onClose={onClose} footer={<Button kind="primary" onClick={() => { navigator.clipboard?.writeText(secret); toast('Copied'); }}>Copy key</Button>}><p className="mb-3 text-soft">It is shown only once. Enter it in the device settings.</p><code className="block rounded-lg bg-sunken p-3 text-sm break-all">{secret}</code></Dialog>;

/** Runs a workflow step: a form, a confirmation, or straight away. */
export function useActions(resource, row, onDone) {
  const { meta } = useSession(); const navigate = useNavigate();
  const [open, setOpen] = useState(null); const [secret, setSecret] = useState(null); const [pass, setPass] = useState(null);
  const actions = meta[resource]?.actions ?? {};
  const finish = (data) => { setOpen(null); if (data?.secret) setSecret(data.secret); if (data?.pass) setPass(data.pass); if (data?.link) navigate(data.link); onDone?.(data); };
  const run = useAct(({ name, data }) => api.post(`/r/${resource}/${row.id}/${name}`, data ?? {}), { onDone: finish });
  const start = (name) => {
    const a = actions[name]; const known = ACTION_SETUP[`${resource}.${name}`]?.(row, a)?.data; // everything the form would ask is already on the record
    if (known) run.mutate({ name, data: known }, { onError: (e) => { if (Object.keys(e.fields ?? {}).length) setOpen(name); } });
    else if (Object.keys(a.fields ?? {}).length || a.confirm) setOpen(name); else run.mutate({ name });
  };
  const a = open && actions[open]; const setup = open ? ACTION_SETUP[`${resource}.${open}`]?.(row, a) ?? {} : {};
  const dialog = (
    <>
      {a && Object.keys(a.fields ?? {}).length > 0 && (
        <FormDialog title={a.label} sub={row._label} onClose={() => setOpen(null)} fields={setup.fields ?? a.fields} initial={setup.initial} aside={setup.aside} kind={a.tone === 'danger' ? 'danger-solid' : 'primary'} submit={a.label} onSubmit={(data) => run.mutateAsync({ name: open, data })}>
          {a.confirm && <p className="mb-4 text-soft">{a.confirm}</p>}{setup.before}
        </FormDialog>
      )}
      {a && !Object.keys(a.fields ?? {}).length && <Confirm title={a.label} text={typeof a.confirm === 'string' ? a.confirm : 'Do you want to continue?'} confirm={a.label} danger={a.tone === 'danger'} busy={run.isPending} onConfirm={() => run.mutate({ name: open })} onClose={() => setOpen(null)} />}
      {secret && <SecretDialog secret={secret} onClose={() => setSecret(null)} />}
      {pass && <VisitorPass id={row.id} code={pass} name={row.name} onClose={() => setPass(null)} />}
    </>
  );
  const list = (row?._actions ?? []).filter((k) => actions[k]);
  const buttons = (props) => list.map((k) => <Button key={k} kind={BUTTON[actions[k].tone] ?? 'plain'} busy={run.isPending && run.variables?.name === k} disabled={run.isPending} onClick={() => start(k)} {...props}>{actions[k].label}</Button>);
  // Steps that fit the status but not the time (gate closed, visiting hours, a pass's window): the reason, in place of a button.
  const blocked = Object.entries(row?._blocked ?? {}).filter(([k]) => actions[k]);
  const waits = (only) => blocked.filter(([k]) => !only || only.includes(k)).map(([k, why]) => <BlockedStep key={k} label={actions[k].label} why={why} />);
  return { list, buttons, dialog, start, blocked, waits };
}

/** A step that cannot be done right now, with the reason. Not a button, so it cannot be pressed. */
export const BlockedStep = ({ label: text, why }) => <span title={`${text}: ${why}`} className="inline-flex w-max max-w-56 items-center gap-1.5 rounded-xl bg-warn-wash px-3 py-1.5 text-left text-sm leading-tight font-medium whitespace-normal text-warn"><Clock className="size-4 shrink-0" aria-hidden /><span><span className="sr-only">{text} not available: </span>{why}</span></span>;

export const Timeline = ({ path }) => (
  <Load query={useApi(path)}>{(rows) => (rows.length ? (
    <ol className="space-y-4">{rows.map((r) => (
      <li key={r.id} className="relative border-l-2 border-line pb-1 pl-4 before:absolute before:top-1.5 before:-left-[5px] before:size-2 before:rounded-full before:bg-brand-text">
        <p className="font-medium">{r.text}</p>
        {r.note && <p className="mt-0.5 whitespace-pre-wrap text-soft">{r.note}</p>}
        {r.files.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{r.files.map((id) => <FileThumb key={id} id={id} small />)}</div>}
        <p className="mt-0.5 text-sm text-faint">{r.user_name ?? 'System'}, {dateTime(r.at)}</p>
      </li>
    ))}</ol>
  ) : <p className="flex items-center gap-3 rounded-2xl bg-sunken/60 px-4 py-3.5 text-soft"><History className="size-5 shrink-0 text-faint" aria-hidden />No activity recorded yet.</p>)}</Load>
);

/** Label and value pairs for every filled field. */
/** `list` shows label and value on one line each, like a phone settings list; used in the record panel. */
export function Details({ meta, row, skip = [], list }) {
  const { me } = useSession();
  const defs = { ...meta.fields, ...meta.computed };
  const show = Object.entries(defs).filter(([k, x]) => x.type !== 'json' && x.type !== 'password' && !skip.includes(k) && isVisible(x, row) && row[k] != null && row[k] !== '' && !(Array.isArray(row[k]) && !row[k].length) && !(x.type === 'bool' && !row[k]));
  const wide = (x) => ['textarea', 'items', 'files', 'file', 'tags'].includes(x.type);
  if (list) return (
    <dl className="divide-y divide-line overflow-hidden rounded-2xl bg-sunken/60">
      {row.facility_id__label && me.facilities.length > 1 && <div className="flex items-baseline justify-between gap-4 px-4 py-3"><dt className="shrink-0 text-soft">Facility</dt><dd className="min-w-0 text-right font-medium wrap-break-word">{row.facility_id__label}</dd></div>}
      {show.map(([k, x]) => (wide(x)
        ? <div key={k} className="px-4 py-3"><dt className="text-soft">{x.label}</dt><dd className="mt-1 wrap-break-word">{<Value def={x} name={k} row={row} />}</dd></div>
        : <div key={k} className="flex items-baseline justify-between gap-4 px-4 py-3"><dt className="shrink-0 text-soft">{x.label}</dt><dd className="min-w-0 text-right font-medium wrap-break-word">{<Value def={x} name={k} row={row} />}</dd></div>))}
    </dl>
  );
  return (
    <dl className="grid gap-x-6 gap-y-3.5 sm:grid-cols-2">
      {row.facility_id__label && me.facilities.length > 1 && <div><dt className="text-sm text-soft">Facility</dt><dd className="mt-0.5">{row.facility_id__label}</dd></div>}
      {show.map(([k, x]) => <div key={k} className={cx('min-w-0', ['textarea', 'items', 'files', 'file', 'tags'].includes(x.type) && 'sm:col-span-2')}><dt className="text-sm text-soft">{x.label}</dt><dd className="mt-0.5 wrap-break-word"><Value def={x} name={k} row={row} /></dd></div>)}
    </dl>
  );
}

export function EditDialog({ resource, row, onClose }) {
  const meta = useSession().meta[resource]; const fields = formFields(meta, true);
  const save = useAct((data) => api.patch(`/r/${resource}/${row.id}`, data), { onDone: () => { toast(`${meta.title} updated`); onClose(); } });
  const changed = (data) => Object.fromEntries(Object.entries(data).filter(([k, v]) => JSON.stringify(v ?? null) !== JSON.stringify(row[k] ?? null) && !(v === false && !row[k])));
  return <FormDialog title={`Edit ${meta.title.toLowerCase()}`} sub={row._label} editing fields={fields} initial={Object.fromEntries(Object.keys(fields).map((k) => [k, row[k] ?? undefined]))} submit="Save changes" onClose={onClose} onSubmit={async (data) => { const patch = changed(data); if (Object.keys(patch).length) await save.mutateAsync(patch); else onClose(); }} />;
}

export function CreateDialog({ resource, initial, onClose, onCreated, extra, fields: pick }) {
  const meta = useSession().meta[resource]; const all = formFields(meta);
  const fields = pick ? Object.fromEntries(pick.filter((k) => all[k]).map((k) => [k, all[k]])) : all;
  const save = useAct((data) => api.post(`/r/${resource}`, { ...extra, ...data }), { onDone: (row) => { if (!row.message) toast(`${meta.title} saved`); onClose(); onCreated?.(row); } });
  return <FormDialog title={`New ${meta.title.toLowerCase()}`} onClose={onClose} fields={fields} initial={{ ...meta.preset, ...initial }} scope={meta.scope} facilityOptional={meta.facilityOptional} onSubmit={(data) => save.mutateAsync(data)} />;
}

/** Everything about one record, in a side panel. */
export function RecordDrawer({ resource, id, onClose, onDeleted = onClose }) {
  const session = useSession(); const meta = session.meta[resource]; const query = useApi(`/r/${resource}/${id}`, { placeholderData: undefined }); const row = query.data; const SectionIcon = sectionOf(navFor(session), `/r/${resource}`)?.icon;
  const [mode, setMode] = useState(null); const acts = useActions(resource, row ?? {}, () => {}); const Extra = EXTRAS[resource];
  const remove = useAct(() => api.del(`/r/${resource}/${id}`), { onDone: () => {
    // A deleted facility can no longer be the one being viewed.
    if (resource === 'facilities' && facility.get() === String(id)) facility.set('');
    toast(`${meta.title} deleted`); setMode(null); onDeleted();
  } });
  const footer = row && (acts.list.length > 0 || acts.blocked.length > 0 || row._edit || row._delete) && (
    <>{acts.waits()}{row._delete && <Button kind="danger" icon={Trash2} aria-label="Delete" title="Delete" onClick={() => setMode('delete')} />}{row._edit && Object.keys(formFields(meta, true)).length > 0 && <Button icon={Pencil} onClick={() => setMode('edit')}>Edit</Button>}{acts.buttons()}</>
  );
  return (
    <Dialog side title={<span className="flex items-center gap-3">{row?.photo ? <Avatar photo={row.photo} name={row._label} size="size-11" /> : SectionIcon && <IconTile icon={SectionIcon} />}<span className="min-w-0">{row?._label ?? meta.title}</span></span>} sub={row?.status ? <span className="mt-1 flex flex-wrap items-center gap-2"><Status value={row.status} text={label(meta.fields.status, row.status)} /><span>{meta.title}</span></span> : meta.title} onClose={onClose} footer={footer}>
      <Load query={query}>{(r) => (
        <div className="space-y-6">
          {Extra && <Extra row={r} />}
          <section><h3 className="mb-2 px-1 text-xs font-semibold tracking-wide text-faint uppercase">Details</h3><Details list meta={meta} row={r} skip={['status', 'photo']} /></section>
          <section><h3 className="mb-2 px-1 text-xs font-semibold tracking-wide text-faint uppercase">History</h3><Timeline path={`/r/${resource}/${id}/activity`} /></section>
        </div>
      )}</Load>
      {acts.dialog}
      {mode === 'edit' && <EditDialog resource={resource} row={row} onClose={() => setMode(null)} />}
      {mode === 'delete' && <Confirm danger title={`Delete this ${meta.title.toLowerCase()}?`} text={meta.deleteNote ?? 'This cannot be undone. The deletion is recorded in the audit log.'} confirm="Delete" busy={remove.isPending} onConfirm={() => remove.mutate()} onClose={() => setMode(null)} />}
    </Dialog>
  );
}
