// Live updates. The server is serverless, so instead of a socket the app asks for a short version string
// (GET /changes) and reloads the open screens only when it has moved: a leave request, payment or gate entry made on
// another phone shows up within seconds.
//
// How often it asks adapts, because every open app asking every few seconds was most of the server's load (see
// load-and-security-report.md): every 5 seconds while someone is using the app or things are changing, slowing to
// every 15 seconds (staff) or 30 seconds (residents and parents) on a screen nobody touches. Touching the screen,
// coming back to the app or getting back online asks at once.
import { useEffect } from 'react';
import { api, queryClient } from './api.js';

const FAST = 5000;
const SLOWEST = { staff: 15_000, platform: 15_000 };
const SLOWEST_CLIENT = 30_000;
const QUIET = 60_000; // after this long without a change or a touch, it starts slowing down
// Screen definitions rarely change and are large. The signed-in user's details (/me) reload only when the server says
// the account changed (`me`), or at most once a minute as a safety net.
const SKIP = new Set(['/meta', '/me', '/notifications']);
// The notification bell reloads only when the person's own newest notification changed (the 2nd part of the version);
// it also refreshes itself every 30 seconds.
const noteOf = (v) => String(v ?? '').split('|')[1];
const ME_EVERY = 60_000;
let holds = 0;

/** Keeps open screens as they are while a step-by-step flow (like a face check) is on screen. Returns the release. */
export function holdLive() { holds += 1; let done = false; return () => { if (!done) { done = true; holds -= 1; } }; }

/** `portal`: the signed-in portal, or null when nobody is signed in. */
export function useLiveUpdates(portal) {
  useEffect(() => {
    if (!portal) return undefined;
    const slowest = SLOWEST[portal] ?? SLOWEST_CLIENT;
    let last = null; let lastMe = null; let meAt = Date.now(); let timer; let stopped = false; let busy = false; let lively = Date.now();
    const check = async () => {
      if (busy || document.hidden) return; busy = true;
      try {
        const { v, me } = await api.get('/changes');
        if (last !== null && v !== last) {
          if (holds) return; // keep `last` so the reload happens once the flow is closed
          lively = Date.now();
          queryClient.invalidateQueries({ predicate: (q) => !SKIP.has(q.queryKey[0]) });
          if (noteOf(v) !== noteOf(last)) queryClient.invalidateQueries({ queryKey: ['/notifications'] });
          if ((me !== undefined && me !== lastMe) || Date.now() - meAt > ME_EVERY) { meAt = Date.now(); queryClient.invalidateQueries({ queryKey: ['/me'] }); }
        }
        last = v; lastMe = me;
      } catch { /* offline or signed out: the next tick tries again */ } finally { busy = false; }
    };
    // 5 s while lively, then doubling up to the slowest.
    const delay = () => { const idle = Date.now() - lively; return idle < QUIET ? FAST : Math.min(slowest, FAST * 2 ** Math.ceil((idle - QUIET) / QUIET)); };
    const loop = () => { clearTimeout(timer); timer = setTimeout(async () => { await check(); if (!stopped) loop(); }, delay()); };
    const wake = () => { if (document.hidden) return; lively = Date.now(); check(); loop(); };
    const touched = () => { const slow = delay() > FAST; lively = Date.now(); if (slow) { check(); loop(); } };
    check(); loop();
    document.addEventListener('visibilitychange', wake); window.addEventListener('online', wake);
    window.addEventListener('pointerdown', touched, { passive: true }); window.addEventListener('keydown', touched);
    return () => {
      stopped = true; clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake);
      window.removeEventListener('pointerdown', touched); window.removeEventListener('keydown', touched);
    };
  }, [portal]);
}
