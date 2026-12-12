import { useSyncExternalStore } from 'react';
import { keepPreviousData, QueryClient, useMutation, useQuery } from '@tanstack/react-query';
import { isNative, saveBlob } from './native.js';
import { toast } from './toast.js';

export class ApiError extends Error {
  constructor(status, body) { super(body?.error ?? 'Something went wrong. Please try again.'); this.status = status; this.fields = body?.fields ?? {}; this.body = body ?? {}; }
}
/** The facility picked in the header, sent with every request. '' means all. Screens re-render when it changes. */
const facilityWatchers = new Set();
export const facility = {
  get: () => localStorage.getItem('facility') ?? '',
  set: (id) => { if (id) localStorage.setItem('facility', String(id)); else localStorage.removeItem('facility'); facilityWatchers.forEach((fn) => fn()); },
  subscribe: (fn) => { facilityWatchers.add(fn); return () => facilityWatchers.delete(fn); },
};
export const useFacility = () => useSyncExternalStore(facility.subscribe, facility.get);

async function request(method, path, body, headers = {}) {
  let res;
  const raw = body instanceof Blob;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { 'X-Requested-With': 'hostel-web', ...(facility.get() ? { 'X-Facility': facility.get() } : {}), ...(body && !raw ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: body ? (raw ? body : JSON.stringify(body)) : undefined,
    });
  } catch { throw new ApiError(0, { error: 'You are offline. Check your connection and try again.' }); }
  if (res.ok) return res;
  const data = await res.json().catch(() => null);
  if (res.status === 401 && !path.startsWith('/auth') && path !== '/me') queryClient.setQueryData(['/me', facility.get()], null);
  throw new ApiError(res.status, data);
}
const json = (method) => async (path, body) => (await request(method, path, body)).json();
export const api = { get: json('GET'), post: json('POST'), patch: json('PATCH'), put: json('PUT'), del: json('DELETE'), raw: request };

export const queryClient = new QueryClient({ defaultOptions: { mutations: { networkMode: 'always' }, queries: { networkMode: 'always', retry: (n, e) => e.status === 0 && n < 2, staleTime: 15_000, refetchOnWindowFocus: true } } });
export const refresh = () => queryClient.invalidateQueries();

// The signed-in user and screen definitions are kept for this tab so the gate console can reload offline.
const KEEP = new Set(['/me', '/meta']);
async function kept(path) {
  const key = `keep:${path}:${facility.get()}`;
  try { const data = await api.get(path); sessionStorage.setItem(key, JSON.stringify(data)); return data; } catch (e) {
    const old = e.status === 0 && sessionStorage.getItem(key);
    if (old) return JSON.parse(old);
    throw e;
  }
}

/** Reads an API path. Pass a falsy path to skip. */
export const useApi = (path, options) => useQuery({ queryKey: [path, useFacility()], queryFn: () => (KEEP.has(path) ? kept(path) : api.get(path)), enabled: Boolean(path), placeholderData: keepPreviousData, ...options });

/** Runs a change, shows the result and refreshes every open view. */
export function useAct(fn, { onDone, quiet } = {}) {
  return useMutation({
    mutationFn: fn,
    onSuccess: (data, vars) => { if (!quiet && data?.message) toast(data.message); refresh(); onDone?.(data, vars); },
    onError: (e) => { if (!quiet && !Object.keys(e.fields ?? {}).length) toast(e.message, 'bad'); },
  });
}

export const qs = (params) => {
  const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null && v !== false)).toString();
  return s ? `?${s}` : '';
};
/** Photos taken without internet stay in this browser under a `local:` name until they are sent. */
export const isLocal = (id) => String(id).startsWith('local:');
export const fileUrl = (id) => (isLocal(id) ? localStorage.getItem(id) ?? '' : `/api/files/${id}`);

/** Downloads a file, or opens it in a new tab when `view` is set. */
export async function download(path, { view } = {}) {
  // The Android app has no tabs, so viewing a file there opens the share sheet like a download.
  const tab = view && !isNative() ? window.open('', '_blank') : null;
  try {
    const res = await request('GET', path); const blob = await res.blob();
    if (tab) { const url = URL.createObjectURL(blob); tab.location = url; setTimeout(() => URL.revokeObjectURL(url), 60_000); }
    else await saveBlob(blob, /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? 'download');
  } catch (e) { tab?.close(); toast(e.message, 'bad'); }
}
export async function upload(file, { sensitive } = {}) {
  const res = await request('POST', `/files${qs({ name: file.name || 'photo.jpg', sensitive: sensitive ? 1 : '' })}`, file, { 'Content-Type': file.type || 'application/octet-stream' });
  return res.json();
}
