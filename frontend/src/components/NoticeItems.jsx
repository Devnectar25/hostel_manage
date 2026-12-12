import { useEffect } from 'react';
import { FileText, Pin } from 'lucide-react';
import { api, download, refresh } from '../lib/api.js';
import { date, humanize } from '../lib/format.js';
import { Button, Dialog, Status, cx } from './ui.jsx';

/** Notice board rows, shared by staff, residents and parents. */
export const NoticeItems = ({ rows, onOpen }) => (
  <ul className="divide-y divide-line">
    {rows.map((n) => (
      <li key={n.id}>
        <button type="button" onClick={() => onOpen(n)} className="block w-full px-5 py-4 text-left hover:bg-sunken/60">
          <span className="flex items-start justify-between gap-3">
            <span className={cx('flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1', n.read ? 'font-medium' : 'font-semibold')}>{n.pinned ? <Pin className="size-4 shrink-0 text-brand-text" aria-label="Pinned" /> : null}{n.title}{!n.read && <Status tone="info" value="new" />}{n.category === 'rule' && !n.acknowledged && <Status tone="warn" value="accept" text="Needs your acceptance" />}</span>
            <span className="shrink-0 text-sm text-faint">{date(n.publish_at)}</span>
          </span>
          <span className="mt-1 line-clamp-2 text-soft">{n.body}</span>
        </button>
      </li>
    ))}
  </ul>
);

/** One notice in full. Opening it marks it as read. */
export function NoticeDialog({ notice: n, footer, children, onClose }) {
  useEffect(() => { if (!n.read) api.post(`/notices/${n.id}/read`).then(refresh, () => {}); }, [n.id]);
  return (
    <Dialog title={n.title} sub={`${humanize(n.category)}, ${date(n.publish_at)}`} onClose={onClose} footer={footer}>
      <p className="whitespace-pre-wrap">{n.body}</p>
      {n.attachments?.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{n.attachments.map((x, i) => <Button key={x} small icon={FileText} onClick={() => download(`/files/${x}`, { view: true })}>Attachment {i + 1}</Button>)}</div>}
      {children}
    </Dialog>
  );
}
