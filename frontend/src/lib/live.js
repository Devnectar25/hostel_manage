// Live updates. The server is serverless, so instead of a socket the app asks every few seconds for a short version
// string (GET /changes) and reloads the open screens only when it has moved: a leave request, payment or gate entry
// made on another phone shows up within seconds.
import { useEffect } from 'react';
import { api, queryClient } from './api.js';

const EVERY = 4000;
// Screen definitions rarely change and are large. The signed-in user's details are reloaded too: they carry the
// vendor's name and logo, facility names and the profile photo.
const SKIP = new Set(['/meta']);
let holds = 0;

/** Keeps open screens as they are while a step-by-step flow (like a face check) is on screen. Returns the release. */
export function holdLive() { holds += 1; let done = false; return () => { if (!done) { done = true; holds -= 1; } }; }

export function useLiveUpdates(on) {
  useEffect(() => {
    if (!on) return undefined;
    let last = null; let timer; let stopped = false; let busy = false;
    const check = async () => {
      if (busy || document.hidden) return; busy = true;
      try {
        const { v } = await api.get('/changes');
        if (last !== null && v !== last) {
          if (holds) return; // keep `last` so the reload happens once the flow is closed
          queryClient.invalidateQueries({ predicate: (q) => !SKIP.has(q.queryKey[0]) });
        }
        last = v;
      } catch { /* offline or signed out: the next tick tries again */ } finally { busy = false; }
    };
    const loop = () => { timer = setTimeout(async () => { await check(); if (!stopped) loop(); }, EVERY); };
    const wake = () => { if (!document.hidden) check(); };
    check(); loop(); document.addEventListener('visibilitychange', wake); window.addEventListener('online', wake);
    return () => { stopped = true; clearTimeout(timer); document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake); };
  }, [on]);
}
