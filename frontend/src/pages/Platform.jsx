// Console for the company that runs the software: customers, subscription plans, its own team and support access.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Activity, BadgeIndianRupee, Building2, Check, Crown, KeyRound, LayoutDashboard, LifeBuoy, Pencil, Plus, Search, ServerCog, ShieldCheck, Trash2, UserRound, Users, X } from 'lucide-react';
import { f } from '../../../shared/fields.js';
import { FormDialog } from '../components/Form.jsx';
import { CreateDialog, EditDialog, RecordDrawer } from '../components/Record.jsx';
import { ResourceList } from '../components/ResourceList.jsx';
import { AccountMenu, Brand } from '../components/Shell.jsx';
import { SideNav } from '../components/SideNav.jsx';
import { Badge, Button, Card, Confirm, Empty, Load, Menu, MenuItem, Note, PageHeader, Pager, PlainTable, Stat, Stats, Status, cx } from '../components/ui.jsx';
import { api, useAct, useApi } from '../lib/api.js';
import { date, dateTime, humanize, money, number, plural } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';
import { Account } from './Setup.jsx';

/** Pages of the console. `cap` is the team permission needed to see the page. */
const PAGES = [
  { group: 'Business', to: '/', label: 'Overview', icon: LayoutDashboard, cap: 'customers' },
  { group: 'Business', to: '/r/vendors', label: 'Customers', icon: Building2, cap: 'customers' },
  { group: 'Business', to: '/plans', label: 'Subscription plans', icon: BadgeIndianRupee, cap: 'plans' },
  { group: 'Help customers', to: '/support', label: 'Support access', icon: LifeBuoy, cap: 'support' },
  { group: 'Your company', to: '/team', label: 'Team and sub-admins', icon: Users, cap: 'team' },
  { group: 'Your company', to: '/activity', label: 'Activity', icon: Activity, cap: 'activity' },
  { group: 'Your company', to: '/system', label: 'System health', icon: ServerCog, cap: 'system' },
  { group: 'You', to: '/account', label: 'My account', icon: UserRound },
];

const usePlatform = () => { const { me } = useSession(); const can = new Set(me.platform?.can ?? []); return { me, can: (cap) => !cap || can.has(cap) }; };
const perMonth = (paise) => (paise ? `${money(paise, { round: true })}/month` : 'Free');

/* ---------- overview ---------- */

function Overview() {
  const { can } = usePlatform(); const query = useApi('/platform/summary');
  return (
    <>
      <PageHeader title="Overview" about="How the business is doing across every customer." />
      <Load query={query}>{(s) => (
        <>
          <Stats>
            <Stat label="Active customers" value={number(s.vendors)} note={s.suspended ? `${number(s.suspended)} suspended` : undefined} to="/r/vendors" />
            <Stat label="Monthly revenue" value={money(s.mrr, { round: true })} note="From paid-up customers" tone="good" />
            <Stat label="New in 30 days" value={number(s.newThisMonth)} />
            <Stat label="Facilities" value={number(s.facilities)} />
            <Stat label="Beds" value={number(s.beds)} />
            <Stat label="Residents" value={number(s.residents)} />
          </Stats>
          <div className="grid gap-5 lg:grid-cols-2">
            <Card title="Customers by plan" action={can('plans') && <Button small as={Link} to="/plans">Manage plans</Button>} flush>
              <PlainTable empty="No plans yet" rows={s.plans} columns={[
                { key: 'name', label: 'Plan', show: (p) => <span className="flex items-center gap-2 font-medium">{p.name}{p.status === 'archived' && <Status value="archived" />}</span> },
                { key: 'price', label: 'Price', show: (p) => perMonth(p.price_monthly) },
                { key: 'active', label: 'Customers', right: true, show: (p) => <span className="num">{number(p.active)}{p.customers > p.active && <span className="text-faint"> / {number(p.customers)}</span>}</span> },
              ]} />
            </Card>
            <Card title="Subscriptions ending in 30 days" flush>
              <PlainTable empty="No subscription ends in the next 30 days" rows={s.ending} columns={[
                { key: 'name', label: 'Customer', show: (v) => <Link className="font-medium text-brand-text hover:underline" to={`/r/vendors/${v.id}`}>{v.name}</Link> },
                { key: 'plan', label: 'Plan', show: (v) => v.plan ?? '–' },
                { key: 'until', label: 'Ends', right: true, show: (v) => <span className={cx(v.subscription_until < new Date().toISOString().slice(0, 10) && 'font-semibold text-bad')}>{date(v.subscription_until)}</span> },
              ]} />
            </Card>
          </div>
        </>
      )}</Load>
    </>
  );
}

/* ---------- customers ---------- */

const Customers = () => (
  <>
    <PageHeader title="Customers" about="Each customer’s data is kept separate. Change a customer’s plan, limits or renewal date here, or suspend their account." />
    <ResourceList resource="vendors" createLabel="New customer" />
  </>
);

/* ---------- subscription plans ---------- */

function PlanCard({ plan, labels, onEdit, onOpen }) {
  const features = plan.modules ?? [];
  return (
    <article className={cx('relative flex flex-col rounded-2xl border bg-surface p-5 shadow-low', plan.highlight ? 'border-brand ring-2 ring-brand/25' : 'border-line', plan.status === 'archived' && 'opacity-70')}>
      {plan.highlight && <span className="absolute -top-3 left-5 inline-flex items-center gap-1 rounded-full bg-brand px-2.5 py-0.5 text-xs font-semibold text-on-brand"><Crown className="size-3.5" aria-hidden />Recommended</span>}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><h3 className="text-lg font-semibold">{plan.name}</h3><p className="text-sm text-faint">Code: {plan.code}</p></div>
        {plan.status === 'archived' ? <Status value="archived" /> : <Status value="active" />}
      </div>
      <p className="mt-3"><span className="num text-3xl font-bold tracking-tight">{plan.price_monthly ? money(plan.price_monthly, { round: true }) : 'Free'}</span>{plan.price_monthly > 0 && <span className="text-soft"> / month</span>}</p>
      {plan.price_yearly > 0 && <p className="text-sm text-soft">or {money(plan.price_yearly, { round: true })} a year</p>}
      {plan.description && <p className="mt-2 text-[15px] text-soft">{plan.description}</p>}
      <ul className="mt-4 mb-5 grid gap-1.5 text-[15px]">
        <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-good" aria-hidden />{plan.max_facilities ? `Up to ${plural(plan.max_facilities, 'facility', 'facilities')}` : 'Any number of facilities'}</li>
        {plan.trial_days > 0 && <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-good" aria-hidden />{plural(plan.trial_days, 'day')} free for new customers</li>}
        <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-good" aria-hidden />{features.length === Object.keys(labels).length ? 'Every feature' : `${plural(features.length, 'extra feature')} on top of the basics`}</li>
      </ul>
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-4">
        <span className="text-sm text-soft">{plural(plan.customers ?? 0, 'customer')}</span>
        <span className="flex gap-2">{onEdit && <Button small icon={Pencil} onClick={onEdit}>Edit</Button>}<Button small onClick={onOpen}>Details</Button></span>
      </div>
    </article>
  );
}

function Plans() {
  const { meta } = useSession(); const m = meta.plans; const query = useApi('/r/plans?size=100&sort=position');
  const [dialog, setDialog] = useState(null);
  const labels = useMemo(() => Object.fromEntries((m?.fields.modules?.options ?? []).map((o) => (typeof o === 'object' ? [o.value, o.label] : [o, humanize(o)]))), [m]);
  if (!m) return <Empty title="Plans are not available to you" />;
  const rows = query.data?.rows ?? [];
  return (
    <>
      <PageHeader title="Subscription plans" about="What customers pay and which features they get. Changing a plan’s features applies to every customer on it straight away.">
        {m.can.create && <Button kind="primary" icon={Plus} onClick={() => setDialog({ create: true })}>New plan</Button>}
      </PageHeader>
      <Note className="mb-5" tone="plain">Every plan includes the basics: facilities, rooms and beds, residents, staff and roles, notifications and the audit log. A customer’s own facility limit, set on the customer, overrides the plan’s limit.</Note>
      <Load query={query}>{() => (rows.length
        ? <div className="grid gap-5 pt-3 sm:grid-cols-2 xl:grid-cols-3">{rows.map((p) => <PlanCard key={p.id} plan={p} labels={labels} onEdit={m.can.edit ? () => setDialog({ edit: p }) : null} onOpen={() => setDialog({ open: p.id })} />)}</div>
        : <Empty icon={BadgeIndianRupee} title="No plans yet" action={m.can.create && <Button kind="primary" icon={Plus} onClick={() => setDialog({ create: true })}>New plan</Button>}>Create the plans customers can choose from.</Empty>)}</Load>
      {rows.length > 0 && Object.keys(labels).length > 0 && (
        <Card title="Compare features" className="mt-6" flush>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[15px]">
              <thead><tr className="border-b border-line bg-sunken/50 text-sm text-soft"><th scope="col" className="px-4 py-2.5 font-medium">Feature</th>{rows.map((p) => <th key={p.id} scope="col" className="px-3 py-2.5 text-center font-medium">{p.name}</th>)}</tr></thead>
              <tbody>{Object.entries(labels).map(([k, l]) => (
                <tr key={k} className="border-b border-line last:border-0">
                  <th scope="row" className="px-4 py-2 font-normal">{l}</th>
                  {rows.map((p) => <td key={p.id} className="px-3 py-2 text-center">{(p.modules ?? []).includes(k) ? <Check className="inline size-5 text-good" aria-label="Included" /> : <X className="inline size-4 text-faint" aria-label="Not included" />}</td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
      )}
      {dialog?.create && <CreateDialog resource="plans" onClose={() => setDialog(null)} />}
      {dialog?.edit && <EditDialog resource="plans" row={dialog.edit} onClose={() => setDialog(null)} />}
      {dialog?.open && <RecordDrawer resource="plans" id={dialog.open} onClose={() => setDialog(null)} />}
    </>
  );
}

/* ---------- support access ---------- */

function Support() {
  const vendors = useApi('/r/vendors?size=100&f_status=active&sort=name'); const [support, setSupport] = useState(null); const [q, setQ] = useState('');
  const rows = (vendors.data?.rows ?? []).filter((v) => !q || `${v.name} ${v.contact_name ?? ''} ${v.email ?? ''} ${v.phone ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageHeader title="Support access" about="See a customer’s screens as their administrator when they ask for help. Every opening is written to their audit log with your reason." />
      <label className="relative mb-4 block max-w-md"><span className="sr-only">Search customers</span><Search className="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-faint" aria-hidden /><input className="input pl-10" placeholder="Search by name, contact, email or phone" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <Card flush>
        <Load query={vendors}>{() => <PlainTable paged empty={q ? 'No customer matches your search' : 'No active customer'} rows={rows} columns={[
          { key: 'name', label: 'Customer', show: (v) => <span className="font-medium">{v.name}</span> },
          { key: 'contact_name', label: 'Contact', show: (v) => v.contact_name ?? '–' },
          { key: 'plan', label: 'Plan', show: (v) => v.plan_id__label ?? v.plan ?? '–' },
          { key: 'go', label: '', right: true, show: (v) => <Button small icon={KeyRound} onClick={() => setSupport(v)}>Open</Button> },
        ]} />}</Load>
      </Card>
      {support && <FormDialog title={`Open ${support.name}?`} sub="You will see their data as an administrator. This is written to their audit log." fields={{ reason: f.textarea('Reason', { required: true, min: 5, help: 'For example, the ticket number' }) }} submit="Open support access" onClose={() => setSupport(null)} onSubmit={async (d) => { await api.post(`/platform/support/${support.id}`, d); window.location.assign('/'); }} />}
    </>
  );
}

/* ---------- team and sub-admins ---------- */

const ROLE_TONE = { owner: 'bad', manager: 'info', billing: 'good', support: 'warn', viewer: 'plain' };
const CAP_LABELS = [['customers', 'See customers'], ['customers.edit', 'Change customers'], ['plans', 'See plans'], ['plans.edit', 'Change plans'], ['support', 'Support access'], ['activity', 'See activity'], ['system', 'System health'], ['team', 'Manage the team']];

function Team() {
  const { me } = usePlatform(); const team = useApi('/platform/team'); const roles = useApi('/platform/roles');
  const [dialog, setDialog] = useState(null);
  const options = (roles.data ?? []).map((r) => ({ value: r.value, label: r.label }));
  const add = useAct((d) => api.post('/platform/team', d), { onDone: () => setDialog(null) });
  const change = useAct(({ id, ...d }) => api.patch(`/platform/team/${id}`, d), { onDone: () => setDialog(null) });
  return (
    <>
      <PageHeader title="Team and sub-admins" about="People from your company who can sign in to this console. Give each the smallest role that lets them do their job.">
        <Button kind="primary" icon={Plus} onClick={() => setDialog({ add: true })}>Add a team member</Button>
      </PageHeader>
      <Card flush>
        <Load query={team}>{(rows) => <PlainTable rows={rows} columns={[
          { key: 'name', label: 'Name', show: (u) => <span><span className="font-medium">{u.name}</span>{u.id === me.user.id && <span className="text-faint"> (you)</span>}<span className="block text-sm text-soft">{u.email}</span></span> },
          { key: 'role', label: 'Role', show: (u) => <Badge tone={ROLE_TONE[u.role]}>{u.role_label}</Badge> },
          { key: 'status', label: 'Login', show: (u) => <Status value={u.status} text={u.status === 'active' ? 'Can sign in' : 'Turned off'} /> },
          { key: 'totp', label: 'Two-step', show: (u) => (u.totp_on ? <span className="inline-flex items-center gap-1 text-good"><ShieldCheck className="size-4" aria-hidden />On</span> : <span className="text-faint">Off</span>) },
          { key: 'last', label: 'Last sign-in', show: (u) => (u.last_login ? dateTime(u.last_login) : 'Never') },
          { key: 'go', label: '', right: true, show: (u) => (
            <Menu label={`Change ${u.name}`} button={(p) => <Button small {...p}>Change</Button>}>
              <MenuItem icon={Pencil} onClick={() => setDialog({ edit: u })}>Name and role</MenuItem>
              <MenuItem icon={KeyRound} onClick={() => setDialog({ password: u })}>Set a new password</MenuItem>
              {u.id !== me.user.id && (u.status === 'active'
                ? <MenuItem icon={Trash2} onClick={() => setDialog({ off: u })}>Turn off their login</MenuItem>
                : <MenuItem icon={Check} onClick={() => change.mutate({ id: u.id, status: 'active' })}>Turn their login back on</MenuItem>)}
            </Menu>
          ) },
        ]} />}</Load>
      </Card>

      <Card title="What each role can do" className="mt-6" flush>
        <Load query={roles}>{(list) => (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[15px]">
              <thead><tr className="border-b border-line bg-sunken/50 text-sm text-soft"><th scope="col" className="px-4 py-2.5 font-medium">Role</th>{CAP_LABELS.map(([k, l]) => <th key={k} scope="col" className="px-2 py-2.5 text-center font-medium">{l}</th>)}</tr></thead>
              <tbody>{list.map((r) => (
                <tr key={r.value} className="border-b border-line last:border-0">
                  <th scope="row" className="px-4 py-2.5 font-normal"><Badge tone={ROLE_TONE[r.value]}>{r.label}</Badge><span className="mt-1 block text-sm text-soft">{r.about}</span></th>
                  {CAP_LABELS.map(([k]) => <td key={k} className="px-2 py-2 text-center">{r.can.includes(k) ? <Check className="inline size-5 text-good" aria-label="Yes" /> : <X className="inline size-4 text-faint" aria-label="No" />}</td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}</Load>
      </Card>

      {dialog?.add && <FormDialog title="Add a team member" sub="They sign in at the normal sign-in page with this email and password, and should change the password after their first sign-in." submit="Add team member" onClose={() => setDialog(null)} onSubmit={(d) => add.mutateAsync(d)} fields={{
        name: f.text('Name', { required: true }), email: f.email('Email', { required: true }), phone: f.phone('Mobile'),
        role: f.select('Role', options, { required: true, help: 'See the table below for what each role can do' }),
        password: f.password('Temporary password', { required: true, help: 'At least 8 characters. Share it with them privately.' }),
      }} initial={{ role: 'support' }} />}
      {dialog?.edit && <FormDialog title={`Change ${dialog.edit.name}`} sub={dialog.edit.id === me.user.id ? 'You cannot change your own role.' : 'A new role signs them out, so it applies straight away.'} submit="Save changes" onClose={() => setDialog(null)} onSubmit={(d) => change.mutateAsync({ id: dialog.edit.id, ...d })} fields={{
        name: f.text('Name', { required: true }), ...(dialog.edit.id === me.user.id ? {} : { role: f.select('Role', options, { required: true }) }),
      }} initial={{ name: dialog.edit.name, role: dialog.edit.role }} />}
      {dialog?.password && <FormDialog title={`New password for ${dialog.password.name}`} sub="They are signed out everywhere and must use the new password." submit="Set password" onClose={() => setDialog(null)} onSubmit={(d) => change.mutateAsync({ id: dialog.password.id, password: d.password })} fields={{ password: f.password('New password', { required: true, help: 'At least 8 characters' }) }} />}
      {dialog?.off && <Confirm danger title={`Turn off ${dialog.off.name}’s login?`} text="They are signed out straight away and cannot sign in until you turn it back on. Their past actions stay in the activity log." confirm="Turn off" busy={change.isPending} onClose={() => setDialog(null)} onConfirm={() => change.mutate({ id: dialog.off.id, status: 'inactive' })} />}
    </>
  );
}

/* ---------- activity ---------- */

function ActivityLog() {
  const [page, setPage] = useState(1); const query = useApi(`/platform/activity?page=${page}&size=25`);
  return (
    <>
      <PageHeader title="Activity" about="What your team did: customers and plans changed, support access opened and team changes." />
      <Card flush>
        <Load query={query}>{(d) => (
          <>
            <PlainTable empty="Nothing has been done yet" rows={d.rows} columns={[
              { key: 'at', label: 'When', show: (a) => <span className="whitespace-nowrap">{dateTime(a.at)}</span> },
              { key: 'user_name', label: 'Who' },
              { key: 'action', label: 'What', show: (a) => <span className="font-medium">{humanize(a.action)}</span> },
              { key: 'entity', label: 'On', show: (a) => (a.vendor ? a.vendor : `${humanize(a.entity ?? '')}${a.entity_id ? ` #${a.entity_id}` : ''}`) },
            ]} />
            <div className="px-4 pb-3"><Pager page={page} size={d.size} total={d.total} onPage={setPage} /></div>
          </>
        )}</Load>
      </Card>
    </>
  );
}

/* ---------- system ---------- */

function System() {
  const query = useApi('/platform/summary');
  return (
    <>
      <PageHeader title="System health" about="Scheduled jobs that send reminders, raise invoices and clean up old data." />
      <Card title="Background jobs" flush>
        <Load query={query}>{(s) => <PlainTable empty="No job has run yet" rows={(s.jobs ?? []).map((j) => ({ id: j.job, ...j }))} columns={[
          { key: 'job', label: 'Job', show: (j) => humanize(j.job) },
          { key: 'at', label: 'Last run', show: (j) => dateTime(j.last_run) },
          { key: 'error', label: 'Result', show: (j) => <Status value={j.last_error ? 'failed' : 'ok'} text={j.last_error ?? 'OK'} /> },
        ]} />}</Load>
      </Card>
    </>
  );
}

/* ---------- frame ---------- */

function MobileNav({ pages }) {
  const { pathname } = useLocation(); const ref = useRef(null);
  // Keeps the open page's tab in view on narrow screens.
  useEffect(() => { ref.current?.querySelector('[aria-current=page]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [pathname]);
  return (
    <nav ref={ref} aria-label="Console" className="no-print -mx-4 mb-5 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:hidden">
      {pages.map((p) => <NavLink key={p.to} to={p.to} end={p.to === '/'} className={({ isActive }) => cx('flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium', isActive ? 'border-brand bg-brand-wash text-brand-text' : 'border-line bg-surface text-soft')}><p.icon className="size-4" aria-hidden />{p.label}</NavLink>)}
    </nav>
  );
}

const guard = (ok, el) => (ok ? el : <Navigate to="/" replace />);

export function Platform() {
  const { me, can } = usePlatform(); const { pathname } = useLocation();
  const pages = PAGES.filter((p) => can(p.cap));
  const on = (to) => (to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`));
  const groups = [...new Set(pages.map((p) => p.group))].map((title) => ({ title, items: pages.filter((p) => p.group === title).map((p) => ({ to: p.to, label: p.label, icon: p.icon, on: on(p.to) })) }));
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand">Skip to content</a>
      <aside className="no-print rail sticky top-0 hidden h-dvh flex-col border-r border-side-line bg-side text-side-ink lg:flex">
        <Link to="/" className="mx-3 mb-2 flex h-16 shrink-0 items-center border-b border-side-line px-2"><Brand /></Link>
        <SideNav groups={groups} />
        <p className="mx-3 mb-3 rounded-xl border border-side-line px-3 py-2 text-sm"><span className="block text-xs text-faint">Signed in as</span><span className="font-semibold">{me.platform?.label ?? 'Super admin'}</span></p>
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="no-print sticky top-(--sat) z-20 flex h-16 items-center gap-3 border-b border-line bg-surface px-4 lg:px-8">
          <Link to="/" className="lg:hidden"><Brand small /></Link>
          <span className="flex-1" />
          <Badge tone={ROLE_TONE[me.platform?.role] ?? 'info'} className="max-sm:hidden">{me.platform?.label ?? 'Super admin'}</Badge>
          <AccountMenu />
        </header>
        <main id="main" className="mx-auto w-full max-w-[90rem] flex-1 px-4 py-6 lg:px-8">
          <MobileNav pages={pages} />
          <div key={pathname.replace(/\/\d+$/, '')} className="page-in">
            <Routes>
              <Route path="/" element={<Overview />} />
              <Route path="/r/vendors" element={<Customers />} />
              <Route path="/r/vendors/:id" element={<Customers />} />
              <Route path="/plans" element={guard(can('plans'), <Plans />)} />
              <Route path="/support" element={guard(can('support'), <Support />)} />
              <Route path="/team" element={guard(can('team'), <Team />)} />
              <Route path="/activity" element={guard(can('activity'), <ActivityLog />)} />
              <Route path="/system" element={guard(can('system'), <System />)} />
              <Route path="/account" element={<Account />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </main>
      </div>
    </div>
  );
}
