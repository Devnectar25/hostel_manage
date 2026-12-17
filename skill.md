# How to print passes (for gate staff and admins)

## First time on a phone

1. Install the new APK (`Hostel-app-debug.apk`).
2. Switch the printer on and pair it in **Android Settings › Bluetooth** (PIN is usually `0000` or `1234`).
3. In the app open **Gate**, open any pass and tap **Print**. Tap **Find printers**.
4. Allow **Nearby devices** when Android asks.
5. Tap **Connect** next to the printer. The app remembers it and reconnects by itself next time.

USB printers: plug in with an OTG cable, tap **Find printers**, **Connect**, and allow USB access.
Wi-Fi/LAN printers: enter the printer's IP address (port 9100).

## Printing

| What | Where |
|---|---|
| Visitor pass | Gate › Visitors: after *Check in* the pass opens. Tap **Print pass**. The QR icon on the row reopens it. |
| Leave pass | Gate › Leave passes: the printer icon on an approved or out leave. |
| Break pass | Gate › **Short break**: choose the resident, reason and minutes. The print dialog opens after saving. The printer icon on the Breaks tab reprints. |

On a computer or phone browser, the print dialog has a **Printer** box:

- **Bluetooth** (Chrome or Edge): tap **Connect printer**, choose the printer in the list, then **Print**.
  The browser keeps the printer connected until the page is closed.
- **Cable**: **Print** opens the normal print dialog with a 58 mm slip. Choose the thermal printer there.

If the printer is not in the Bluetooth list, switch it off and on and disconnect it from any phone. If it
still does not appear, it only has classic Bluetooth: use the Android app or Cable.

## Break rules

The owner or manager sets them in **Settings › Rules › Breaks**: the hours breaks are allowed (default 06:00 to
22:00), the longest break, breaks and minutes per day, the wait between breaks, the late grace, and stopping breaks
after late returns. When a rule stops a break, the form says which rule and what is still allowed.

## When a resident comes back from a break

Scan the slip's QR code (or type the code) and tap **Back from break**. Scanning the resident's ID card and
choosing **Coming in** also ends the break. Returns more than 5 minutes after "Back by" are marked late.

## If printing fails

| Message | Do this |
|---|---|
| Bluetooth is off | Tap **Open Bluetooth settings**, turn it on, try again. |
| Allow "Nearby devices" | Android Settings › Apps › Nestway › Permissions › Nearby devices. |
| Could not connect | Printer on and charged? Close to the phone? Not connected to another phone? |
| Out of paper / cover open | Load paper or close the cover, then **Try again**. |
| Sent to the printer, check the slip | Some models do not confirm. If no slip came out, **Try again**. |
| Thermal printing does not work on this phone | Print from a computer. |
