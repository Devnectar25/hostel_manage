# Pass printing: progress

Updated 15 Dec 2026.

## Done

- [x] Checked the Caysn SDK (`autoreplyprint.aar`, its documentation and sample app); only methods found there are used.
- [x] Capacitor plugin `CaysnPrinter`: devices, connect over Bluetooth, USB and network, disconnect, status, print, events.
- [x] Shared printer state and auto-reconnect to the last printer (`src/lib/printer.js`).
- [x] Reusable UI: `PrintPassButton`, `PrintPassDialog`, `SlipPreview`, `PrinterPanel` (`src/components/Printer.jsx`).
- [x] `GET /api/slips/:kind/:id`: one server-made slip for visitor, leave and break passes.
- [x] New **Breaks** module: create (logs out), print, scan the slip or ID to end (logs in), late marking, permissions, nav entry, Gate tab.
- [x] Printing added only to Visitors, Leave and Breaks.
- [x] Browser printing: **Bluetooth** (Web Bluetooth to the Caysn BLE service, ESC/POS slip) or **Cable** (print dialog, 58 mm slip).
- [x] Debug APK built: `HM/Hostel-app-debug.apk`.

## Tested

- Backend `npm test`: 81 of 81 pass. This includes a new breaks and slips test: create, slip, scan, back, a used pass returning 409, the ID scan ending a break, visitor and leave slips, resident 403, another hostel 404, invoices 404, and Security permissions.
- Android: the plugin compiles against the SDK, the APK builds, and the native libraries are packaged for all 4 ABIs.
- Browser (Playwright, gate login, separate test database):
  - Breaks tab and *Short break* form;
  - print preview shows `BREAK PASS` and the code;
  - browser slip prints once with the QR loaded;
  - scanning the code then *Back from break* gives status `back`;
  - leave pass prints from the Leave tab;
  - phone layout works;
  - browser Bluetooth against a simulated printer: Connect printer shows "Connecting…" then "Connected". Print sends 400 bytes in 20-byte writes (reset, QR, code, CODE128 `{B…`, label padding), then the "Sent to the printer" note. Cable mode switches to the print dialog.

## Not tested yet: needs the real printer

- [ ] Pairing and connecting over Bluetooth, USB (OTG) and network.
- [ ] Slip quality: QR size, CODE128 width and the scanner reading the printed QR.
- [ ] Paper-out and cover-open detection (depends on the printer model reporting status).
- [ ] Whether this model confirms prints (`printed: true`) or the app shows "check the slip".
- [ ] Reconnect after the printer is switched off and on.
- [ ] Browser Bluetooth: whether this printer shows in Chrome's Bluetooth list (it must support BLE) and prints the ESC/POS QR and barcode.

## Known issues

- The vendor's `libautoreplyprint.so` uses 4 KB page alignment. Phones with 16 KB memory pages (some Android 15+ devices) cannot load it. The app then shows "Thermal printing does not work on this phone" and browser printing still works. Google Play also requires 16 KB support for new updates, so ask Caysn for a 16 KB-aligned SDK build before publishing there.
- The SDK adds about 10 MB to the APK (native libraries for 4 CPU types). An arm-only build could drop the x86 libraries.
- The printed slip is plain ASCII. Names in other scripts print with `?` in place of those characters.

# Database guards (validation inside Postgres): progress

## Done
- Analysed the existing code. There were no stored procedures, only seven SQL helper functions. All validation ran in the API's engine, using the field rules shared with the web forms. The database enforced only foreign keys and unique indexes.
- Chose generated guards instead of a hand-written procedure for every API, so there is one source of rules and no API or frontend change. See tech.md, "Database guards".
- `backend/src/core/guards.js`: a validation trigger for every resource table, plus the helpers `hm_fail`, `hm_is_date`, `hm_is_timestamp`, `hm_array`, `hm_object`, `hm_erasing` and `withErasure()`.
- Wired the guards in:
  - `syncSchema()` installs them;
  - the database worker passes back the failing column;
  - `engine.translate()` and the app's error handler map `HM400`, `23505` and `23503` to the API's normal 400 and 409 answers.
- Field flags for values the server writes legitimately, found by running the full test suite with the guards on:
  - `users.email` / `users.phone` / `users.role_id` → `serverOptional` (platform, resident and parent logins);
  - `payments.resident_id` → `serverOptional` (guest-house payments);
  - `roles.level` → `serverMax: 3` (Owner);
  - `fines.amount` → `serverMin: 0` (waived).
- The retention job runs inside `withErasure()`.
- Security review of SQL building: every query is parameterised. Table and column names in SQL come from code, or are checked against a fixed list before use. No unsafe dynamic SQL.

## Tested
- Backend `npm test`: 95 of 95 pass. This is the 89 existing tests unchanged, plus 6 new ones:
  - the guards on key tables, with valid rows and 12 kinds of invalid value giving the API's exact message;
  - cross-customer facility, role and facility-list references;
  - updates that check only changed columns;
  - rollback of a two-step transaction;
  - duplicates through the API (409) and direct SQL (`23505`);
  - the erasure window opening and closing;
  - SQL injection strings in search, sort, filters, ids, option search, the audit search, resource names and sign-in. Every case gives no server error, no leaked columns and no rows from another customer, and the tables stay intact.
- The one existing test that planted bad data with direct SQL now also checks that the database refuses it, then plants the row with the guard paused.
- The full demo seed loads on a fresh database through the guards.
- Speed: 2,000 single-row updates took 171–181 ms with the guards and 157 ms without; 2,000 inserts took 158–162 ms with and 133 ms without.

## To watch after deploying
- [ ] Server paths that the tests do not cover may write a value the guard refuses. The user would see a 400 "Please check the highlighted fields" naming the field. Fix it with a field flag (`serverOptional`, `serverMin` or `serverMax`), not by removing the guard.
- [ ] The first start after deploying installs about 66 trigger functions, once. Later starts skip it because the schema hash is unchanged.
