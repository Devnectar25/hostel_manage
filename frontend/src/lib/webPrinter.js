// Pass slips on the Caysn 2-inch thermal printer from a browser (Chrome or Edge), over Bluetooth Low Energy.
// Used only by the pass print dialog (src/components/Printer.jsx). The Android app uses the native plugin instead
// (src/lib/printer.js).
//
// The BLE service and write characteristic come from the vendor SDK (autoreplyprint.aar: com.lvrenyang.nzio.NZBleIO).
// The slip uses standard ESC/POS commands, laid out like the native plugin's slip.
import { useSyncExternalStore } from 'react';
import { PrinterError } from './printer.js';

const CAYSN_SERVICE = 'e7810a71-73ae-499d-8c15-faa9aef0c3f2';
const CAYSN_WRITE = 'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f';
// Services other 58 mm BLE printers use, tried when the Caysn one is missing.
const OTHER_SERVICES = ['000018f0-0000-1000-8000-00805f9b34fb', '49535343-fe7d-4ae5-8fa9-9fafd205e455', '0000ff00-0000-1000-8000-00805f9b34fb', '0000fee7-0000-1000-8000-00805f9b34fb'];
const CHUNK = 20; // bytes per BLE write, as in the SDK
const MODE = 'printer:web-mode';

/** True in browsers with Web Bluetooth (Chrome and Edge on computers and Android; not Safari or Firefox). */
export const webBluetooth = () => typeof navigator !== 'undefined' && Boolean(navigator.bluetooth) && window.isSecureContext;

/* ---------- shared state ---------- */
let state = { status: 'off', name: null, printing: false }; // status: off | connecting | on
const subs = new Set();
const set = (next) => { state = { ...state, ...next }; subs.forEach((f) => f()); };
export const useWebPrinter = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);

/** 'bluetooth' or 'cable' (the browser's print dialog). */
export const printMode = () => localStorage.getItem(MODE) ?? (webBluetooth() ? 'bluetooth' : 'cable');
export const setPrintMode = (mode) => { localStorage.setItem(MODE, mode); subs.forEach((f) => f()); };
export const usePrintMode = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, printMode);

let device = null; let channel = null;

/**
 * Shows the browser's Bluetooth list and connects to the chosen printer. Call it straight from a click.
 * Every nearby Bluetooth device is listed, because many printers do not advertise their service.
 */
export async function connectWebPrinter() {
  if (!webBluetooth()) throw new PrinterError('NO_WEB_BT', 'Bluetooth printing needs Chrome or Edge. Use Cable instead.');
  let picked;
  try {
    picked = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: [CAYSN_SERVICE, ...OTHER_SERVICES] });
  } catch (e) {
    if (e?.name === 'NotFoundError') throw new PrinterError('CANCELLED', 'No printer was chosen.');
    throw new PrinterError('WEB_BT_BLOCKED', 'Bluetooth is off or not allowed in this browser.');
  }
  if (device && device !== picked) await disconnectWebPrinter();
  device = picked;
  device.addEventListener('gattserverdisconnected', () => { channel = null; set({ status: 'off' }); });
  await attach();
  return device.name ?? 'Printer';
}

async function attach() {
  set({ status: 'connecting', name: device.name ?? 'Printer' });
  try {
    const server = await device.gatt.connect();
    channel = null;
    try { channel = await (await server.getPrimaryService(CAYSN_SERVICE)).getCharacteristic(CAYSN_WRITE); } catch { /* not a Caysn service */ }
    for (const uuid of channel ? [] : OTHER_SERVICES) {
      try {
        channel = (await (await server.getPrimaryService(uuid)).getCharacteristics()).find((c) => c.properties.write || c.properties.writeWithoutResponse);
        if (channel) break;
      } catch { /* next */ }
    }
    if (!channel) { device.gatt.disconnect(); throw new PrinterError('NOT_PRINTER', `${device.name ?? 'This device'} is not a printer this app can use. Choose the thermal printer.`); }
    set({ status: 'on' });
  } catch (e) {
    channel = null; set({ status: 'off' });
    throw e instanceof PrinterError ? e : new PrinterError('WEB_CONNECT', 'Could not connect. Check that the printer is on, close by and not connected to a phone.');
  }
}

export async function disconnectWebPrinter() {
  channel = null;
  if (device?.gatt.connected) device.gatt.disconnect();
  set({ status: 'off' });
}

async function send(bytes) {
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const part = bytes.slice(i, i + CHUNK);
    // With a reply when the printer offers it: the printer then paces the data and nothing is dropped.
    if (channel.properties.write) await channel.writeValueWithResponse(part);
    else await channel.writeValueWithoutResponse(part);
  }
}

/**
 * Prints a pass slip from GET /slips/:kind/:id on the connected printer, reconnecting to it first if needed.
 * Resolves when every byte was sent. A BLE printer does not confirm the print, so the caller asks to check the slip.
 */
export async function printSlipWeb(slip) {
  if (state.printing) throw new PrinterError('BUSY');
  if (!/^[A-Z]{2}-[A-Z0-9]{6,20}$/.test(slip.code)) throw new PrinterError('BAD_DATA');
  set({ printing: true });
  try {
    if (!channel) { if (!device) throw new PrinterError('NOT_CONNECTED', 'Connect the printer first.'); await attach(); }
    await send(slipBytes(slip));
  } catch (e) {
    if (e instanceof PrinterError) throw e;
    throw new PrinterError('WRITE_FAILED');
  } finally { set({ printing: false }); }
}

/* ---------- the slip in ESC/POS (58 mm: 384 dots, 32 characters a line) ---------- */
const ESC = 0x1b, GS = 0x1d, LF = 0x0a;
const WIDTH = 32;
const ascii = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').replace(/[–—]/g, '-').replace(/₹/g, 'Rs.').replace(/[‘’]/g, "'").replace(/[^\x20-\x7E]/g, '?').trim();
const wrap = (text, width) => {
  const out = []; let line = '';
  for (let word of text.split(/\s+/).filter(Boolean)) {
    while (word.length > width) { if (line) { out.push(line); line = ''; } out.push(word.slice(0, width)); word = word.slice(width); }
    if (!line) line = word; else if (line.length + 1 + word.length <= width) line += ` ${word}`; else { out.push(line); line = word; }
  }
  if (line) out.push(line);
  return out;
};

export function slipBytes(slip) {
  const b = [];
  const push = (...x) => b.push(...x);
  const line = (l) => { for (const ch of l) push(ch.charCodeAt(0)); push(LF); }; // l is already plain ASCII
  const text = (s, width = WIDTH) => wrap(ascii(s), width).forEach(line);
  const rule = () => text('-'.repeat(WIDTH));
  const code = ascii(slip.code);

  push(ESC, 0x40);                       // reset
  push(ESC, 0x61, 1);                    // centre
  push(ESC, 0x45, 1); text(slip.org); push(ESC, 0x45, 0);
  text(slip.facility);
  rule();
  push(GS, 0x21, 0x11); text(slip.label, WIDTH / 2); push(GS, 0x21, 0x00); // double size
  // QR code (the gate scanner reads QR): module size 8, error correction M.
  const data = [...code].map((c) => c.charCodeAt(0)); const len = data.length + 3;
  push(GS, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00); // model 2
  push(GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 8);
  push(GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31);
  push(GS, 0x28, 0x6b, len & 0xff, len >> 8, 0x31, 0x50, 0x30, ...data);
  push(GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30);
  push(LF);
  push(ESC, 0x45, 1); text(code); push(ESC, 0x45, 0);
  // CODE128 (set B) when it fits the paper at 2 dots a module.
  if ((11 * (code.length + 3) + 2) * 2 <= 384 - 24) {
    const bar = [0x7b, 0x42, ...data]; // "{B" + code
    push(GS, 0x77, 2, GS, 0x68, 64, GS, 0x48, 0, GS, 0x6b, 0x49, bar.length, ...bar);
    push(LF);
  }
  rule();
  push(ESC, 0x61, 0);                    // left
  push(ESC, 0x45, 1); text(slip.name); push(ESC, 0x45, 0);
  for (const [k, v] of slip.lines) {
    const label = ascii(k).slice(0, 8).padEnd(9);
    wrap(ascii(v), WIDTH - 9).forEach((l, i) => line((i ? ' '.repeat(9) : label) + l));
  }
  rule();
  push(ESC, 0x61, 1); text(slip.footer ?? 'Show this pass at the gate');
  push(LF, LF, LF, LF);
  return Uint8Array.from(b);
}
