// Who works in a facility: the last step after creating one, and the "Assign staff" button on a facility.
// GET /facilities/:id/staff lists the staff; PUT sets exactly who has this facility, leaving their other facilities alone.
import { useEffect, useMemo, useState } from 'react';
import { Search, UserPlus, Users } from 'lucide-react';
import { api, useAct, useApi } from '../lib/api.js';
import { useSession } from '../lib/session.jsx';
import { CreateDialog } from './Record.jsx';
import { Button, Dialog, Note, cx } from './ui.jsx';

/** The staff list with a tick for each person who works here. `chosen` is a Set of user ids. */
export function StaffPicker({ facility, query, chosen, setChosen }) {
  const { can } = useSession(); const [q, setQ] = useState(''); const [adding, setAdding] = useState(false);
  const list = query.data ?? [];
  const shown = useMemo(() => { const t = q.trim().toLowerCase(); return t ? list.filter((u) => `${u.name} ${u.role} ${u.contact}`.toLowerCase().includes(t)) : list; }, [list, q]);
  const free = shown.filter((u) => !u.fixed); const allOn = free.length > 0 && free.every((u) => chosen.has(u.id));
  const toggle = (id, on) => setChosen((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });
  const roles = [...new Set(shown.map((u) => u.role))];

  return (
    <section className="space-y-3" aria-label="Staff for this facility">
      <p className="text-soft">Tick the staff who work at {facility.name}. They see its residents, rooms and gate. Owners always see every facility, so they are not listed.</p>
      {list.length > 6 && <label className="relative block"><span className="sr-only">Search staff</span><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" aria-hidden /><input className="input pl-9" placeholder="Search by name or role" value={q} onChange={(e) => setQ(e.target.value)} /></label>}
      {query.isLoading ? <p className="text-sm text-soft">Loading staff…</p> : !list.length ? <Note>No staff accounts yet. Add one below, or later from Users.</Note> : (
        <div className="overflow-hidden rounded-2xl border border-line">
          <label className="flex items-center gap-3 bg-sunken/60 px-3 py-2 text-sm font-medium">
            <input type="checkbox" className="size-4 accent-[var(--brand)]" checked={allOn} disabled={!free.length} onChange={(e) => setChosen((s) => { const n = new Set(s); free.forEach((u) => (e.target.checked ? n.add(u.id) : n.delete(u.id))); return n; })} />
            {allOn ? 'Untick everyone' : 'Tick everyone'}{q && ' shown'}<span className="ml-auto font-normal text-soft">{chosen.size} chosen</span>
          </label>
          <div className="max-h-[22rem] divide-y divide-line overflow-y-auto">
            {roles.map((role) => (
              <div key={role} role="group" aria-label={role}>
                <p className="bg-page px-3 pt-2.5 pb-1 text-xs font-semibold tracking-wide text-faint uppercase">{role}</p>
                {shown.filter((u) => u.role === role).map((u) => (
                  <label key={u.id} className={cx('flex items-start gap-3 px-3 py-2.5', u.fixed ? 'opacity-70' : 'cursor-pointer hover:bg-sunken/40')}>
                    <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-[var(--brand)]" checked={chosen.has(u.id)} disabled={Boolean(u.fixed)} onChange={(e) => toggle(u.id, e.target.checked)} aria-describedby={`staff-${u.id}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{u.name}</span>
                      <span id={`staff-${u.id}`} className="block text-sm text-soft">
                        {u.fixed ?? (u.elsewhere.length ? `Also at ${u.elsewhere.slice(0, 2).join(', ')}${u.elsewhere.length > 2 ? ` and ${u.elsewhere.length - 2} more` : ''}` : u.contact)}
                        {u.limited && ' · limited to some blocks or floors'}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            ))}
            {!shown.length && <p className="px-3 py-4 text-sm text-soft">No one matches “{q}”.</p>}
          </div>
        </div>
      )}
      {can('users', 'create') && <Button small icon={UserPlus} onClick={() => setAdding(true)}>Add a new staff member</Button>}
      {adding && <CreateDialog resource="users" initial={{ facility_ids: [facility.id] }} onClose={() => setAdding(false)} onCreated={(row) => { query.refetch(); if (row?.id) toggle(row.id, true); }} />}
    </section>
  );
}

/** The list and the ticks, starting from who works here now. */
export function useFacilityStaff(facility, enabled = true) {
  const query = useApi(enabled && `/facilities/${facility.id}/staff`);
  const [chosen, setChosen] = useState(new Set()); const [ready, setReady] = useState(false);
  useEffect(() => { if (query.data && !ready) { setChosen(new Set(query.data.filter((u) => u.here).map((u) => u.id))); setReady(true); } }, [query.data, ready]);
  const save = useAct(() => api.put(`/facilities/${facility.id}/staff`, { user_ids: [...chosen] }));
  return { query, chosen, setChosen, save };
}

/** "Assign staff" on a facility. */
export function FacilityStaffDialog({ facility, onClose }) {
  const s = useFacilityStaff(facility);
  return (
    <Dialog title="Staff for this facility" sub={facility.name} onClose={onClose}
      footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" icon={Users} busy={s.save.isPending} disabled={s.query.isLoading} onClick={() => s.save.mutate(undefined, { onSuccess: onClose })}>Save</Button></>}>
      <StaffPicker facility={facility} {...s} />
    </Dialog>
  );
}
