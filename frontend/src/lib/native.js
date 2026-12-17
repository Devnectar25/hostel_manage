// The Android app (Capacitor) loads this same website. Everything here makes it behave like a native app,
// and does nothing in a normal browser tab.
import { useEffect, useRef } from 'react';
import { Capacitor, SystemBars, SystemBarsStyle, registerPlugin } from '@capacitor/core';
import { toast } from './toast.js';

/** True inside the Android app. */
export const isNative = () => Capacitor.isNativePlatform();

const quiet = (p) => p?.catch?.(() => {});

/* ---------- Files ---------- */

const toBase64 = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

/**
 * Saves a file. A browser downloads it. The app cannot download from its web view, so it writes the file
 * to its cache and opens the share sheet, where the person can open it in a viewer, send it or save it.
 */
export async function saveBlob(blob, name) {
  if (!isNative()) {
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return;
  }
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
  const path = name.replace(/[\\/:*?"<>|]+/g, '-') || 'download';
  const { uri } = await Filesystem.writeFile({ path, data: await toBase64(blob), directory: Directory.Cache });
  try { await Share.share({ title: path, files: [uri] }); } catch (e) {
    // Closing the share sheet without picking anything is not an error.
    if (!/cancel/i.test(String(e?.message ?? e))) throw e;
  }
}

/* ---------- Touch feedback ---------- */

/** A light tap, as native apps give on tab bars and toggles. */
export function haptic(kind = 'light') {
  if (!isNative()) return;
  import('@capacitor/haptics').then(({ Haptics, ImpactStyle, NotificationType }) => {
    if (kind === 'success' || kind === 'error') quiet(Haptics.notification({ type: kind === 'error' ? NotificationType.Error : NotificationType.Success }));
    else quiet(Haptics.impact({ style: kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light }));
  });
}

/* ---------- Status bar ---------- */

/** Dark icons on the light theme, light icons on the dark theme. */
export function setBarStyle(dark) {
  if (isNative()) quiet(SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }));
}

/* ---------- Splash screen ---------- */

let splashHidden = false;
/** The splash stays up until the first screen is ready, so the app never flashes an empty page. */
export function hideSplash() {
  if (!isNative() || splashHidden) return;
  splashHidden = true;
  import('@capacitor/splash-screen').then(({ SplashScreen }) => quiet(SplashScreen.hide({ fadeOutDuration: 250 })));
}

/* ---------- Back button ---------- */

const closers = [];
/** While `active`, the Android back button calls `close` before it goes back a page. The newest one wins. */
export function useBackClose(active, close) {
  const ref = useRef(close); ref.current = close;
  useEffect(() => {
    if (!active) return undefined;
    const fn = () => ref.current();
    closers.push(fn);
    return () => { const i = closers.lastIndexOf(fn); if (i >= 0) closers.splice(i, 1); };
  }, [active]);
}

let navigateTo = (to) => window.location.assign(to);
/** Lets notifications and the back button use the router instead of reloading the page. */
export const setNavigator = (fn) => { navigateTo = fn; };

/* ---------- Pull to refresh ---------- */

function pullToRefresh(onRefresh) {
  const pill = document.createElement('div');
  pill.className = 'ptr'; pill.setAttribute('aria-hidden', 'true');
  pill.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>';
  document.body.append(pill);
  const LIMIT = 80; let start = null; let pull = 0; let busy = false; let armed = false;
  const scrolledInside = (el) => { for (let n = el; n && n !== document.body; n = n.parentElement) if (n.scrollTop > 0) return true; return false; };
  const show = (y) => { pill.style.transform = `translate(-50%, ${Math.min(y, LIMIT * 1.4) - 56}px) rotate(${y * 3}deg)`; pill.style.opacity = String(Math.min(y / LIMIT, 1)); };
  document.addEventListener('touchstart', (e) => {
    start = !busy && window.scrollY <= 0 && e.touches.length === 1 && !document.querySelector('dialog[open]') && !scrolledInside(e.target) ? e.touches[0].clientY : null;
    pull = 0; armed = false;
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (start == null) return;
    pull = Math.max(0, (e.touches[0].clientY - start) * 0.5);
    if (pull > 0) { pill.classList.add('on'); show(pull); }
    if (!armed && pull >= LIMIT) { armed = true; haptic(); }
  }, { passive: true });
  document.addEventListener('touchend', async () => {
    if (start == null) return; start = null;
    if (pull < LIMIT) { pill.classList.remove('on'); pill.style.opacity = '0'; return; }
    busy = true; pill.classList.add('spin'); pill.style.transform = `translate(-50%, ${LIMIT - 40}px)`;
    try { await onRefresh(); } finally { busy = false; pill.classList.remove('on', 'spin'); pill.style.opacity = '0'; }
  });
}

/* ---------- Start-up ---------- */

/** Call once at start-up. `refresh` reloads the data on screen. */
export function initNative({ refresh }) {
  if (!isNative()) return;
  const root = document.documentElement;
  root.classList.add('native');
  setBarStyle(root.dataset.theme === 'dark');
  setTimeout(hideSplash, 8000); // never keep the splash up if something goes wrong
  pullToRefresh(refresh);

  let exitArmed = 0;
  import('@capacitor/app').then(({ App }) => {
    App.addListener('backButton', ({ canGoBack }) => {
      if (closers.length) { closers[closers.length - 1](); return; }
      if (window.location.pathname !== '/') { if (canGoBack) window.history.back(); else navigateTo('/'); return; }
      if (Date.now() - exitArmed < 2000) { App.exitApp(); return; }
      exitArmed = Date.now(); toast('Press back again to exit', 'info');
    });
    // Coming back to the app shows fresh data, like a native app.
    App.addListener('resume', () => { refresh(); });
  });

  import('@capacitor/local-notifications').then(({ LocalNotifications }) => {
    LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
      const link = notification.extra?.link; if (link) navigateTo(link);
    });
  });
}

/* ---------- Permissions ---------- */

const KEEP = 'app-setup-v1';
export const setupDone = () => { try { return localStorage.getItem(KEEP) === '1'; } catch { return true; } };
export const finishSetup = () => { try { localStorage.setItem(KEEP, '1'); } catch { /* storage blocked */ } };

/** The permissions a person needs, by who they are. */
export function permissionsFor(me) {
  const list = [{ key: 'notifications' }];
  if (me.portal !== 'parent') list.push({ key: 'camera' });
  if (me.portal === 'resident') list.push({ key: 'location' });
  return list.map((p) => p.key);
}

/** 'granted', 'denied' or 'prompt' for one permission. */
export async function permissionState(key) {
  if (!isNative()) return 'granted';
  try {
    if (key === 'notifications') { const { LocalNotifications } = await import('@capacitor/local-notifications'); return norm((await LocalNotifications.checkPermissions()).display); }
    if (key === 'camera') { const { Camera } = await import('@capacitor/camera'); return norm((await Camera.checkPermissions()).camera); }
    if (key === 'location') { const { Geolocation } = await import('@capacitor/geolocation'); return norm((await Geolocation.checkPermissions()).location); }
  } catch { return 'prompt'; }
  return 'granted';
}
const norm = (s) => (s === 'granted' || s === 'limited' ? 'granted' : s === 'denied' ? 'denied' : 'prompt');

/** Shows Android's own permission prompt. */
export async function askPermission(key) {
  try {
    if (key === 'notifications') { const { LocalNotifications } = await import('@capacitor/local-notifications'); return norm((await LocalNotifications.requestPermissions()).display); }
    if (key === 'camera') { const { Camera } = await import('@capacitor/camera'); return norm((await Camera.requestPermissions({ permissions: ['camera'] })).camera); }
    if (key === 'location') { const { Geolocation } = await import('@capacitor/geolocation'); return norm((await Geolocation.requestPermissions({ permissions: ['location'] })).location); }
  } catch { return 'denied'; }
  return 'granted';
}

const AppSettings = registerPlugin('AppSettings');
/** True when the app can open its own page in Android Settings (needs the app built after this was added). */
export const canOpenSettings = () => isNative() && Capacitor.isPluginAvailable('AppSettings');
/** Opens this app's page in Android Settings, or with page 'location' the phone's Location switch. */
export async function openAppSettings(page = 'app') {
  if (!canOpenSettings()) return false;
  try { await AppSettings.open({ page }); return true; } catch { return false; }
}

/* ---------- Notifications ---------- */

const SEEN = 'notified-ids';
/**
 * Shows new unread in-app notifications as Android notifications. The first time it runs it only remembers
 * what is already there, so a fresh install does not fire a burst of old messages.
 */
export async function notifyNew(rows) {
  if (!isNative() || !rows) return;
  let seen; try { seen = JSON.parse(localStorage.getItem(SEEN) ?? 'null'); } catch { seen = null; }
  const ids = rows.map((n) => n.id);
  const fresh = seen ? rows.filter((n) => !n.read_at && !seen.includes(n.id)) : [];
  try { localStorage.setItem(SEEN, JSON.stringify([...new Set([...(seen ?? []), ...ids])].slice(-300))); } catch { /* storage blocked */ }
  if (!fresh.length || (await permissionState('notifications')) !== 'granted') return;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  quiet(LocalNotifications.schedule({
    notifications: fresh.slice(0, 5).map((n) => ({ id: Number(n.id) % 2147483647, title: n.title, body: n.body ?? '', extra: { link: n.link ?? '/' }, ...(n.urgent ? { channelId: 'urgent' } : {}) })),
  }));
}

/** Android groups notifications into channels people can tune in Settings. */
export async function createChannels() {
  if (!isNative()) return;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  quiet(LocalNotifications.createChannel({ id: 'default', name: 'Updates', description: 'Approvals, payments, notices and requests', importance: 4 }));
  quiet(LocalNotifications.createChannel({ id: 'urgent', name: 'Urgent alerts', description: 'SOS and emergency alerts', importance: 5, vibration: true }));
}

/** Opens the permission screen again, for example from the account menu. */
export const openSetup = () => window.dispatchEvent(new Event('app-setup'));
export const onOpenSetup = (fn) => { window.addEventListener('app-setup', fn); return () => window.removeEventListener('app-setup', fn); };
