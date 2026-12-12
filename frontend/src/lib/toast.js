import { useSyncExternalStore } from 'react';

let items = []; let next = 1; const listeners = new Set();
const set = (v) => { items = v; listeners.forEach((l) => l()); };
export const dismiss = (id) => set(items.filter((t) => t.id !== id));
export function toast(text, tone = 'good') {
  const id = next++;
  set([...items.slice(-2), { id, text, tone }]);
  setTimeout(() => dismiss(id), tone === 'bad' ? 7000 : 4000);
}
export const useToasts = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => items);
