// The 2-inch thermal printer (Caysn) used at the gate for visitor, leave and break pass slips. This is the only place
// that talks to the native plugin (android/app/src/main/java/com/devnectar/hostel/printer/CaysnPrinterPlugin.java).
// Screens use the hooks and functions here; they never call the plugin themselves.
import { useSyncExternalStore } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';

const Native = registerPlugin('CaysnPrinter');
const SAVED = 'printer:last';

/** True in the Android app when it has the printer plugin (older app versions do not). */
export const hasThermalPrinter = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('CaysnPrinter');

/** Messages for the plugin's error codes. The plugin's own message is used for anything else. */
const MESSAGES = {
  NO_PERMISSION: 'Allow "Nearby devices" for this app in Android settings to use a Bluetooth printer.',
  BT_OFF: 'Bluetooth is off. Turn it on and try again.',
  NOT_FOUND: 'Choose a printer first.',
  CONNECT_FAILED: 'Could not connect. Check that the printer is on, charged and near this phone.',
  NOT_CONNECTED: 'The printer is not connected.',
  BUSY: 'The printer is still printing the last slip.',
  NO_PAPER: 'The printer is out of paper. Load a roll and try again.',
  COVER_OPEN: 'The printer cover is open. Close it and try again.',
  PRINTER_ERROR: 'The printer reports an error. Check it and try again.',
  WRITE_FAILED: 'The printer stopped responding while printing. Check the slip, then try again.',
  USB_DENIED: 'USB access to the printer was not allowed.',
  BAD_DATA: 'This pass cannot be printed.',
  NOT_SUPPORTED: 'Thermal printing does not work on this phone. Use Print on a computer instead.',
};
export class PrinterError extends Error { constructor(code, message) { super(MESSAGES[code] ?? message ?? 'Printing failed'); this.code = code; } }
const call = async (fn, args) => {
  try { return await Native[fn](args); } catch (e) { throw new PrinterError(e?.code, e?.message); }
};

/* ---------- shared state, so every screen shows the same connection ---------- */
let state = { connected: false, type: null, id: null, ready: 'offline', problem: null, printing: false };
const subs = new Set();
const set = (next) => { state = { ...state, ...next }; subs.forEach((f) => f()); };
let listening = false;
function listen() {
  if (listening || !hasThermalPrinter()) return; listening = true;
  Native.addListener('printerState', (s) => set(s));
  Native.getStatus().then(set, () => {});
}
/** The printer's connection and paper state; re-renders when it changes. */
export function usePrinter() {
  listen();
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
}

/** The printer used last, connected again automatically: { type, id, name }. */
export const savedPrinter = () => { try { return JSON.parse(localStorage.getItem(SAVED) ?? 'null'); } catch { return null; } };

/** Paired Bluetooth printers and plugged-in USB printers: { devices: [{ type, id, name }], bluetooth: 'on' | 'off' | ... }. */
export const findPrinters = () => call('getDevices');
export const openBluetoothSettings = () => call('openBluetoothSettings');

export async function connectPrinter(device) {
  const s = await call('connect', { type: device.type, id: device.id, port: device.port ?? 9100 });
  localStorage.setItem(SAVED, JSON.stringify({ type: device.type, id: device.id, name: device.name, port: device.port })); set(s); return s;
}
export async function disconnectPrinter() { set(await call('disconnect')); }

let busy = false;
/**
 * Prints a pass slip from GET /slips/:kind/:id. Connects to the saved printer first if needed.
 * Resolves { printed } — true when the printer confirmed the slip, false when it accepted every command but this model
 * does not confirm. Rejects with a PrinterError. A second call while one is printing is refused.
 */
export async function printPassSlip(slip) {
  if (busy) throw new PrinterError('BUSY'); busy = true; set({ printing: true });
  try {
    if (!(await call('checkConnection')).connected) {
      const last = savedPrinter(); if (!last) throw new PrinterError('NOT_CONNECTED');
      await connectPrinter(last);
    }
    return await call('printBarcode', { code: slip.code, label: slip.label, org: slip.org, facility: slip.facility, name: slip.name, lines: slip.lines, footer: slip.footer ?? 'Show this pass at the gate' });
  } finally { busy = false; set({ printing: false }); }
}
