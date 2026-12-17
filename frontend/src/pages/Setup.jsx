import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Bell, BellOff, Camera, ChevronLeft, ChevronRight, ClipboardCheck, ClipboardList, Coffee, DoorOpen, Dumbbell, Hotel, Luggage, Mail, MessageCircle, MessageCircleHeart, MessageSquareText, Package, Pencil, ReceiptIndianRupee, RotateCcw, Save, Scale, Settings, ShieldCheck, Siren, Smartphone, UsersRound, Utensils, WashingMachine, Zap } from 'lucide-react';
import { f } from '../../../shared/fields.js';
import { Form, FormDialog } from '../components/Form.jsx';
import { Face, PhotoDialog } from '../components/ProfilePhoto.jsx';
import { SearchBox, useFilters } from '../components/ResourceList.jsx';
import { Badge, Button, Card, Dialog, Empty, IconTile, Load, Note, PageHeader, Pager, PlainTable, Status, cx, PAGE_SIZE } from '../components/ui.jsx';
import { api, refresh, useAct, useApi } from '../lib/api.js';
import { addDays, date, dateTime, humanize, isoDay, time, today } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';
import { toast } from '../lib/toast.js';

const GROUP_ICON = { general: DoorOpen, leave: Luggage, breaks: Coffee, attendance: ClipboardCheck, billing: ReceiptIndianRupee, complaints: ClipboardList, visitors: UsersRound, parcels: Package, amenities: Dumbbell, guesthouse: Hotel, discipline: Scale, laundry: WashingMachine, electricity: Zap, emergency: Siren, food: Utensils, community: MessageCircleHeart, notifications: BellOff };
const GROUP_ABOUT = { general: 'Gate timings, notice period, hostel rules and how long personal data is kept.', leave: 'Who approves leave and how far ahead residents must ask.', breaks: 'When residents may step out for a short break, how long, how often, and what happens after late returns.', attendance: 'How roll call is taken and when residents count as late or absent.', billing: 'Due dates, late fees and how bills are raised.', complaints: 'Target times and how complaints are handled.', visitors: 'Visiting hours and who may visit residents.', parcels: 'How parcels are logged and handed over.', amenities: 'Booking limits for shared facilities.', guesthouse: 'Guest house stays and charges.', discipline: 'Warnings, fines and approvals for disciplinary cases.', laundry: 'How laundry is charged.', electricity: 'How electricity is billed and split.', emergency: 'When unanswered alerts are escalated.', food: 'Meal timings, skipping meals and rebates.', community: 'Suggestions and the monthly survey.', notifications: 'Hours when non-urgent messages are held back.' };
/** A clipboard with ticks and a gear, drawn for the settings banner. */
const RulesArt = () => (
  <svg aria-hidden viewBox="0 0 260 150" className="pointer-events-none absolute right-6 bottom-0 h-[8.75rem] max-xl:hidden">
    <ellipse cx="62" cy="128" rx="30" ry="40" fill="color-mix(in oklab, var(--good) 35%, transparent)" transform="rotate(-18 62 128)" />
    <g transform="rotate(8 140 80)">
      <rect x="96" y="20" width="96" height="124" rx="12" fill="color-mix(in oklab, var(--brand) 55%, var(--surface))" />
      <rect x="104" y="30" width="80" height="108" rx="7" fill="var(--surface)" />
      <rect x="124" y="12" width="40" height="16" rx="6" fill="var(--brand)" />
      {[52, 80, 108].map((y) => <g key={y}><rect x="114" y={y - 8} width="16" height="16" rx="4" fill="color-mix(in oklab, var(--brand) 18%, var(--surface))" /><path d={`M117 ${y}l4 4 7-8`} fill="none" stroke="var(--brand)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /><rect x="138" y={y - 5} width="38" height="5" rx="2.5" fill="color-mix(in oklab, var(--brand) 40%, var(--surface))" /><rect x="138" y={y + 3} width="26" height="4" rx="2" fill="color-mix(in oklab, var(--brand) 22%, var(--surface))" /></g>)}
    </g>
    <g transform="translate(222 108)" fill="var(--brand)">
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <rect key={a} x="-6" y="-31" width="12" height="14" rx="3" transform={`rotate(${a})`} />)}
      <circle r="23" /><circle r="9" fill="color-mix(in oklab, var(--brand) 25%, var(--surface))" />
    </g>
  </svg>
);
const CHANNEL_ICON = { in_app: Smartphone, push: Bell, sms: MessageSquareText, email: Mail, whatsapp: MessageCircle };
/** A message template with its {placeholders} picked out. */
const Template = ({ text }) => String(text ?? '').split(/(\{[a-z_]+\})/).map((part, i) => (/^\{[a-z_]+\}$/.test(part) ? <span key={i} className="rounded bg-brand-wash px-0.5 font-medium text-brand-text">{part.slice(1, -1).replace(/_/g, ' ')}</span> : part));
const CHANNEL = { in_app: 'App', push: 'Push', sms: 'SMS', email: 'Email', whatsapp: 'WhatsApp' };
/** Shared rules for every facility, or the rules of one facility. */
function Scope({ value, onChange }) {
  const { me } = useSession();
  return <select aria-label="These rules apply to" className="input w-auto max-w-full" value={value} onChange={(e) => onChange(e.target.value)}>{me.owner && <option value="vendor">All facilities (shared)</option>}{me.facilities.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>;
}
function useScope() { const { me, facilityId } = useSession(); const [p, set] = useFilters(); return [p.scope ?? (facilityId || (me.owner ? 'vendor' : String(me.facilities[0]?.id ?? ''))), (scope) => set({ scope }), p, set]; }

/** Desktop list of settings groups: fits the visible part of the window, scrolls on its own and keeps the open group in view. */
function GroupNav({ active, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const nav = ref.current; if (!nav) return undefined;
    const fit = () => { if (!nav.offsetParent) return; nav.style.maxHeight = `${Math.max(200, window.innerHeight - nav.getBoundingClientRect().top - 16)}px`; };
    fit(); window.addEventListener('scroll', fit, { passive: true }); window.addEventListener('resize', fit);
    return () => { window.removeEventListener('scroll', fit); window.removeEventListener('resize', fit); };
  }, []);
  useEffect(() => {
    // Runs after the page has scrolled back to the top for the new group.
    const id = requestAnimationFrame(() => {
      const nav = ref.current; const item = nav?.querySelector('[aria-current="page"]'); if (!item || !nav.offsetParent) return;
      nav.style.maxHeight = `${Math.max(200, window.innerHeight - nav.getBoundingClientRect().top - 16)}px`;
      const top = item.getBoundingClientRect().top - nav.getBoundingClientRect().top + nav.scrollTop; const bottom = top + item.offsetHeight;
      if (top < nav.scrollTop + 8 || bottom > nav.scrollTop + nav.clientHeight - 8) nav.scrollTo({ top: top - nav.clientHeight / 2 + item.offsetHeight / 2, behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(id);
  }, [active]);
  return <nav ref={ref} aria-label="Settings groups" className="flex flex-col gap-0.5 overscroll-contain rounded-2xl border border-line bg-surface p-2 shadow-low max-lg:hidden lg:sticky lg:top-20 lg:overflow-y-auto">{children}</nav>;
}

export function SettingsPage() {
  const [scope, setScope, p, set] = useScope(); const [, setSearch] = useSearchParams(); const navigate = useNavigate(); const pushed = useRef(false); const listAt = useRef(null);
  // Opening a group starts at the top of its form; going back returns to the same spot in the list.
  useEffect(() => { if (p.group) window.scrollTo({ top: 0 }); else if (listAt.current != null) { const y = listAt.current; listAt.current = null; requestAnimationFrame(() => window.scrollTo({ top: y })); } }, [p.group]); const query = useApi(`/settings?scope=${scope}`, { placeholderData: undefined }); const reset = useAct((g) => api.del(`/settings/${g}?scope=${scope}`), { quiet: true, onDone: () => toast('Now using the shared rules') });
  return (
    <>
      <div className="relative mb-5 overflow-hidden rounded-3xl border border-brand/15 bg-[linear-gradient(110deg,color-mix(in_oklab,var(--brand)_16%,var(--surface)),color-mix(in_oklab,var(--brand)_5%,var(--surface)))] px-5 py-5 shadow-low sm:px-7 sm:py-7 xl:min-h-36 xl:pr-72 [&>header]:mb-0">
        <RulesArt />
        <PageHeader title="Rules and settings" about="Set rules once for every facility, then change them for a single facility where needed." tile={<span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-2xl bg-surface text-brand shadow-low ring-1 ring-brand/15 max-sm:size-12"><ShieldCheck className="size-9 max-sm:size-7" /></span>}><Scope value={scope} onChange={setScope} /></PageHeader>
      </div>
      <Load query={query}>{({ schema, groups }) => {
        const key = schema[p.group] ? p.group : Object.keys(schema)[0]; const group = schema[key]; const { values, overridden } = groups[key]; const picked = Boolean(schema[p.group]);
        const changed = (k) => scope !== 'vendor' && groups[k].overridden;
        const openGroup = (k) => { pushed.current = true; listAt.current = window.scrollY; setSearch((prev) => { const next = new URLSearchParams(prev); next.set('group', k); return next; }); };
        const backToList = () => { if (pushed.current) { pushed.current = false; navigate(-1); } else set({ group: '' }); };
        return (
          <div className="grid items-start gap-5 lg:grid-cols-[15rem_minmax(0,1fr)]">
            {/* Phones: a settings list; tapping a group opens its form. */}
            {!picked && <ul aria-label="Settings groups" className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-low lg:hidden">{Object.entries(schema).map(([k, g]) => <li key={k}><button type="button" onClick={() => openGroup(k)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-sunken"><IconTile icon={GROUP_ICON[k] ?? Settings} /><span className="min-w-0 flex-1 font-medium">{g.label}</span>{changed(k) && <Badge>Changed here</Badge>}<ChevronRight className="size-4 shrink-0 text-faint" aria-hidden /></button></li>)}</ul>}
            <GroupNav active={key}>{Object.entries(schema).map(([k, g]) => { const I = GROUP_ICON[k] ?? Settings; return <button key={k} type="button" aria-current={k === key ? 'page' : undefined} onClick={() => set({ group: k })} className={cx('flex shrink-0 items-center gap-3 rounded-xl border-l-[3px] px-3 py-2.5 text-left text-[15px] whitespace-nowrap', k === key ? 'border-brand bg-brand-soft font-semibold text-brand-text shadow-low' : 'border-transparent text-soft hover:bg-sunken hover:text-ink')}><I className={cx('size-5 shrink-0', k === key ? 'text-brand-text' : 'text-faint')} aria-hidden /><span className="min-w-0 flex-1 truncate">{g.label}</span>{changed(k) && <span title="Changed for this facility" className="size-2 shrink-0 rounded-full bg-brand-text" />}</button>; })}</GroupNav>
            <div className={cx('min-w-0', !picked && 'max-lg:hidden')}>
              <button type="button" onClick={backToList} className="-ml-1 mb-3 flex items-center gap-1 py-1 font-medium text-brand-text lg:hidden"><ChevronLeft className="size-5" aria-hidden />All settings</button>
              <section className="min-w-0 rounded-2xl border border-line bg-surface shadow-low">
                <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
                  <div className="flex min-w-0 items-center gap-3.5">{(() => { const I = GROUP_ICON[key] ?? Settings; return <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-wash text-brand-text"><I className="size-6" /></span>; })()}<div className="min-w-0"><h2 className="text-lg">{group.label} rules</h2>{GROUP_ABOUT[key] && <p className="text-sm text-soft">{GROUP_ABOUT[key]}</p>}</div></div>
                  {scope !== 'vendor' && overridden && <Button small icon={RotateCcw} busy={reset.isPending} onClick={() => reset.mutate(key)}>Use shared rules</Button>}
                </header>
                <div className="p-5 sm:p-6 [&_button[type=submit]]:min-h-12 [&_button[type=submit]]:rounded-full [&_button[type=submit]]:px-6 [&_textarea]:border-y-0 [&_textarea]:border-r-0 [&_textarea]:border-l-4 [&_textarea]:border-l-brand [&_textarea]:bg-brand-wash [&_textarea]:leading-relaxed">
                {scope !== 'vendor' && !overridden && <Note className="mb-4">This facility follows the shared rules. Saving here creates its own rules.</Note>}
                <Form key={`${scope}-${key}-${overridden}`} editing fields={group.fields} initial={values} submit={<><Save className="size-[1.1rem]" aria-hidden />Save rules</>} onSubmit={async (d) => { await api.put(`/settings/${key}?scope=${scope}`, d); toast(`${group.label} rules saved`); refresh(); }} />
                </div>
              </section>
            </div>
          </div>
        );
      }}</Load>
    </>
  );
}

export function NotificationRules() {
  const [scope, setScope, p, set] = useScope(); const query = useApi(`/notification-rules?scope=${scope}`); const q = (p.q ?? '').trim().toLowerCase(); const [edit, setEdit] = useState(null); const { can } = useSession();
  const save = useAct(async (d) => { await api.put(`/notification-rules/${edit.key}?scope=${scope}`, d); }, { onDone: () => { toast('Message saved'); setEdit(null); } }); const reset = useAct(() => api.del(`/notification-rules/${edit.key}?scope=${scope}`), { quiet: true, onDone: () => { toast('Back to the standard message'); setEdit(null); } });
  return (
    <>
      <PageHeader title="Messages" about="Choose how each message is sent and what it says."><Scope value={scope} onChange={setScope} /></PageHeader>
      <Load query={query}>{(d) => (
        <>
          {(() => {
            const all = d.events.filter((e) => !q || `${e.label} ${e.body}`.toLowerCase().includes(q)); const pages = Math.max(Math.ceil(all.length / PAGE_SIZE), 1); const page = Math.min(Number(p.page) || 1, pages); const rows = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE); const editable = can('notifications', 'edit');
            return (<>
              <div className="mb-4"><SearchBox value={p.q ?? ''} onChange={(v) => set({ q: v })} placeholder="Search messages" /></div>
              {!all.length ? <Card flush><Empty title="No messages match">Try a different word.</Empty></Card> : <>
                <ul className="grid gap-3 sm:hidden">{rows.map((e) => (
                  <li key={e.key}><div role={editable ? 'button' : undefined} tabIndex={editable ? 0 : undefined} onClick={editable ? () => setEdit(e) : undefined} onKeyDown={editable ? (k) => k.key === 'Enter' && setEdit(e) : undefined} className={cx('rounded-2xl border border-line bg-surface p-4 shadow-low', editable && 'press cursor-pointer active:bg-sunken')}>
                    <div className="flex items-start gap-2"><p className="min-w-0 flex-1 font-semibold">{e.label}</p>{e.urgent && <Badge tone="bad">Urgent</Badge>}{e.custom && <Badge>Changed</Badge>}{editable && <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-sunken text-soft"><Pencil className="size-4" /></span>}</div>
                    <p className="mt-2.5 rounded-2xl rounded-tl-md bg-sunken px-3.5 py-2.5 text-sm leading-relaxed"><Template text={e.body} /></p>
                    <div className="mt-3 flex flex-wrap gap-1.5">{e.channels.map((c) => { const I = CHANNEL_ICON[c] ?? Bell; return <span key={c} className="inline-flex h-7 items-center gap-1.5 rounded-full border border-line px-2.5 text-xs font-medium text-soft"><I className="size-3.5" aria-hidden />{CHANNEL[c] ?? c}</span>; })}</div>
                  </div></li>
                ))}</ul>
                <Card flush className="max-sm:hidden"><PlainTable rows={rows.map((e) => ({ id: e.key, ...e }))} columns={[{ key: 'label', label: 'When', show: (e) => <span className="font-medium">{e.label}{e.urgent && <Badge tone="bad" className="ml-2">Urgent</Badge>}</span> }, { key: 'body', label: 'Message', show: (e) => <span className="line-clamp-2 max-w-lg text-soft">{e.body}</span> }, { key: 'channels', label: 'Sent by', show: (e) => e.channels.map((c) => CHANNEL[c] ?? c).join(', ') }, ...(can('notifications', 'edit') ? [{ key: 'go', label: '', right: true, show: (e) => <Button small onClick={() => setEdit(e)}>Change</Button> }] : [])]} /><Pager page={page} size={PAGE_SIZE} total={all.length} onPage={(n) => set({ page: n })} /></Card>
                {all.length > PAGE_SIZE && <div className="mt-3 rounded-2xl border border-line bg-surface shadow-low sm:hidden [&>nav]:border-0"><Pager page={page} size={PAGE_SIZE} total={all.length} onPage={(n) => set({ page: n })} /></div>}
              </>}
            </>);
          })()}
          {edit && <FormDialog editing title={edit.label} onClose={() => setEdit(null)} initial={edit} submit="Save message" onSubmit={(v) => save.mutateAsync(v)} fields={{ channels: f.multi('Send by', d.channels.map((c) => ({ value: c, label: CHANNEL[c] ?? c }))), title: f.text('Title', { required: true, max: 200 }), body: f.textarea('Message', { required: true, max: 1000, help: edit.fields.length ? `You can use ${edit.fields.join(', ')}` : undefined }) }}><Button small kind="ghost" icon={RotateCcw} className="mb-3 -ml-3" onClick={() => reset.mutate()}>Use the standard message</Button></FormDialog>}
        </>
      )}</Load>
    </>
  );
}

const dayName = (v) => { const d = isoDay(v); const t = today(); return d === t ? 'Today' : d === addDays(t, -1) ? 'Yesterday' : date(v); };
/** Phones: sent messages as a feed grouped by day. */
function OutboxFeed({ rows, onOpen }) {
  if (!rows.length) return <Card flush><Empty title="No messages yet" /></Card>;
  const days = []; for (const m of rows) { const k = dayName(m.at); const last = days.at(-1); if (last?.[0] === k) last[1].push(m); else days.push([k, [m]]); }
  return days.map(([k, list]) => (
    <section key={k} className="mb-4">
      <h2 className="mb-2 px-1 text-xs font-semibold tracking-wide text-faint uppercase">{k}</h2>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-low">{list.map((m) => { const I = CHANNEL_ICON[m.channel] ?? Bell; return (
        <li key={m.id}><button type="button" onClick={() => onOpen(m)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-sunken">
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-wash text-brand-text"><I className="size-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2"><span className="truncate font-semibold">{m.title}</span><span className="num shrink-0 text-xs text-faint">{time(m.at)}</span></span>
            <span className="mt-0.5 flex items-center justify-between gap-2"><span className="min-w-0 truncate text-sm text-soft">{CHANNEL[m.channel] ?? m.channel} · {String(m.recipient ?? '').replace(/^user:(\d+)$/, 'User #$1')}</span><Status value={m.status} /></span>
          </span>
        </button></li>
      ); })}</ul>
    </section>
  ));
}

export function Outbox() {
  const [p, set] = useFilters(); const query = useApi(`/outbox?page=${p.page ?? 1}&size=${PAGE_SIZE}&channel=${p.channel ?? ''}`); const [row, setRow] = useState(null); const { me } = useSession();
  return (
    <>
      <PageHeader title="Delivery log" about="Every message the system has sent or is about to send."><select aria-label="Channel" className="input w-auto" value={p.channel ?? ''} onChange={(e) => set({ channel: e.target.value })}><option value="">All channels</option>{Object.entries(CHANNEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></PageHeader>
      {me.test_mode && <Note className="mb-4" title="Test mode">No SMS, email or WhatsApp provider is connected yet, so messages are recorded here instead of being delivered.</Note>}
      <Load query={query}>{(d) => <><div className="sm:hidden"><OutboxFeed rows={d.rows} onOpen={setRow} />{d.total > d.size && <div className="rounded-2xl border border-line bg-surface shadow-low [&>nav]:border-0"><Pager page={Number(p.page ?? 1)} size={d.size} total={d.total} onPage={(page) => set({ page })} /></div>}</div><Card flush className="max-sm:hidden"><PlainTable empty="No messages yet" rows={d.rows} columns={[{ key: 'at', label: 'Time', show: (m) => <span className="whitespace-nowrap">{dateTime(m.at)}</span> }, { key: 'channel', label: 'Channel', show: (m) => CHANNEL[m.channel] ?? m.channel }, { key: 'recipient', label: 'To' }, { key: 'title', label: 'Message', show: (m) => <span className="line-clamp-1 max-w-md">{m.title}</span> }, { key: 'status', label: 'Status', show: (m) => <Status value={m.status} /> }, { key: 'go', label: '', right: true, show: (m) => <Button small onClick={() => setRow(m)}>Read</Button> }]} /><Pager page={Number(p.page ?? 1)} size={d.size} total={d.total} onPage={(page) => set({ page })} /></Card></>}</Load>
      {row && <Dialog title={row.title} sub={`${CHANNEL[row.channel]} to ${row.recipient}, ${humanize(row.event).toLowerCase()}`} onClose={() => setRow(null)}><p className="whitespace-pre-wrap">{row.body}</p>{row.error && <Note tone="bad" className="mt-4">{row.error}</Note>}</Dialog>}
    </>
  );
}

const CODE = f.text('6-digit code', { required: true, pattern: '^\\d{6}$', patternHint: 'must be 6 digits', max: 6 });
export function Account() {
  const { me, signOut } = useSession(); const [setup, setSetup] = useState(null); const [photoOpen, setPhotoOpen] = useState(false); const [nameOpen, setNameOpen] = useState(false); const on = me.user.two_factor; const password = ['staff', 'platform'].includes(me.portal);
  const start = useAct(() => api.post('/me/2fa/setup', {}), { onDone: setSetup });
  const finish = async (code, value) => { await api.post('/me/2fa', { code, on: value }); setSetup(null); toast(value ? 'Two-factor sign-in is on' : 'Two-factor sign-in is off'); refresh(); };
  return (
    <div className="max-w-2xl space-y-5">
      <PageHeader title="Account and security" />
      {password && <Card><div className="flex items-center gap-4"><Face name={me.user.name} photo={me.user.photo} className="size-16 bg-brand-wash text-xl text-brand-text" /><div className="min-w-0 flex-1"><p className="font-semibold">Profile photo</p><p className="text-sm text-soft">{me.user.photo ? 'Your team sees this photo in the app.' : 'Add a photo so your team can recognise you.'}</p></div><Button icon={Camera} onClick={() => setPhotoOpen(true)}>{me.user.photo ? 'Change' : 'Add photo'}</Button></div></Card>}
      {photoOpen && <PhotoDialog onClose={() => setPhotoOpen(false)} />}
      {nameOpen && <FormDialog title="Change your name" fields={{ name: f.text('Your name', { required: true, min: 2, max: 80 }) }} initial={{ name: me.user.name }} submit="Save" onClose={() => setNameOpen(false)} onSubmit={async (d) => { await api.put('/me/name', d); setNameOpen(false); toast('Name updated'); refresh(); }} />}
      <Card title="Your details" action={password && !me.support ? <Button small icon={Pencil} onClick={() => setNameOpen(true)}>Edit name</Button> : null}><dl className="grid gap-4 sm:grid-cols-2">{[['Name', me.user.name], ['Role', me.role || humanize(me.portal)], ['Email', me.user.email], ['Mobile', me.user.phone]].filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-sm text-soft">{k}</dt><dd>{v}</dd></div>)}</dl></Card>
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
