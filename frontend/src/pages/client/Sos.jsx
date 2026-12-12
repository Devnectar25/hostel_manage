import { useState } from 'react';
import { Siren } from 'lucide-react';
import { Dialog, cx } from '../../components/ui.jsx';
import { api, useAct } from '../../lib/api.js';
import { humanize } from '../../lib/format.js';
import { position } from '../../lib/position.js';
import { useSession } from '../../lib/session.jsx';
import { toast } from '../../lib/toast.js';

/** Sends an emergency alert for one resident, with the location if the phone gives it in time. */
export function SosButton({ id, className }) {
  const { meta } = useSession(); const [open, setOpen] = useState(false); const types = meta.emergencies.fields.type.options;
  const send = useAct(async (type) => { const p = await position(3000); return api.post('/r/emergencies', { type, resident_id: id, ...(p ? { latitude: p.lat, longitude: p.lng } : {}) }); }, { onDone: () => { setOpen(false); toast('Help is on the way. The warden and guard have been alerted.'); } });
  return <><button type="button" onClick={() => setOpen(true)} className={cx('flex items-center justify-center gap-2 rounded-lg bg-bad font-semibold text-surface hover:brightness-110', className)}><Siren className="size-5" aria-hidden />SOS</button>
    {open && <Dialog title="What is the emergency?" sub="Choosing one sends the alert right away, with your location." onClose={() => setOpen(false)}><div className="grid grid-cols-2 gap-3">{types.map((t) => { const v = t.value ?? t; return <button key={v} type="button" disabled={send.isPending} onClick={() => send.mutate(v)} className="min-h-20 rounded-xl border-2 border-bad/50 bg-bad-wash px-3 text-lg font-semibold text-bad hover:border-bad disabled:opacity-60">{send.isPending && send.variables === v ? 'Sending…' : t.label ?? humanize(v)}</button>; })}</div></Dialog>}</>;
}
