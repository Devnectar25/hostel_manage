// Read-only display of any field value.
import { useApi } from '../lib/api.js';
import { clock, date, dateTime, humanize, label, money, number } from '../lib/format.js';
import { FileThumb, Rating } from './inputs.jsx';
import { Badge, RoomTag, Status } from './ui.jsx';

const None = () => <span className="text-faint">–</span>;
export const STATES = new Set(['status', 'kyc_status', 'priority', 'paid', 'police_status', 'condition']);

/** Name of a linked record when only its id is known. */
export function RefName({ resource, id }) {
  const { data } = useApi(`/options/${resource}?ids=${id}`, { staleTime: 60_000 });
  return data?.[0]?.label ?? `#${id}`;
}

function Items({ def, rows }) {
  const cell = (k, x, v) => {
    if (x.type === 'money') return money(v);
    if (x.type === 'select') return label(x, v);
    if (x.type === 'ref') return <RefName resource={x.ref} id={v} />;
    if (x.type === 'date') return date(v);
    return Array.isArray(v) ? v.join(' / ') : String(v);
  };
  return (
    <ul className="space-y-1">
      {rows.map((r, i) => (
        <li key={i}>{Object.entries(def.fields).filter(([k]) => r[k] != null && r[k] !== '').map(([k, x], n) => <span key={k}>{n > 0 && <span className="text-faint"> · </span>}{cell(k, x, r[k])}</span>)}</li>
      ))}
    </ul>
  );
}

export function Value({ def, name, row, compact }) {
  const v = row[name];
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) return <None />;
  switch (def.type) {
    case 'ref': case 'refs': {
      const text = row[`${name}__label`];
      if (!text) return <None />;
      if (['rooms', 'beds'].includes(def.ref)) return <RoomTag>{text}</RoomTag>;
      // In lists, several picks show the first one and a count; the full list is in the tooltip and on the record.
      const parts = def.type === 'refs' && Array.isArray(v) ? String(text).split(', ') : [];
      if (compact && parts.length > 1 && parts.length === v.length) return <span className="inline-flex max-w-full items-center gap-1.5" title={text}><span className="truncate">{parts[0]}</span><span className="num shrink-0 rounded-full bg-sunken px-1.5 py-0.5 text-xs font-medium text-soft">+{parts.length - 1}</span></span>;
      return text;
    }
    case 'money': return <span className="num">{money(v)}</span>;
    case 'number': return <span className="num">{number(v)}</span>;
    case 'date': return <span className="whitespace-nowrap">{date(v)}</span>;
    case 'datetime': return <span className="whitespace-nowrap">{dateTime(v)}</span>;
    case 'time': return clock(v);
    case 'bool': return v ? 'Yes' : 'No';
    case 'select': return STATES.has(name) ? <Status value={v} text={label(def, v)} tone={def.tones?.[v]} /> : label(def, v);
    case 'status': return <Status value={v} />;
    case 'multi': return v.map((x) => label(def, x)).join(', ');
    case 'tags': return compact ? v.join(', ') : <span className="flex flex-wrap gap-1.5">{v.map((t) => <Badge key={t}>{t}</Badge>)}</span>;
    case 'rating': return <Rating value={v} small />;
    case 'color': return <span className="inline-flex items-center gap-2"><span className="size-4 rounded" style={{ background: v }} />{v}</span>;
    case 'file': case 'files': return compact ? `${[].concat(v).length} file(s)` : <span className="flex flex-wrap gap-2">{[].concat(v).map((id) => <FileThumb key={id} id={id} />)}</span>;
    case 'audience': return v.type === 'vendor' ? 'All facilities' : v.type === 'facility' ? 'Whole facility' : `${humanize(v.type)} (${v.ids.length})`;
    case 'items': return compact ? `${v.length} rows` : <Items def={def} rows={v} />;
    case 'phone': return compact ? v : <a className="-my-2 inline-block py-2 underline decoration-line-strong underline-offset-4 hover:text-brand-text" href={`tel:+91${v}`}>{v}</a>;
    case 'textarea': return <span className={compact ? 'line-clamp-1' : 'whitespace-pre-wrap'}>{v}</span>;
    case 'json': return null;
    default: return String(v);
  }
}
