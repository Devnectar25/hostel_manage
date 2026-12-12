// Screens for the company that runs the software.
import { useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { f } from '../../../shared/fields.js';
import { FormDialog } from '../components/Form.jsx';
import { ResourceList } from '../components/ResourceList.jsx';
import { AccountMenu, Brand } from '../components/Shell.jsx';
import { Button, Card, Load, PageHeader, PlainTable, Stat, Stats, Status } from '../components/ui.jsx';
import { api, useApi } from '../lib/api.js';
import { dateTime, humanize, number } from '../lib/format.js';
import { Account } from './Setup.jsx';

function Overview() {
  const query = useApi('/platform/summary'); const vendors = useApi('/r/vendors?size=100&f_status=active'); const [support, setSupport] = useState(null);
  return (
    <>
      <PageHeader title="Customers" about="Each customer’s data is kept separate. Open support access only when they ask for help." />
      <Load query={query}>{(s) => <Stats><Stat label="Active customers" value={number(s.vendors)} /><Stat label="Facilities" value={number(s.facilities)} /><Stat label="Beds" value={number(s.beds)} /><Stat label="Residents" value={number(s.residents)} /></Stats>}</Load>
      <ResourceList resource="vendors" createLabel="New customer" />
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Support access" flush><PlainTable rows={vendors.data?.rows ?? []} columns={[{ key: 'name', label: 'Customer' }, { key: 'contact_name', label: 'Contact' }, { key: 'go', label: '', right: true, show: (v) => <Button small onClick={() => setSupport(v)}>Open</Button> }]} /></Card>
        {query.data && <Card title="Background jobs" flush><PlainTable empty="No job has run yet" rows={query.data.jobs.map((j) => ({ id: j.job, ...j }))} columns={[{ key: 'job', label: 'Job', show: (j) => humanize(j.job) }, { key: 'at', label: 'Last run', show: (j) => dateTime(j.last_run) }, { key: 'error', label: 'Result', show: (j) => <Status value={j.last_error ? 'failed' : 'ok'} text={j.last_error ?? 'OK'} /> }]} /></Card>}
      </div>
      {support && <FormDialog title={`Open ${support.name}?`} sub="You will see their data as an administrator. This is written to their audit log." fields={{ reason: f.textarea('Reason', { required: true, min: 5, help: 'For example, the ticket number' }) }} submit="Open support access" onClose={() => setSupport(null)} onSubmit={async (d) => { await api.post(`/platform/support/${support.id}`, d); window.location.assign('/'); }} />}
    </>
  );
}

export function Platform() {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-[env(safe-area-inset-top)] z-20 flex h-16 items-center justify-between border-b border-line bg-surface px-4 lg:px-8"><Link to="/"><Brand /></Link><AccountMenu /></header>
      <main className="mx-auto max-w-[80rem] px-4 py-6 lg:px-8"><Routes><Route path="/account" element={<Account />} /><Route path="/r/vendors/:id" element={<Overview />} /><Route path="*" element={<Overview />} /></Routes></main>
    </div>
  );
}
