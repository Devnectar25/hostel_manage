// Gate entries made without internet wait here and are sent, once each, when the connection returns.
import { useSyncExternalStore } from 'react';
import { api, ApiError, isLocal, refresh, upload } from './api.js';
import { toast } from './toast.js';

const KEY = 'gate-queue'; const listeners = new Set();
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; } };
let queue = load(); let sending = false;
const save = (q) => { queue = q; localStorage.setItem(KEY, JSON.stringify(q)); listeners.forEach((l) => l()); };
export const useQueue = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => queue);
export const useOnline = () => useSyncExternalStore((l) => { window.addEventListener('online', l); window.addEventListener('offline', l); return () => { window.removeEventListener('online', l); window.removeEventListener('offline', l); }; }, () => navigator.onLine);
const photosOf = (data) => Object.entries(data ?? {}).filter(([, v]) => typeof v === 'string' && isLocal(v));
const dropPhotos = (data) => photosOf(data).forEach(([, v]) => localStorage.removeItem(v));
export const forget = (id) => { dropPhotos(queue.find((i) => i.id === id)?.data); save(queue.filter((i) => i.id !== id)); };

/** Keeps a smaller copy of a photo in this browser and returns its temporary name. */
export async function keepPhoto(file) {
  if (!file.type.startsWith('image/')) throw new ApiError(0, { error: 'You are offline. Only photos can be added until the connection returns.' });
  const img = await createImageBitmap(file); const k = Math.min(1, 960 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const id = `local:${crypto.randomUUID()}`;
  try { localStorage.setItem(id, c.toDataURL('image/jpeg', 0.8)); } catch { throw new ApiError(0, { error: 'There is no space for more photos on this device. Save without a photo.' }); }
  return id;
}
/** Uploads photos kept in this browser and returns the data with their real names. */
export async function sendPhotos(data) {
  const out = { ...data };
  for (const [k, id] of photosOf(data)) {
    const raw = localStorage.getItem(id); if (!raw) { out[k] = null; continue; }
    const bytes = Uint8Array.from(atob(raw.split(',')[1]), (c) => c.charCodeAt(0)); out[k] = (await upload(new File([bytes], 'photo.jpg', { type: 'image/jpeg' }))).id;
  }
  return out;
}

/** Tries the request now; keeps `entry` for later if there is no connection. */
export async function sendOrQueue(request, entry, title) {
  try { if (!navigator.onLine) throw new ApiError(0); return await request(); } catch (e) {
    if (e.status !== 0) throw e;
    save([...queue, { ...entry, id: crypto.randomUUID(), at: new Date().toISOString(), title }]);
    return { queued: true, message: 'Saved on this device. It will be sent when you are online.' };
  }
}
/** Names for the resident picker, kept only while this tab is open, so the gate can work offline. */
export const residentDirectory = () => { try { return JSON.parse(sessionStorage.getItem('residents')) ?? []; } catch { return []; } };
export const keepDirectory = (rows) => sessionStorage.setItem('residents', JSON.stringify(rows));

export async function syncQueue() {
  const waiting = queue.filter((i) => !i.error);
  if (sending || !waiting.length || !navigator.onLine) return;
  sending = true;
  try {
    for (const i of waiting.filter((x) => photosOf(x.data).length)) {
      const data = await sendPhotos(i.data).catch((e) => { if (e.status) { i.error = e.message; save(queue.map((x) => (x.id === i.id ? { ...x, error: e.message } : x))); } throw e; });
      dropPhotos(i.data); i.data = data; save(queue.map((x) => (x.id === i.id ? { ...x, data } : x)));
    }
    const { results } = await api.post('/gate/sync', { items: waiting.map(({ title, error, ...i }) => i) });
    const by = Object.fromEntries(results.map((r) => [r.id, r]));
    save(queue.filter((i) => !by[i.id]?.ok).map((i) => (by[i.id] ? { ...i, error: by[i.id].message } : i)));
    const sent = results.filter((r) => r.ok).length; if (sent) toast(`${sent} saved ${sent === 1 ? 'entry' : 'entries'} sent`);
    refresh();
  } catch { /* still offline; the next attempt will retry */ }
  sending = false;
}
