import { humanize, optionLabel, optionValue } from '../../../shared/fields.js';

// The server keeps hostel time in India; show the same clock wherever the user is.
const TZ = 'Asia/Kolkata'; const OFFSET = '+05:30';
const part = (opts) => new Intl.DateTimeFormat('en-IN', { timeZone: TZ, ...opts });
const dateFmt = part({ day: '2-digit', month: 'short', year: 'numeric' });
const shortFmt = part({ weekday: 'short', day: 'numeric', month: 'short' });
const timeFmt = part({ hour: 'numeric', minute: '2-digit', hour12: true });
const isoFmt = new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, dateStyle: 'short', timeStyle: 'short' });
const day = (d) => new Date(d.length === 10 ? `${d}T12:00:00${OFFSET}` : d);

export const today = () => isoFmt.format(new Date()).slice(0, 10);
/** The hostel-time calendar day of a timestamp, as YYYY-MM-DD. */
export const isoDay = (v) => isoFmt.format(new Date(v)).slice(0, 10);
export const addDays = (d, n) => isoFmt.format(new Date(day(d).getTime() + n * 864e5)).slice(0, 10);
export const monthStart = (d = today()) => `${d.slice(0, 7)}-01`;
export const date = (v) => (v ? dateFmt.format(day(v)) : '');
export const shortDate = (v) => (v ? shortFmt.format(day(v)) : '');
export const monthShort = (m) => monthName(m);
export const monthName = (m, month = 'short') => new Intl.DateTimeFormat('en-IN', { month, year: month === 'long' ? 'numeric' : '2-digit' }).format(new Date(`${m}-15T12:00:00`));
export const time = (v) => (v ? timeFmt.format(new Date(v)) : '');
export const clock = (hhmm) => (hhmm ? timeFmt.format(new Date(`2024-01-01T${hhmm}:00${OFFSET}`)) : '');
export const dateTime = (v) => (v ? `${date(v)}, ${time(v)}` : '');
export const toLocalInput = (iso) => (iso ? isoFmt.format(new Date(iso)).replace(' ', 'T') : '');
export const fromLocalInput = (v) => (v ? new Date(`${v}:00${OFFSET}`).toISOString() : null);
export function ago(v) {
  const s = (Date.now() - new Date(v)) / 1000; const f = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  if (Math.abs(s) < 60) return 'just now';
  for (const [unit, n, limit] of [['minute', 60, 3600], ['hour', 3600, 86400], ['day', 86400, 604800]]) if (Math.abs(s) < limit) return f.format(-Math.round(s / n), unit);
  return date(v);
}

export const money = (paise, { round } = {}) => {
  if (paise == null) return '';
  const n = paise / 100;
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: round || Number.isInteger(n) ? 0 : 2, maximumFractionDigits: round ? 0 : 2 }).format(n);
};
/** Short Indian amounts: ₹2.4L, ₹1.2Cr. */
export const moneyShort = (paise) => {
  const n = (paise ?? 0) / 100; const a = Math.abs(n);
  const cut = (d, u) => `₹${Number((n / d).toFixed(a / d >= 100 ? 0 : 1))}${u}`;
  return a >= 1e7 ? cut(1e7, 'Cr') : a >= 1e5 ? cut(1e5, 'L') : a >= 1e4 ? cut(1e3, 'K') : money(paise, { round: true });
};
export const number = (n) => (n == null ? '' : new Intl.NumberFormat('en-IN').format(n));
export const plural = (n, one, many = `${one}s`) => `${number(n)} ${n === 1 ? one : many}`;
export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
export const label = (def, v) => { const o = def?.options?.find((x) => optionValue(x) === v); return o ? optionLabel(o) : humanize(v); };
export { humanize };

const TONES = {
  good: 'active paid success present resolved closed approved verified accepted implemented delivered attended checked_in returned collected available published settled good new_key confirmed allowed inside ended_ok sent ok',
  warn: 'pending partial late reserved notice in_progress picked_up washing placed pending_parent pending_warden pending_approval scheduled waiting requested appealed under_review open assigned reopened issued explained booked fair maintenance draft',
  bad: 'unpaid absent overdue failed bounced rejected denied cancelled declined lost issue damaged blocked no_show suspended eviction poor critical urgent high overstay expired',
  info: 'out occupied on_leave contacted visited converted expected ready merged medium acknowledged held',
};
const toneOf = Object.fromEntries(Object.entries(TONES).flatMap(([t, s]) => s.split(' ').map((k) => [k, t])));
export const tone = (status) => toneOf[status] ?? 'plain';
