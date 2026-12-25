// Face devices on the gate console: whether each is ready, and who scanned just now. Scans are saved by the device itself.
import { Link } from 'react-router-dom';
import { ArrowRight, ScanFace } from 'lucide-react';
import { useApi } from '../lib/api.js';
import { time } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';
import { Avatar, Badge, Button, RoomTag } from './ui.jsx';

const STATE = { ready: ['good', 'Ready to scan'], offline: ['bad', 'Not connected'] }; // unknown: no label

export function GateDevices() {
  const { can, meta } = useSession(); const { data } = useApi('/gate/devices', { refetchInterval: (q) => (q.state.data?.devices.some((d) => d.state === 'ready') ? 4000 : q.state.data?.devices.length ? 30_000 : false) });
  if (!data?.devices.length) return null;
  const ready = data.devices.some((d) => d.state !== 'offline');
  return (
    <section aria-label="Face device" className="overflow-hidden rounded-3xl border border-line bg-surface shadow-low">
      <div className="px-5 pt-5 pb-3"><h2 className="text-lg font-semibold">Face device</h2><p className="text-sm text-soft">{ready ? 'Residents scan their face to go out or come in' : 'Connect the device before residents scan'}</p></div>
      <ul className="divide-y divide-line border-y border-line">{data.devices.map((d) => (
        <li key={d.id} className="flex items-center gap-3 px-5 py-3">
          <ScanFace className="size-5 shrink-0 text-brand-text" aria-hidden /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{d.name}</span><span className="block truncate text-sm text-soft">{d.facility}</span></span>
          {STATE[d.state] && <Badge tone={STATE[d.state][0]}>{STATE[d.state][1]}</Badge>}
        </li>
      ))}</ul>
      {!ready && can('attendance', 'approve') && <div className="px-5 pt-4"><Button as={Link} to="/attendance/device" kind="primary" className="w-full">Connect device</Button></div>}
      <div className="px-5 pt-4 pb-5">
        <div className="mb-1 flex items-center justify-between gap-3"><h3 className="text-sm font-medium text-soft">Latest scans today</h3>{meta.gate_logs && <Link to="/r/gate_logs" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-text hover:underline">View all<ArrowRight className="size-4" aria-hidden /></Link>}</div>
        <ul aria-live="polite" className="divide-y divide-line">{data.scans.map((s, i) => (
          <li key={s.id} className="flex items-center gap-3 py-2.5">
            <Avatar name={s.name ?? '?'} photo={s.photo} size={i ? 'size-9' : 'size-12'} />
            <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="truncate font-medium">{s.name ?? `Device user ${s.user}`}</span>{s.room && <RoomTag>{s.room}</RoomTag>}</span><Badge tone={s.tone} className="mt-0.5 whitespace-normal!">{s.result}</Badge></span>
            <span className="num shrink-0 text-sm text-soft">{time(s.at)}</span>
          </li>
        ))}</ul>
        {!data.scans.length && <p className="py-2 text-soft">No scans yet today. They show here a few seconds after someone scans.</p>}
      </div>
    </section>
  );
}
