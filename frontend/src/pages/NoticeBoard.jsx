// Notices sent to the signed-in staff member.
import { useState } from 'react';
import { NoticeDialog, NoticeItems } from '../components/NoticeItems.jsx';
import { Button, Card, Empty, Load, PageHeader } from '../components/ui.jsx';
import { api, useAct, useApi } from '../lib/api.js';

export function NoticeBoard() {
  const query = useApi('/notices/mine'); const [view, setView] = useState(null);
  const accept = useAct((id) => api.post(`/notices/${id}/accept`), { onDone: () => setView(null) });
  return (
    <>
      <PageHeader title="Notice board" about="Notices sent to you or your role." />
      <Load query={query}>{(rows) => (rows.length ? <Card flush><NoticeItems rows={rows} onOpen={setView} /></Card> : <Card><Empty title="No notices for you" /></Card>)}</Load>
      {view && <NoticeDialog notice={view} onClose={() => setView(null)} footer={view.category === 'rule' && !view.acknowledged && <Button kind="primary" busy={accept.isPending} onClick={() => accept.mutate(view.id)}>I have read and accept this</Button>} />}
    </>
  );
}
