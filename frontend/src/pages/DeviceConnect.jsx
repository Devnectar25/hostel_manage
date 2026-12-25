// Connecting the face and fingerprint device from the app, then starting a roll call for it.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarCheck, MonitorSmartphone, Pencil, Plug, ScanFace, Search, Unplug } from 'lucide-react';
import { CreateDialog } from '../components/Record.jsx';
import { Avatar, Badge, Button, Card, Empty, IconTile, Load, Note, PageHeader } from '../components/ui.jsx';
import { api, useAct, useApi } from '../lib/api.js';
import { time } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';

/** Several roll calls can be held in a day when their names differ, so a new one is named after the time it starts. */
const startingNow = () => { const d = new Date(); return { name: `Roll call ${time(d)}`, time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }; };

const STATE = {
  off: ['plain', 'Not connected', 'Choose a device below when you want to take attendance.'],
  connecting: ['info', 'Connecting', 'This can take up to half a minute.'],
  connected: ['good', 'Connected', 'Residents can scan at the device now.'],
  unreachable: ['bad', 'Device not found', 'Still trying every few seconds.'],
};

/** Devices on this computer's network. Searches when shown and again whenever the connection is lost. */
function Nearby({ d, connect }) {
  const find = useAct(() => api.post('/device-bridge/find', {}), { quiet: true }); const idle = ['off', 'unreachable'].includes(d.state);
  useEffect(() => { if (idle) find.mutate(); }, [idle]);
  const live = d.state === 'connected'; const found = live ? [{ address: d.address, model: null }] : find.data?.found ?? [];
  return (
    <Card title="Nearby devices" flush action={!live && <Button small icon={Search} busy={find.isPending} onClick={() => find.mutate()}>{find.isPending ? 'Searching' : 'Search again'}</Button>}>
      <div role="status">
        {found.length > 0 ? <ul className="mt-2 divide-y divide-line">{found.map((x) => {
          const saved = x.address === d.address; const joining = saved && d.state === 'connecting';
          return (
            <li key={x.address} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <IconTile icon={ScanFace} tone={live ? 'good' : 'brand'} />
              <span className="min-w-0 flex-1 basis-40"><span className="block truncate font-medium">{x.model ? `Face device ${x.model}` : 'Face device'}</span><span className="num block text-sm text-soft">{x.address}{saved && !live ? ', used last time' : ''}</span></span>
              {live ? <Badge tone="good">Connected</Badge> : <Button small kind="primary" icon={Plug} aria-label={`Connect to ${x.address}`} busy={joining || (connect.isPending && connect.variables === x.address)} onClick={() => connect.mutate(x.address)}>{joining ? 'Connecting' : 'Connect'}</Button>}
            </li>
          );
        })}</ul>
          : find.isPending || find.isIdle ? <p className="px-5 py-6 text-soft">Looking for devices on this network.</p>
            : find.isError ? <p className="px-5 py-6 text-bad">{find.error.message}</p>
              : <Empty icon={ScanFace} title="No devices found nearby">Check that the device is switched on and on the same Wi-Fi as this computer, then search again.</Empty>}
      </div>
    </Card>
  );
}

function Connection({ d }) {
  const [address, setAddress] = useState(null); const [error, setError] = useState(''); const editing = address !== null; const done = () => { setAddress(null); setError(''); };
  const connect = useAct((to) => api.post('/device-bridge/connect', to ? { address: to } : {}), { onDone: done }); const off = useAct(() => api.post('/device-bridge/disconnect', {}));
  const go = (e) => { e.preventDefault(); setError(''); if (!address.trim()) { setError('Enter the address shown on the device'); return; } connect.mutate(address, { onError: (x) => setError(x.fields?.address ?? '') }); };
  const [tone, title, about] = STATE[d.state];
  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center gap-4">
          <IconTile icon={ScanFace} tone={tone} large />
          <div className="min-w-0 flex-1 basis-52" role="status"><h2 className="text-lg">{title}</h2><p className="text-soft">{about}</p></div>
          {d.state !== 'off' && <Button icon={Unplug} busy={off.isPending} onClick={() => off.mutate()}>Disconnect</Button>}
        </div>
        {d.problem && <Note tone="bad" className="mt-4">{d.problem}</Note>}
        {d.state === 'unreachable' && <Note tone="warn" className="mt-4">The device did not answer at {d.address}. Its address may have changed. Choose it under Nearby devices.</Note>}
        <form onSubmit={go} className="mt-4 border-t border-line pt-4">
          {editing ? (
            <>
              <label htmlFor="device-address" className="mb-1 block text-sm font-medium">Device address</label>
              <div className="flex flex-wrap gap-2">
                <input id="device-address" className="input num w-full sm:w-56" inputMode="decimal" autoComplete="off" autoFocus value={address} onChange={(e) => setAddress(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? 'device-address-error' : 'device-address-help'} />
                <Button type="submit" kind="primary" icon={Plug} busy={connect.isPending}>Save and connect</Button><Button kind="ghost" onClick={done}>Cancel</Button>
              </div>
              {error ? <p id="device-address-error" className="mt-1 text-sm text-bad">{error}</p> : <p id="device-address-help" className="mt-1 text-sm text-faint">It is in the device&apos;s network or Wi-Fi menu.</p>}
            </>
          ) : <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="text-soft">Device address</span><span className="num font-medium">{d.address || 'Not set'}</span><Button small kind="ghost" icon={Pencil} onClick={() => setAddress(d.address)}>Change</Button></div>}
        </form>
      </Card>
      <Nearby d={d} connect={connect} />
    </>
  );
}

export function DeviceConnect() {
  const { can } = useSession(); const go = useNavigate(); const [create, setCreate] = useState(null);
  const query = useApi('/device-bridge', { refetchInterval: 3000 }); const open = useApi('/r/roll_calls?f_status=open&size=50', { refetchInterval: 10_000 }); const calls = open.data?.rows ?? [];
  return (
    <>
      <PageHeader title="Connect device" about="Connect the face and fingerprint device, then start a roll call." />
      <Load query={query}>{(d) => (!d.available ? (
        <Card><Empty icon={MonitorSmartphone} title="Open this page on the hostel computer">The device can only be connected from the computer that is on the same network and runs the hostel app.</Empty></Card>
      ) : (
        <div className="space-y-4">
          <Connection d={d} />
          <Card title="Roll call" action={can('attendance', 'create') && <Button kind={d.state === 'connected' && !calls.length ? 'primary' : 'plain'} icon={CalendarCheck} onClick={() => setCreate(startingNow())}>Start roll call</Button>}>
            {calls.length ? <ul className="divide-y divide-line">{calls.map((c) => <li key={c.id} className="flex flex-wrap items-center gap-3 py-2.5"><span className="min-w-0 flex-1"><span className="block font-medium">{c.name}</span><span className="text-sm text-soft">{c.facility_id__label}</span></span><Badge tone="good">Open</Badge><Button as={Link} to={`/attendance?call=${c.id}`} small>View</Button></li>)}</ul>
              : <p className="text-soft">No roll call is open. A scan now checks the resident in or out at the gate. Start a roll call to mark attendance.</p>}
          </Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Recent scans" flush>
              {d.events.length ? <ul className="mt-2 divide-y divide-line">{d.events.map((e) => <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-2.5"><span className="min-w-0 flex-1 basis-40"><span className="block truncate font-medium">{e.name ?? `Device user ${e.user}`}</span><span className="num text-sm text-soft">Scanned at {e.scan}</span></span><Badge tone={e.tone} className="whitespace-normal!">{e.result}</Badge></li>)}</ul>
                : <Empty icon={ScanFace} title="No scans yet">Scans show here a few seconds after someone uses the device.</Empty>}
            </Card>
            <Card title="Linked residents" flush>
              {d.people.length ? <ul className="mt-2 divide-y divide-line">{d.people.map((p) => <li key={p.user} className="flex items-center gap-3 px-5 py-2.5"><Avatar name={p.name} photo={p.photo} /><span className="min-w-0 flex-1"><Link to={`/residents/${p.id}`} className="block truncate font-medium hover:underline">{p.name}</Link><span className="block truncate text-sm text-soft">{p.facility}</span></span><span className="num text-sm text-soft">Device user {p.user}</span></li>)}</ul>
                : <Empty title="No linked residents in this facility" />}
              <p className="border-t border-line px-5 py-3 text-sm text-soft">Only these residents are recorded. Others can scan, but nothing is saved for them.</p>
            </Card>
          </div>
        </div>
      ))}</Load>
      {create && <CreateDialog resource="roll_calls" initial={create} onClose={() => setCreate(null)} onCreated={(r) => { setCreate(null); go(`/attendance?call=${r.id}`); }} />}
    </>
  );
}
