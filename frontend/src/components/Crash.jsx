import { Component } from 'react';
import { Problem } from './ui.jsx';

/** A screen's code could not be loaded: usually a new version went live while the app still ran the old one. */
const STALE = /dynamically imported module|Importing a module script failed|MIME type|ChunkLoadError|Loading chunk|Failed to fetch/i;
const KEY = 'reloaded-for-update';
/** Reloads once to pick up the new version. Returns false when that was already tried, so the error is shown instead. */
export function reloadForUpdate() {
  try { if (sessionStorage.getItem(KEY)) return false; sessionStorage.setItem(KEY, String(Date.now())); } catch { /* storage blocked: reload anyway */ }
  window.location.reload(); return true;
}
// A successful start clears the flag, so a later update can reload again.
setTimeout(() => { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } }, 15_000);

/** Shows a message with a retry button instead of a blank page when a screen fails to load or crashes. */
export class Crash extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { if (STALE.test(String(error?.message ?? error))) reloadForUpdate(); }
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const detail = String(error?.message ?? error).slice(0, 300);
    return <main className="grid min-h-dvh place-items-center px-4"><div><Problem error={{ message: 'This page could not be opened. Check your connection and try again.' }} retry={() => window.location.reload()} /><p className="mx-auto mt-2 max-w-md text-center text-xs break-words text-faint">Details: {detail}</p></div></main>;
  }
}
