import { createContext, useContext, useEffect, useMemo } from 'react';
import { api, facility, queryClient, useApi } from './api.js';
import { setBarStyle } from './native.js';

const Session = createContext(null);
export const useSession = () => useContext(Session);

const luminance = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export function applyBrand(color) {
  const root = document.documentElement.style;
  // No colour, or one of the built-in defaults (royal blue now, the cyan ones before): use the theme's own accent from index.css.
  if (!/^#[0-9a-f]{6}$/i.test(color ?? '') || ['#1557c7', '#34b3ea', '#35aedd'].includes(color.toLowerCase())) { root.removeProperty('--brand'); root.removeProperty('--on-brand'); return; }
  root.setProperty('--brand', color); root.setProperty('--on-brand', luminance(color) > 0.3 ? '#10201c' : '#ffffff');
}
export const theme = {
  get: () => localStorage.getItem('theme') ?? 'system',
  apply() { const t = theme.get(); const dark = t === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : t === 'dark'; document.documentElement.dataset.theme = dark ? 'dark' : 'light'; setBarStyle(dark); },
  set(t) { localStorage.setItem('theme', t); theme.apply(); },
};

export function SessionProvider({ me, children }) {
  const { data: meta } = useApi(me.portal !== 'public' && '/meta', { staleTime: 5 * 60_000 });
  useEffect(() => applyBrand(me.vendor?.brand_color), [me.vendor?.brand_color]);
  const value = useMemo(() => {
    const res = meta?.resources ?? {};
    return {
      me, meta: res, ready: Boolean(meta), modules: meta?.modules ?? {}, actions: meta?.actions ?? [],
      client: ['resident', 'parent'].includes(me.portal), facilityId: facility.get(),
      // An owner can do everything their subscription plan includes; the server already removed what the plan leaves out.
      can: (module, action = 'view') => (me.owner && !me.plan_modules) || Boolean(me.permissions?.[module]?.includes(action)),
      has: (resource) => Boolean(res[resource]),
      setFacility(id) { facility.set(id); queryClient.invalidateQueries(); },
      async signOut() { await api.post('/auth/logout').catch(() => {}); facility.set(''); localStorage.removeItem('resident'); sessionStorage.clear(); queryClient.clear(); window.location.assign('/'); },
    };
  }, [me, meta, facility.get()]);
  return <Session.Provider value={value}>{children}</Session.Provider>;
}
