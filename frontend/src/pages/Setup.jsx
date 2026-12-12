import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { f } from '../../../shared/fields.js';
import { Form, FormDialog } from '../components/Form.jsx';
import { useFilters } from '../components/ResourceList.jsx';
import { Badge, Button, Card, Dialog, Load, Note, PageHeader, Pager, PlainTable, Status, cx, PAGE_SIZE } from '../components/ui.jsx';
import { api, refresh, useAct, useApi } from '../lib/api.js';
import { dateTime, humanize } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';
import { toast } from '../lib/toast.js';

const CHANNEL = { in_app: 'App', push: 'Push', sms: 'SMS', email: 'Email', whatsapp: 'WhatsApp' };
/** Shared rules for every facility, or the rules of one facility. */
function Scope({ value, onChange }) {
  const { me } = useSession();
  return <select aria-label="These rules apply to" className="input w-auto max-w-full" value={value} onChange={(e) => onChange(e.target.value)}>{me.owner && <option value="vendor">All facilities (shared)</option>}{me.facilities.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>;
}
function useScope() { const { me, facilityId } = useSession(); const [p, set] = useFilters(); return [p.scope ?? (facilityId || (me.owner ? 'vendor' : String(me.facilities[0]?.id ?? ''))), (scope) => set({ scope }), p, set]; }

export function SettingsPage() {
  const [scope, setScope, p, set] = useScope(); const query = useApi(`/settings?scope=${scope}`, { placeholderData: undefined }); const reset = useAct((g) => api.del(`/settings/${g}?scope=${scope}`), { quiet: true, onDone: () => toast('Now using the shared rules') });
  return (
    <>
      <PageHeader title="Rules and settings" about="Set rules once for every facility, then change them for a single facility where needed."><Scope value={scope} onChange={setScope} /></PageHeader>
      <Load query={query}>{({ schema, groups }) => {
        const key = schema[p.group] ? p.group : Object.keys(schema)[0]; const group = schema[key]; const { values, overridden } = groups[key];
        return (
          <div className="grid items-start gap-5 lg:grid-cols-[13rem_minmax(0,1fr)]">
            <nav aria-label="Settings groups" className="flex gap-1 overflow-x-auto lg:flex-col">{Object.entries(schema).map(([k, g]) => <button key={k} type="button" aria-current={k === key || undefined} onClick={() => set({ group: k })} className={cx('flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[15px] whitespace-nowrap', k === key ? 'bg-brand-wash font-semibold text-brand-text' : 'text-soft hover:bg-sunken')}>{g.label}{scope !== 'vendor' && groups[k].overridden && <span title="Changed for this facility" className="size-2 rounded-full bg-brand-text" />}</button>)}</nav>
            <Card title={group.label} action={scope !== 'vendor' && overridden && <Button small icon={RotateCcw} busy={reset.isPending} onClick={() => reset.mutate(key)}>Use shared rules</Button>}>
              {scope !== 'vendor' && !overridden && <Note className="mb-4">This facility follows the shared rules. Saving here creates its own rules.</Note>}
              <Form key={`${scope}-${key}-${overridden}`} editing fields={group.fields} initial={values} submit="Save rules" onSubmit={async (d) => { await api.put(`/settings/${key}?scope=${scope}`, d); toast(`${group.label} rules saved`); refresh(); }} />
            </Card>
          </div>
        );
      }}</Load>
    </>
  );
}

export function NotificationRules() {
  const [scope, setScope] = useScope(); const query = useApi(`/notification-rules?scope=${scope}`); const [edit, setEdit] = useState(null); const { can } = useSession();
  const save = useAct(async (d) => { await api.put(`/notification-rules/${edit.key}?scope=${scope}`, d); }, { onDone: () => { toast('Message saved'); setEdit(null); } }); const reset = useAct(() => api.del(`/notification-rules/${edit.key}?scope=${scope}`), { quiet: true, onDone: () => { toast('Back to the standard message'); setEdit(null); } });
  return (
    <>
      <PageHeader title="Messages" about="Choose how each message is sent and what it says."><Scope value={scope} onChange={setScope} /></PageHeader>
      <Load query={query}>{(d) => (
        <>
          <Card flush><PlainTable rows={d.events.map((e) => ({ id: e.key, ...e }))} columns={[{ key: 'label', label: 'When', show: (e) => <span className="font-medium">{e.label}{e.urgent && <Badge tone="bad" className="ml-2">Urgent</Badge>}</span> }, { key: 'body', label: 'Message', show: (e) => <span className="line-clamp-2 max-w-lg text-soft">{e.body}</span> }, { key: 'channels', label: 'Sent by', show: (e) => e.channels.map((c) => CHANNEL[c] ?? c).join(', ') }, ...(can('notifications', 'edit') ? [{ key: 'go', label: '', right: true, show: (e) => <Button small onClick={() => setEdit(e)}>Change</Button> }] : [])]} /></Card>
          {edit && <FormDialog editing title={edit.label} onClose={() => setEdit(null)} initial={edit} submit="Save message" onSubmit={(v) => save.mutateAsync(v)} fields={{ channels: f.multi('Send by', d.channels.map((c) => ({ value: c, label: CHANNEL[c] ?? c }))), title: f.text('Title', { required: true, max: 200 }), body: f.textarea('Message', { required: true, max: 1000, help: edit.fields.length ? `You can use ${edit.fields.join(', ')}` : undefined }) }}><Button small kind="ghost" icon={RotateCcw} className="mb-3 -ml-3" onClick={() => reset.mutate()}>Use the standard message</Button></FormDialog>}
        </>
      )}</Load>
    </>
  );
}

export function Outbox() {
  const [p, set] = useFilters(); const query = useApi(`/outbox?page=${p.page ?? 1}&size=${PAGE_SIZE}&channel=${p.channel ?? ''}`); const [row, setRow] = useState(null); const { me } = useSession();
  return (
    <>
      <PageHeader title="Delivery log" about="Every message the system has sent or is about to send."><select aria-label="Channel" className="input w-auto" value={p.channel ?? ''} onChange={(e) => set({ channel: e.target.value })}><option value="">All channels</option>{Object.entries(CHANNEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></PageHeader>
      {me.test_mode && <Note className="mb-4" title="Test mode">No SMS, email or WhatsApp provider is connected yet, so messages are recorded here instead of being delivered.</Note>}
      <Load query={query}>{(d) => <Card flush><PlainTable empty="No messages yet" rows={d.rows} columns={[{ key: 'at', label: 'Time', show: (m) => <span className="whitespace-nowrap">{dateTime(m.at)}</span> }, { key: 'channel', label: 'Channel', show: (m) => CHANNEL[m.channel] ?? m.channel }, { key: 'recipient', label: 'To' }, { key: 'title', label: 'Message', show: (m) => <span className="line-clamp-1 max-w-md">{m.title}</span> }, { key: 'status', label: 'Status', show: (m) => <Status value={m.status} /> }, { key: 'go', label: '', right: true, show: (m) => <Button small onClick={() => setRow(m)}>Read</Button> }]} /><Pager page={Number(p.page ?? 1)} size={d.size} total={d.total} onPage={(page) => set({ page })} /></Card>}</Load>
      {row && <Dialog title={row.title} sub={`${CHANNEL[row.channel]} to ${row.recipient}, ${humanize(row.event).toLowerCase()}`} onClose={() => setRow(null)}><p className="whitespace-pre-wrap">{row.body}</p>{row.error && <Note tone="bad" className="mt-4">{row.error}</Note>}</Dialog>}
    </>
  );
}

const CODE = f.text('6-digit code', { required: true, pattern: '^\\d{6}$', patternHint: 'must be 6 digits', max: 6 });
export function Account() {
  const { me, signOut } = useSession(); const [setup, setSetup] = useState(null); const on = me.user.two_factor; const password = ['staff', 'platform'].includes(me.portal);
  const start = useAct(() => api.post('/me/2fa/setup', {}), { onDone: setSetup });
  const finish = async (code, value) => { await api.post('/me/2fa', { code, on: value }); setSetup(null); toast(value ? 'Two-factor sign-in is on' : 'Two-factor sign-in is off'); refresh(); };
  return (
    <div className="max-w-2xl space-y-5">
      <PageHeader title="Account and security" />
      <Card title="Your details"><dl className="grid gap-4 sm:grid-cols-2">{[['Name', me.user.name], ['Role', me.role || humanize(me.portal)], ['Email', me.user.email], ['Mobile', me.user.phone]].filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-sm text-soft">{k}</dt><dd>{v}</dd></div>)}</dl></Card>
      {password && me.user.email && !me.support && <>
        <Card title="Change password"><Form key={me.user.id} submit="Change password" fields={{ current: { ...f.password('Current password', { required: true, autoComplete: 'current-password' }) }, password: f.password('New password', { required: true, min: 8, help: 'At least 8 characters with a letter and a number. Other devices will be signed out.' }) }} onSubmit={async (d) => { await api.post('/me/password', d); toast('Password changed'); }} /></Card>
        <Card title="Two-factor sign-in" action={<Badge tone={on ? 'good' : 'plain'}>{on ? 'On' : 'Off'}</Badge>}>
          {on ? <><p className="mb-4 text-soft">A code from your authenticator app is needed each time you sign in. Enter a code to turn this off.</p><Form fields={{ code: CODE }} kind="danger" submit="Turn off" onSubmit={(d) => finish(d.code, false)} /></>
            : setup ? <><p className="mb-3">Scan this with an authenticator app such as Google Authenticator, then enter the code it shows.</p><img src={setup.qr} alt="Two-factor setup QR code" className="mb-3 size-44 rounded-lg bg-white p-2" /><p className="mb-4 text-sm text-soft">Cannot scan? Enter this key: <code className="break-all text-ink">{setup.secret}</code></p><Form fields={{ code: CODE }} submit="Turn on" onSubmit={(d) => finish(d.code, true)} /></>
              : <div className="flex flex-wrap items-center justify-between gap-3"><p className="max-w-md text-soft">Protect this account with a second step when you sign in.</p><Button kind="primary" busy={start.isPending} onClick={() => start.mutate()}>Set up</Button></div>}
        </Card>
      </>}
      <Button kind="danger" onClick={signOut}>Sign out</Button>
    </div>
  );
}
