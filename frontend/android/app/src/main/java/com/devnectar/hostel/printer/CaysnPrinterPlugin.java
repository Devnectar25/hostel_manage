package com.devnectar.hostel.printer;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.PendingIntent;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.hardware.usb.UsbConstants;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbManager;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import com.caysn.autoreplyprint.AutoReplyPrint;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.sun.jna.Pointer;
import com.sun.jna.ptr.LongByReference;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONArray;

/**
 * Prints pass slips (visitor, leave and break passes) on a Caysn 2-inch (58 mm) thermal printer through the Caysn
 * AutoReplyPrint SDK (android/app/libs/autoreplyprint.aar). Every SDK call runs on one background thread, so calls never
 * overlap and the web page never waits on the printer. One printer connection is kept open and reused.
 *
 * Error codes sent to the page: NOT_SUPPORTED, NO_PERMISSION, BT_OFF, NOT_FOUND, CONNECT_FAILED, NOT_CONNECTED, BUSY,
 * NO_PAPER, COVER_OPEN, PRINTER_ERROR, WRITE_FAILED, BAD_DATA, USB_DENIED.
 */
@CapacitorPlugin(name = "CaysnPrinter", permissions = { @Permission(alias = "bluetooth", strings = { Manifest.permission.BLUETOOTH_CONNECT }) })
public class CaysnPrinterPlugin extends Plugin {

    private static final String USB_PERMISSION = "com.devnectar.hostel.USB_PRINTER_PERMISSION";
    /** 58 mm paper: 384 dots across, 32 characters of the standard font (12 x 24 dots). */
    private static final int DOTS = 384;
    private static final int CHARS = 32;

    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final AtomicBoolean printing = new AtomicBoolean(false);
    private volatile Pointer handle = Pointer.NULL;
    private volatile String connectedType = null;
    private volatile String connectedName = null;
    private volatile long errorStatus = -1; // from the printer's automatic status reports; -1 until the first report
    private volatile long infoStatus = -1;

    // The SDK calls these from its own threads. They are fields so the garbage collector keeps them while registered.
    private final AutoReplyPrint.CP_OnPortClosedEvent_Callback closed = new AutoReplyPrint.CP_OnPortClosedEvent_Callback() {
        @Override
        public void CP_OnPortClosedEvent(Pointer h, Pointer data) {
            if (h != null && h.equals(handle)) { handle = Pointer.NULL; errorStatus = -1; infoStatus = -1; sendState(); }
        }
    };
    private final AutoReplyPrint.CP_OnPrinterStatusEvent_Callback status = new AutoReplyPrint.CP_OnPrinterStatusEvent_Callback() {
        @Override
        public void CP_OnPrinterStatusEvent(Pointer h, long error, long info, Pointer data) {
            if (h != null && h.equals(handle)) { errorStatus = error; infoStatus = info; sendState(); }
        }
    };
    private boolean callbacksAdded = false;

    private AutoReplyPrint sdk() {
        AutoReplyPrint s = AutoReplyPrint.INSTANCE;
        if (!callbacksAdded) {
            s.CP_Port_AddOnPortClosedEvent(closed, Pointer.NULL);
            s.CP_Printer_AddOnPrinterStatusEvent(status, Pointer.NULL);
            callbacksAdded = true;
        }
        return s;
    }

    @Override
    protected void handleOnDestroy() {
        worker.execute(() -> {
            if (handle != Pointer.NULL) AutoReplyPrint.INSTANCE.CP_Port_Close(handle);
            handle = Pointer.NULL;
            if (callbacksAdded) {
                AutoReplyPrint.INSTANCE.CP_Port_RemoveOnPortClosedEvent(closed);
                AutoReplyPrint.INSTANCE.CP_Printer_RemoveOnPrinterStatusEvent(status);
            }
        });
        worker.shutdown();
    }

    /* ---------- devices ---------- */

    private boolean needsBluetoothPermission() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && getPermissionState("bluetooth") != PermissionState.GRANTED;
    }

    /** Paired Bluetooth printers and attached USB printers. Asks for the Bluetooth permission (Android 12+) first. */
    @PluginMethod
    public void getDevices(PluginCall call) {
        if (needsBluetoothPermission()) { requestPermissionForAlias("bluetooth", call, "afterBluetoothPermission"); return; }
        worker.execute(() -> call.resolve(listDevices()));
    }

    @PermissionCallback
    private void afterBluetoothPermission(PluginCall call) {
        if (needsBluetoothPermission()) { call.reject("Allow Nearby devices for this app to use a Bluetooth printer", "NO_PERMISSION"); return; }
        worker.execute(() -> call.resolve(listDevices()));
    }

    @SuppressLint("MissingPermission") // checked in needsBluetoothPermission()
    private JSObject listDevices() {
        JSArray devices = new JSArray();
        String bluetooth = "unsupported";
        BluetoothManager bm = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        BluetoothAdapter adapter = bm == null ? null : bm.getAdapter();
        if (adapter != null) {
            if (needsBluetoothPermission()) bluetooth = "no-permission";
            else if (!adapter.isEnabled()) bluetooth = "off";
            else {
                bluetooth = "on";
                for (BluetoothDevice d : adapter.getBondedDevices()) {
                    JSObject o = new JSObject();
                    o.put("type", "bluetooth"); o.put("id", d.getAddress()); o.put("name", d.getName() == null ? d.getAddress() : d.getName());
                    devices.put(o);
                }
            }
        }
        for (UsbDevice d : usbPrinters()) {
            JSObject o = new JSObject();
            o.put("type", "usb"); o.put("id", d.getDeviceName());
            String name = d.getProductName();
            o.put("name", name == null || name.trim().isEmpty() ? "USB printer" : name);
            devices.put(o);
        }
        JSObject out = new JSObject();
        out.put("devices", devices); out.put("bluetooth", bluetooth);
        return out;
    }

    /** USB devices with a printer interface (USB class 7). */
    private List<UsbDevice> usbPrinters() {
        List<UsbDevice> list = new ArrayList<>();
        UsbManager um = (UsbManager) getContext().getSystemService(Context.USB_SERVICE);
        if (um == null) return list;
        for (UsbDevice d : um.getDeviceList().values()) {
            for (int i = 0; i < d.getInterfaceCount(); i++) {
                if (d.getInterface(i).getInterfaceClass() == UsbConstants.USB_CLASS_PRINTER) { list.add(d); break; }
            }
        }
        return list;
    }

    @PluginMethod
    public void openBluetoothSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_BLUETOOTH_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    /* ---------- connection ---------- */

    /** Opens the printer: { type: 'bluetooth' | 'usb' | 'network', id (Bluetooth address, USB device name or IP), port }. */
    @PluginMethod
    public void connect(PluginCall call) {
        String type = call.getString("type", ""); String id = call.getString("id", "");
        if (type.equals("bluetooth") && needsBluetoothPermission()) { requestPermissionForAlias("bluetooth", call, "afterConnectPermission"); return; }
        worker.execute(() -> open(call, type, id, call.getInt("port", 9100)));
    }

    @PermissionCallback
    private void afterConnectPermission(PluginCall call) {
        if (needsBluetoothPermission()) { call.reject("Allow Nearby devices for this app to use a Bluetooth printer", "NO_PERMISSION"); return; }
        worker.execute(() -> open(call, call.getString("type", ""), call.getString("id", ""), call.getInt("port", 9100)));
    }

    @SuppressLint("MissingPermission")
    private void open(PluginCall call, String type, String id, int port) {
        try {
            if (handle != Pointer.NULL && type.equals(connectedType) && id.equals(connectedName) && sdk().CP_Port_IsOpened(handle)) { call.resolve(state()); return; }
            closePort();
            Pointer h = Pointer.NULL;
            switch (type) {
                case "bluetooth": {
                    BluetoothManager bm = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
                    BluetoothAdapter adapter = bm == null ? null : bm.getAdapter();
                    if (adapter == null) { call.reject("This phone has no Bluetooth", "NOT_SUPPORTED"); return; }
                    if (!adapter.isEnabled()) { call.reject("Bluetooth is off. Turn it on and try again", "BT_OFF"); return; }
                    if (!BluetoothAdapter.checkBluetoothAddress(id)) { call.reject("Choose a printer", "NOT_FOUND"); return; }
                    h = sdk().CP_Port_OpenBtSpp(id, 1);
                    break;
                }
                case "usb": {
                    UsbDevice device = null;
                    for (UsbDevice d : usbPrinters()) if (d.getDeviceName().equals(id) || id.isEmpty()) { device = d; break; }
                    if (device == null) { call.reject("The USB printer is not plugged in", "NOT_FOUND"); return; }
                    // The SDK does not ask for USB access itself; it fails with "No Permission". Ask Android first.
                    if (!askUsbPermission(device)) { call.reject("USB access to the printer was not allowed", "USB_DENIED"); return; }
                    String[] names = AutoReplyPrint.CP_Port_EnumUsb_Helper.EnumUsb();
                    h = sdk().CP_Port_OpenUsb(names != null && names.length > 0 && !names[0].isEmpty() ? names[0] : "USB", 1);
                    break;
                }
                case "network": {
                    if (!id.matches("^\\d{1,3}(\\.\\d{1,3}){3}$")) { call.reject("Enter the printer's IP address, like 192.168.1.87", "BAD_DATA"); return; }
                    h = sdk().CP_Port_OpenTcp(null, id, (short) port, 5000, 1);
                    break;
                }
                default:
                    call.reject("Choose a printer", "NOT_FOUND");
                    return;
            }
            if (h == null || h == Pointer.NULL || Pointer.nativeValue(h) == 0) { call.reject("Could not connect to the printer. Check that it is on and near the phone", "CONNECT_FAILED"); return; }
            handle = h; connectedType = type; connectedName = id; errorStatus = -1; infoStatus = -1;
            call.resolve(state()); sendState();
        } catch (UnsatisfiedLinkError | NoClassDefFoundError t) {
            // The printer SDK's native library could not load on this phone (for example a 16 KB page-size device).
            call.reject("Printing is not supported on this phone", "NOT_SUPPORTED");
        } catch (Throwable t) {
            call.reject("Could not connect to the printer", "CONNECT_FAILED");
        }
    }

    private boolean askUsbPermission(UsbDevice device) throws Exception {
        UsbManager um = (UsbManager) getContext().getSystemService(Context.USB_SERVICE);
        if (um.hasPermission(device)) return true;
        CompletableFuture<Boolean> answer = new CompletableFuture<>();
        BroadcastReceiver receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent i) { answer.complete(i.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false)); }
        };
        ContextCompat.registerReceiver(getContext(), receiver, new IntentFilter(USB_PERMISSION), ContextCompat.RECEIVER_NOT_EXPORTED);
        try {
            // Android fills in the answer, so the intent must be mutable; it names this app, so it is not implicit.
            Intent intent = new Intent(USB_PERMISSION).setPackage(getContext().getPackageName());
            int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0;
            um.requestPermission(device, PendingIntent.getBroadcast(getContext(), 0, intent, flags));
            return answer.get(60, TimeUnit.SECONDS);
        } finally {
            getContext().unregisterReceiver(receiver);
        }
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        worker.execute(() -> { closePort(); call.resolve(state()); sendState(); });
    }

    private void closePort() {
        if (handle != Pointer.NULL) { Pointer h = handle; handle = Pointer.NULL; sdk().CP_Port_Close(h); }
        connectedType = null; connectedName = null; errorStatus = -1; infoStatus = -1;
    }

    @PluginMethod
    public void checkConnection(PluginCall call) {
        worker.execute(() -> { JSObject o = new JSObject(); o.put("connected", isOpen()); call.resolve(o); });
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        worker.execute(() -> call.resolve(state()));
    }

    private boolean isOpen() {
        return handle != Pointer.NULL && sdk().CP_Port_IsOpened(handle);
    }

    /** Connection and paper state. "unknown" when the printer model does not report its status. */
    private JSObject state() {
        JSObject o = new JSObject();
        boolean open = isOpen();
        o.put("connected", open); o.put("type", open ? connectedType : null); o.put("id", open ? connectedName : null);
        o.put("printing", printing.get());
        if (open) {
            LongByReference e = new LongByReference(); LongByReference i = new LongByReference(); LongByReference ts = new LongByReference();
            if (sdk().CP_Printer_GetPrinterStatusInfo(handle, e, i, ts) && ts.getValue() > 0) { errorStatus = e.getValue(); infoStatus = i.getValue(); }
        }
        if (!open || errorStatus < 0) { o.put("ready", open ? "unknown" : "offline"); o.put("problem", null); return o; }
        AutoReplyPrint.CP_PrinterStatus s = new AutoReplyPrint.CP_PrinterStatus(errorStatus, infoStatus);
        String problem = s.ERROR_NOPAPER() ? "NO_PAPER" : s.ERROR_COVERUP() ? "COVER_OPEN" : s.ERROR_OVERHEAT() ? "OVERHEAT" : s.ERROR_OCCURED() ? "PRINTER_ERROR" : null;
        o.put("ready", problem == null ? "ready" : "error"); o.put("problem", problem);
        return o;
    }

    private void sendState() {
        try { notifyListeners("printerState", state()); } catch (Throwable ignored) { /* the page may be gone */ }
    }

    /* ---------- printing ---------- */

    /**
     * Prints one pass slip on 58 mm paper:
     * { code, label, org, facility, name, lines: [[label, value], ...], footer }.
     * Resolves { printed: true } when the printer confirms the slip (CP_Pos_QueryPrintResult), or { printed: false }
     * when every command was accepted but this printer model gives no confirmation.
     */
    @PluginMethod
    public void printBarcode(PluginCall call) {
        String code = call.getString("code", "");
        if (!code.matches("^[A-Z]{2}-[A-Z0-9]{6,20}$")) { call.reject("This pass code cannot be printed", "BAD_DATA"); return; }
        if (!printing.compareAndSet(false, true)) { call.reject("The printer is still printing the last slip", "BUSY"); return; }
        worker.execute(() -> {
            try {
                if (!isOpen()) { call.reject("The printer is not connected", "NOT_CONNECTED"); return; }
                JSObject now = state();
                String problem = now.getString("problem");
                if ("NO_PAPER".equals(problem)) { call.reject("The printer is out of paper", "NO_PAPER"); return; }
                if ("COVER_OPEN".equals(problem)) { call.reject("The printer cover is open", "COVER_OPEN"); return; }
                if (problem != null) { call.reject("The printer reports an error. Check it and try again", "PRINTER_ERROR"); return; }
                if (!writeSlip(call, code)) { call.reject("The printer stopped responding while printing", "WRITE_FAILED"); return; }
                boolean confirmed = sdk().CP_Pos_QueryPrintResult(handle, 20000);
                JSObject o = new JSObject(); o.put("printed", confirmed);
                call.resolve(o);
            } catch (Throwable t) {
                call.reject("Printing failed", "WRITE_FAILED");
            } finally {
                printing.set(false); sendState();
            }
        });
    }

    private boolean writeSlip(PluginCall call, String code) throws Exception {
        AutoReplyPrint p = sdk(); Pointer h = handle; boolean ok = true;
        ok &= p.CP_Pos_ResetPrinter(h);
        ok &= p.CP_Pos_SetAlignment(h, AutoReplyPrint.CP_Pos_Alignment_HCenter);
        ok &= p.CP_Pos_SetTextBold(h, 1);
        ok &= text(p, h, call.getString("org", ""));
        ok &= p.CP_Pos_SetTextBold(h, 0);
        ok &= text(p, h, call.getString("facility", ""));
        ok &= rule(p, h);
        ok &= p.CP_Pos_SetTextBold(h, 1);
        ok &= p.CP_Pos_SetTextScale(h, 1, 1); // double size for the pass type
        ok &= text(p, h, call.getString("label", "PASS"));
        ok &= p.CP_Pos_SetTextScale(h, 0, 0);
        ok &= p.CP_Pos_SetTextBold(h, 0);
        ok &= p.CP_Pos_FeedLine(h, 1);
        // QR code: what the app's gate scanner reads. 8 dots a module keeps a short code about 21 mm wide.
        ok &= p.CP_Pos_SetBarcodeUnitWidth(h, 8);
        ok &= p.CP_Pos_PrintQRCode(h, 0, AutoReplyPrint.CP_QRCodeECC_M, code);
        ok &= p.CP_Pos_FeedLine(h, 1);
        ok &= p.CP_Pos_SetTextBold(h, 1);
        ok &= text(p, h, code);
        ok &= p.CP_Pos_SetTextBold(h, 0);
        // CODE128 for handheld barcode scanners, only when it fits the paper with a margin on both sides.
        if ((35 + 11 * code.length()) * 2 <= DOTS - 24) {
            ok &= p.CP_Pos_SetBarcodeUnitWidth(h, 2);
            ok &= p.CP_Pos_SetBarcodeHeight(h, 64);
            ok &= p.CP_Pos_SetBarcodeReadableTextPosition(h, AutoReplyPrint.CP_Pos_BarcodeTextPrintPosition_None);
            ok &= p.CP_Pos_PrintBarcode(h, AutoReplyPrint.CP_Pos_BarcodeType_CODE128, code);
        }
        ok &= rule(p, h);
        ok &= p.CP_Pos_SetAlignment(h, AutoReplyPrint.CP_Pos_Alignment_Left);
        ok &= p.CP_Pos_SetTextBold(h, 1);
        ok &= text(p, h, call.getString("name", ""));
        ok &= p.CP_Pos_SetTextBold(h, 0);
        JSONArray lines = call.getArray("lines", new JSArray());
        for (int i = 0; i < lines.length(); i++) {
            JSONArray l = lines.optJSONArray(i);
            if (l != null && l.length() >= 2) ok &= text(p, h, pad(l.optString(0), 9) + l.optString(1));
        }
        ok &= rule(p, h);
        ok &= p.CP_Pos_SetAlignment(h, AutoReplyPrint.CP_Pos_Alignment_HCenter);
        ok &= text(p, h, call.getString("footer", "Show this pass at the gate"));
        ok &= p.CP_Pos_FeedLine(h, 4);
        return ok;
    }

    private static boolean rule(AutoReplyPrint p, Pointer h) {
        return p.CP_Pos_PrintText(h, "--------------------------------\r\n");
    }

    /** Prints text in ASCII (the printer's default code page), wrapped to the paper width. Empty text prints nothing. */
    private static boolean text(AutoReplyPrint p, Pointer h, String s) {
        String t = ascii(s);
        if (t.isEmpty()) return true;
        StringBuilder out = new StringBuilder();
        while (t.length() > CHARS) {
            int cut = t.lastIndexOf(' ', CHARS);
            if (cut <= 0) cut = CHARS;
            out.append(t, 0, cut).append("\r\n");
            t = t.substring(cut).trim();
        }
        out.append(t).append("\r\n");
        return p.CP_Pos_PrintText(h, out.toString());
    }

    private static String pad(String s, int n) {
        String t = ascii(s);
        StringBuilder b = new StringBuilder(t);
        while (b.length() < n) b.append(' ');
        return b.toString();
    }

    private static String ascii(String s) {
        if (s == null) return "";
        String t = Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "")
            .replace('–', '-').replace('—', '-').replace("₹", "Rs.").replace('‘', '\'').replace('’', '\'');
        return t.replaceAll("[^\\x20-\\x7E]", "?").trim();
    }
}
