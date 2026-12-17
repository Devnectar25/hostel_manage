// Printing pass slips: visitor, leave and break passes only (GET /slips/:kind/:id decides what can print).
// In the Android app the slip goes to the Caysn 2-inch thermal printer (src/lib/printer.js). In a browser it goes to
// the same printer over Bluetooth (src/lib/webPrinter.js, Chrome and Edge) or, with "Cable", through the print dialog.
import { useEffect, useState } from 'react';
import { Bluetooth, BluetoothConnected, Cable, CheckCircle2, Printer, RefreshCw, Unplug, Wifi } from 'lucide-react';
import { useApi } from '../lib/api.js';
import { isNative } from '../lib/native.js';
import { connectPrinter, disconnectPrinter, findPrinters, hasThermalPrinter, openBluetoothSettings, printPassSlip, savedPrinter, usePrinter } from '../lib/printer.js';
import { toast } from '../lib/toast.js';
import { connectWebPrinter, disconnectWebPrinter, printSlipWeb, setPrintMode, usePrintMode, useWebPrinter, webBluetooth } from '../lib/webPrinter.js';
import { Button, Dialog, Load, Note, cx } from './ui.jsx';

/** "Print pass" for a visitor, leave or break record (`pass`: 'visitors' | 'leaves' | 'breaks'). Opens the print dialog. */
export function PrintPassButton({ pass, id, children = 'Print pass', ...props }) {
  const [open, setOpen] = useState(false);
  return <><Button icon={Printer} onClick={() => setOpen(true)} {...props}>{children}</Button>{open && <PrintPassDialog pass={pass} id={id} onClose={() => setOpen(false)} />}</>;
}

/** Preview of the slip, the printer connection, and printing with a clear result and a retry. */
export function PrintPassDialog({ pass, id, onClose }) {
  const query = useApi(`/slips/${pass}/${id}`, { staleTime: 0 }); const thermal = hasThermalPrinter(); const printer = usePrinter();
  const web = useWebPrinter(); const mode = usePrintMode(); const bluetooth = !thermal && !isNative() && mode === 'bluetooth' && webBluetooth();
  const [result, setResult] = useState(null); // { ok, text } or { error: PrinterError }
  useEffect(() => setResult(null), [mode]);
  const go = async (slip) => {
    setResult(null);
    if (bluetooth) {
      try {
        if (web.status !== 'on' && !web.name) await connectWebPrinter(); // first time: the browser's printer list opens
        await printSlipWeb(slip);
        setResult({ ok: true, text: 'Sent to the printer. Check that the slip came out.' }); toast('Sent to the printer');
      } catch (e) { if (e.code !== 'CANCELLED') setResult({ error: e }); }
      return;
    }
    if (!thermal) { printInBrowser(slip); return; }
    try {
      const r = await printPassSlip(slip);
      setResult({ ok: true, text: r.printed ? 'Printed. Hand the slip over.' : 'Sent to the printer. This printer does not confirm, so check that the slip came out.' });
      toast(r.printed ? 'Pass printed' : 'Sent to the printer');
    } catch (e) { setResult({ error: e }); }
  };
  const footer = query.data && (thermal || !isNative())
    ? <><Button onClick={onClose}>Close</Button><Button kind="primary" icon={result?.error ? RefreshCw : Printer} busy={printer.printing || web.printing || web.status === 'connecting'} disabled={printer.printing || web.printing || (thermal && !printer.connected && !savedPrinter())} onClick={() => go(query.data)}>{result?.error ? 'Try again' : 'Print'}</Button></>
    : <Button onClick={onClose}>Close</Button>;
  return (
    <Dialog title="Print pass" sub={query.data?.name} onClose={onClose} footer={footer}>
      <Load query={query}>{(slip) => (
        <div className="space-y-4">
          <SlipPreview slip={slip} />
          {thermal ? <PrinterPanel /> : isNative() ? <Note tone="warn">Update the app to print on the thermal printer.</Note> : <WebPrinterPanel />}
          {result?.error && <Note tone="bad" title="Not printed">{result.error.message}{result.error.code === 'BT_OFF' && <Button small className="mt-2" icon={Bluetooth} onClick={() => openBluetoothSettings()}>Open Bluetooth settings</Button>}</Note>}
          {result?.ok && <Note tone="good">{result.text}</Note>}
        </div>
      )}</Load>
    </Dialog>
  );
}

/** What the 58 mm slip will look like. */
export function SlipPreview({ slip }) {
  return (
    <div className="mx-auto w-full max-w-[17rem] rounded-xl border border-line bg-white px-4 py-4 text-center font-mono text-[12px] leading-snug text-[#172b3c] shadow-low">
      <p className="font-bold">{slip.org}</p><p>{slip.facility}</p>
      <p className="my-2 border-y border-dashed border-[#cbd8e3] py-1.5 text-[15px] font-bold tracking-wide">{slip.label}</p>
      <img src={`/api/qr?text=${encodeURIComponent(slip.code)}`} alt={`QR code ${slip.code}`} className="mx-auto size-32" />
      <p className="mt-1 text-[14px] font-bold tracking-wider">{slip.code}</p>
      <div className="mt-2 border-t border-dashed border-[#cbd8e3] pt-2 text-left"><p className="font-bold">{slip.name}</p>{slip.lines.map(([k, v]) => <p key={k}><span className="inline-block w-[4.75rem]">{k}</span>{v}</p>)}</div>
    </div>
  );
}

/** In a browser: print over Bluetooth to the thermal printer, or with a cable through the print dialog. */
export function WebPrinterPanel() {
  const web = useWebPrinter(); const mode = usePrintMode(); const canBt = webBluetooth(); const [error, setError] = useState(null);
  const connect = async () => { setError(null); try { toast(`Connected to ${await connectWebPrinter()}`); } catch (e) { if (e.code !== 'CANCELLED') setError(e); } };
  const tab = (value, Icon, label, disabled) => <button type="button" role="radio" aria-checked={mode === value} disabled={disabled} onClick={() => { setPrintMode(value); setError(null); }} className={cx('inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors disabled:opacity-50', mode === value ? 'bg-surface text-brand-text shadow-low' : 'text-soft hover:text-ink')}><Icon className="size-4" aria-hidden />{label}</button>;
  const status = { on: ['bg-good-wash text-good', `Connected: ${web.name}`], connecting: ['bg-brand-wash text-brand-text', 'Connecting…'], off: ['bg-sunken text-soft', web.name ? `Not connected (${web.name})` : 'Not connected'] }[web.status];
  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 font-semibold"><Printer className="size-5" aria-hidden />Printer</p>
        <div role="radiogroup" aria-label="How to print" className="flex min-w-56 gap-1 rounded-xl bg-sunken p-1">{tab('bluetooth', Bluetooth, 'Bluetooth', !canBt)}{tab('cable', Cable, 'Cable')}</div>
      </div>
      {mode === 'bluetooth' && canBt ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span role="status" className={cx('inline-flex min-w-0 flex-1 items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold', status[0])}><span aria-hidden className={cx('size-2 shrink-0 rounded-full bg-current', web.status === 'connecting' && 'animate-pulse')} /><span className="truncate">{status[1]}</span></span>
          {web.status === 'on' ? <Button small icon={Unplug} onClick={() => disconnectWebPrinter()}>Disconnect</Button>
            : <Button small kind="primary" icon={web.status === 'connecting' ? undefined : BluetoothConnected} busy={web.status === 'connecting'} onClick={connect}>{web.status === 'connecting' ? 'Connecting…' : 'Connect printer'}</Button>}
        </div>
      ) : <p className="mt-3 text-sm text-soft">{canBt ? 'Prints with this computer\'s print dialog. Choose the thermal printer there.' : 'This browser cannot use Bluetooth printers (use Chrome or Edge). Print goes through the print dialog.'}</p>}
      {mode === 'bluetooth' && canBt && web.status === 'off' && <p className="mt-2 text-xs text-soft">Switch the printer on. If it is not in the list, disconnect it from any phone and try again.</p>}
      {error && <Note tone="bad" className="mt-3">{error.message}</Note>}
    </section>
  );
}

const ICON = { bluetooth: Bluetooth, usb: Cable, network: Wifi };
/** Printer status, the printers this phone can use, and connect / disconnect. */
export function PrinterPanel() {
  const printer = usePrinter(); const [found, setFound] = useState(null); const [busy, setBusy] = useState(null); const [error, setError] = useState(null); const [ip, setIp] = useState('');
  const last = savedPrinter();
  const look = async () => { setError(null); setBusy('find'); try { setFound(await findPrinters()); } catch (e) { setError(e); } finally { setBusy(null); } };
  const connect = async (d) => { setError(null); setBusy(d.id); try { await connectPrinter(d); toast(`Connected to ${d.name}`); } catch (e) { setError(e); } finally { setBusy(null); } };
  const name = printer.connected ? (last?.id === printer.id ? last.name : printer.id) : null;
  const problem = { NO_PAPER: 'Out of paper', COVER_OPEN: 'Cover open', OVERHEAT: 'Too hot', PRINTER_ERROR: 'Printer error' }[printer.problem];
  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center gap-3">
        <span aria-hidden className={cx('grid size-10 shrink-0 place-items-center rounded-xl', printer.connected ? 'bg-good-wash text-good' : 'bg-sunken text-soft')}>{printer.connected ? <CheckCircle2 className="size-5" /> : <Printer className="size-5" />}</span>
        <div className="min-w-0 flex-1" role="status">
          <p className="font-semibold">{printer.connected ? `Connected: ${name}` : 'No printer connected'}</p>
          <p className={cx('text-sm', problem ? 'text-bad' : 'text-soft')}>{printer.connected ? problem ?? (printer.ready === 'ready' ? 'Ready to print' : 'Connected') : last ? `Last used: ${last.name}. It connects when you print.` : 'Find your printer below.'}</p>
        </div>
        {printer.connected ? <Button small icon={Unplug} onClick={() => disconnectPrinter().catch((e) => setError(e))}>Disconnect</Button> : <Button small icon={RefreshCw} busy={busy === 'find'} onClick={look}>Find printers</Button>}
      </div>
      {!printer.connected && found && (
        <div className="mt-3 space-y-2">
          {found.bluetooth === 'off' && <Note tone="warn">Bluetooth is off. <button type="button" className="font-semibold underline" onClick={() => openBluetoothSettings()}>Open Bluetooth settings</button></Note>}
          {found.devices.length ? <ul className="divide-y divide-line rounded-xl border border-line">{found.devices.map((d) => { const Icon = ICON[d.type]; return (
            <li key={`${d.type}:${d.id}`} className="flex items-center gap-3 px-3 py-2.5"><Icon className="size-4 shrink-0 text-soft" aria-hidden /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{d.name}</span><span className="block truncate text-xs text-soft">{d.type === 'usb' ? 'USB' : d.id}</span></span><Button small kind="primary" busy={busy === d.id} disabled={Boolean(busy)} onClick={() => connect(d)}>Connect</Button></li>
          ); })}</ul> : found.bluetooth === 'on' && <p className="text-sm text-soft">No paired printer. Pair the printer in <button type="button" className="font-semibold text-brand-text underline" onClick={() => openBluetoothSettings()}>Bluetooth settings</button> (the PIN is usually 0000 or 1234), then find printers again.</p>}
          <details className="rounded-xl border border-line px-3 py-2"><summary className="text-sm font-medium">Network printer</summary>
            <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); connect({ type: 'network', id: ip.trim(), name: ip.trim() }); }}><input className="input" inputMode="decimal" placeholder="Printer IP, like 192.168.1.87" aria-label="Printer IP address" value={ip} onChange={(e) => setIp(e.target.value)} /><Button type="submit" small busy={busy === ip.trim()} disabled={!ip.trim()}>Connect</Button></form>
          </details>
        </div>
      )}
      {error && <Note tone="bad" className="mt-3">{error.message}</Note>}
    </section>
  );
}

const esc = (s) => String(s ?? '').replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Prints the slip with the browser's print dialog (computers and phone browsers). */
function printInBrowser(slip) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(slip.label)} ${esc(slip.code)}</title><style>
    @page { margin: 8mm } body { margin: 0; font: 12px/1.45 ui-monospace, Menlo, Consolas, monospace; color: #000 } .slip { width: 58mm; margin: 0 auto; text-align: center }
    .b { font-weight: 700 } .t { font-size: 16px; font-weight: 700; border-top: 1px dashed #000; border-bottom: 1px dashed #000; padding: 1.5mm 0; margin: 2mm 0 } img { width: 34mm; height: 34mm; margin-top: 1mm }
    .code { font-size: 15px; font-weight: 700; letter-spacing: .08em } .rows { text-align: left; border-top: 1px dashed #000; margin-top: 2mm; padding-top: 2mm } .rows span { display: inline-block; width: 19mm }
    .foot { border-top: 1px dashed #000; margin-top: 2mm; padding-top: 2mm }
  </style></head><body><div class="slip"><div class="b">${esc(slip.org)}</div><div>${esc(slip.facility)}</div><div class="t">${esc(slip.label)}</div>
    <img src="/api/qr?text=${encodeURIComponent(slip.code)}" alt=""><div class="code">${esc(slip.code)}</div>
    <div class="rows"><div class="b">${esc(slip.name)}</div>${slip.lines.map(([k, v]) => `<div><span>${esc(k)}</span>${esc(v)}</div>`).join('')}</div><div class="foot">Show this pass at the gate</div></div></body></html>`;
  const frame = document.createElement('iframe'); frame.title = 'Pass slip'; frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  frame.onload = async () => {
    await Promise.all([...frame.contentDocument.images].map((img) => (img.complete ? null : new Promise((ok) => { img.onload = ok; img.onerror = ok; }))));
    frame.contentWindow.focus(); frame.contentWindow.print(); setTimeout(() => frame.remove(), 60_000);
  };
  frame.srcdoc = html; document.body.appendChild(frame);
}
