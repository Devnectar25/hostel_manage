// The page title shown in the top bar once the page's own large title has scrolled away (as in iOS and Material apps).
import { useSyncExternalStore } from 'react';

let state = { title: '', show: false };
const listeners = new Set();
export const setAppBar = (patch) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };
export const useAppBar = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);
