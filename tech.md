# Pass printing on the Caysn 2-inch thermal printer

Printing is **only** for pass slips with a scannable code:

| Pass | Code | Printed from | Printable while status is |
|---|---|---|---|
| Visitor pass | `VS-…` | Gate › Visitors (pass dialog), visitor record | approved, expected, waiting, inside |
| Leave pass | `LV-…` | Gate › Leave passes (print icon), leave record (staff) | approved, out |
| Break pass | `BR-…` | Gate › Breaks (print icon), right after "Short break" is saved, break record | out |

Nothing else (receipts, invoices, reports) prints on the thermal printer.

## Architecture

```
Gate page / record drawer
  └─ <PrintPassButton pass="visitors|leaves|breaks" id>      src/components/Printer.jsx
       └─ <PrintPassDialog>  ── GET /api/slips/:kind/:id ──►  backend app.js (SLIPS)
            │                    { label, code, org, facility, name, lines }
            ├─ APK with the plugin: printPassSlip(slip)          src/lib/printer.js
            │     └─ Capacitor bridge "CaysnPrinter"
            │          └─ CaysnPrinterPlugin.java (one worker thread)
            │               └─ Caysn AutoReplyPrint SDK (JNA + libautoreplyprint.so)
            │                    └─ printer over Bluetooth SPP, USB or Wi-Fi/LAN (TCP 9100)
            ├─ Browser, Bluetooth: printSlipWeb(slip)              src/lib/webPrinter.js
            │     └─ Web Bluetooth (Chrome/Edge) → Caysn BLE service → ESC/POS bytes in 20-byte writes
            └─ Browser, Cable (or old APK): printInBrowser(slip) → 58 mm HTML slip → system print dialog
```

### Browser Bluetooth (`src/lib/webPrinter.js`)

- The print dialog shows a **Printer** box with **Bluetooth / Cable**. The choice is saved in `localStorage`
  (`printer:web-mode`). Bluetooth is the default where the browser supports it.
- **Connect printer** opens the browser's Bluetooth list. All nearby devices are listed, because many printers do
  not advertise their service. The app then looks for the Caysn BLE service `e7810a71-73ae-499d-8c15-faa9aef0c3f2`
  and write characteristic `bef8d6c9-9c21-4c9e-b632-bd58c1009f9f` (both read from the SDK's `NZBleIO` class).
  Four common 58 mm printer services are the fallback.
- The slip is built as ESC/POS: reset, centre, bold, double size, QR (`GS ( k`, model 2, size 8, ECC M),
  CODE128 set B (`GS k 73`, only when it fits), text, and 4 line feeds.
- BLE gives no print confirmation, so the dialog says "Sent to the printer. Check that the slip came out."
- Works in Chrome and Edge on computers and Android over HTTPS or localhost. It does not work in Safari or
  Firefox, so those browsers get Cable only. The printer must support Bluetooth Low Energy: a printer that only
  has classic Bluetooth never appears in the browser's list (the Android app reaches it through the plugin).

The slip content always comes from the server, so the app can never print a code that the
server would not accept at the gate.

## Backend

- `breaks` resource (`backend/src/modules/gate.js`): resident, reason, minutes allowed (5–240),
  status `out | back | cancelled`, `out_at`, `due_back`, `back_at`, `late`, `late_minutes`, secret `code`.
  Creating a break logs the resident **out** at the gate; *Back from break* or *Cancel break* logs them **in**.
  A break is late when it ends more than the grace minutes after `due_back`.
- Break rules (**Settings › Rules › Breaks**, per facility or shared), checked when a break is created:
  | Rule | Default | Error the guard sees |
  |---|---|---|
  | Breaks allowed from / everyone back by | 06:00 / 22:00 | "Breaks are allowed only from 06:00 to 22:00" |
  | Break must end by the back-by time | – | "Everyone must be back by 22:00, so this break can be at most 30 minutes" |
  | Longest break | 60 min | "A break can be at most 60 minutes" |
  | Breaks per resident per day (0 = no limit) | 3 | "… has already taken 3 breaks today. The limit is 3" |
  | Total break time per day (0 = no limit) | 120 min | "… has 20 minutes of breaks left today" |
  | Wait between two breaks | 0 min | "… came back from a break at 10:50. The next break can start at 11:20" |
  | Late return grace | 5 min | (marks the break late) |
  | Stop breaks after N late returns in 30 days (0 = never) | 0 | "… came back late 2 times in the last 30 days, so breaks are stopped for now" |

  Cancelled breaks do not count. A window like 22:00 to 06:00 (across midnight) also works.
- Scanning `BR-…` at the gate finds the break (`KINDS` in gate.js). Scanning the resident's own ID
  (`RS-…`) and choosing *Coming in* also ends an open break.
- `GET /api/slips/:kind/:id` (staff only). It checks the user can view the record (facility rules
  included), returns 409 when the pass is no longer in use, and returns no phone numbers or ID details.
- Permissions: new module `breaks`. Warden manages it; Security (gate) can view, create, edit and export.
  Existing roles get `breaks` = their `visitors` rights once, through the `migrated:breaks` marker.

## Native plugin (`android/app/src/main/java/com/devnectar/hostel/printer/CaysnPrinterPlugin.java`)

| Method | Arguments | Result |
|---|---|---|
| `getDevices` | – | `{ bluetooth: 'on'/'off'/'unsupported', devices: [{ type, id, name }] }` (paired Bluetooth printers and USB printer-class devices) |
| `openBluetoothSettings` | – | opens Android Bluetooth settings for pairing |
| `connect` | `{ type: 'bluetooth'/'usb'/'network', id, port? }` | state |
| `disconnect` | – | state |
| `checkConnection` | – | `{ connected }` |
| `getStatus` | – | `{ connected, type, id, printing, ready: 'ready'/'unknown'/'offline'/'error', problem }` |
| `printBarcode` | `{ code, label, org, facility, name, lines, footer }` | `{ printed }` |

Event `printerState` is sent on every connect, disconnect, port close and status change.

SDK calls used (all checked against the SDK's `AutoReplyPrint` interface and its sample app):
`CP_Port_OpenBtSpp`, `CP_Port_OpenUsb`, `CP_Port_OpenTcp`, `CP_Port_IsOpened`, `CP_Port_Close`,
`CP_Port_EnumUsb_Helper.EnumUsb`, `CP_Port_AddOnPortClosedEvent`, `CP_Printer_AddOnPrinterStatusEvent`,
`CP_Printer_GetPrinterStatusInfo`, `CP_PrinterStatus`, `CP_Pos_ResetPrinter`, `CP_Pos_SetAlignment`,
`CP_Pos_SetTextBold`, `CP_Pos_SetTextScale`, `CP_Pos_PrintText`, `CP_Pos_PrintQRCode`,
`CP_Pos_SetBarcodeUnitWidth`, `CP_Pos_SetBarcodeHeight`, `CP_Pos_SetBarcodeReadableTextPosition`,
`CP_Pos_PrintBarcode` (CODE128), `CP_Pos_FeedLine`, `CP_Pos_QueryPrintResult`.

### Slip layout (58 mm, 384 dots, 32 characters a line)

Organisation (bold) · facility · rule · pass label (double size) · **QR code** (the app's scanner reads QR) ·
code in bold · CODE128 barcode when it fits the width · rule · name and detail lines · rule · footer · feed.

### Safety rules in the plugin

- Only codes like `VS-ABC123…` are accepted (`^[A-Z]{2}-[A-Z0-9]{6,20}$`).
- One print at a time (`BUSY`); the JS side also holds a lock so a double tap prints once.
- Paper, cover and overheat state is checked before printing when the printer reports it.
- `printed: true` only when the printer confirms the slip (`CP_Pos_QueryPrintResult`, 20 s).
  `printed: false` means every command was accepted but this model gave no confirmation; the app then
  asks the guard to check the slip. No success is ever reported without the printer accepting the data.
- All SDK calls run on one background thread; text is reduced to plain ASCII for the printer font.

### Error codes

`NO_PERMISSION`, `BT_OFF`, `NOT_FOUND`, `CONNECT_FAILED`, `NOT_CONNECTED`, `BUSY`, `NO_PAPER`,
`COVER_OPEN`, `PRINTER_ERROR`, `WRITE_FAILED`, `USB_DENIED`, `BAD_DATA`, `NOT_SUPPORTED`.
Messages for each are in `src/lib/printer.js`.

## Android setup

- `android/app/libs/autoreplyprint.aar` (from the vendor SDK; `.gitignore` keeps this one `.aar`).
- `build.gradle`: `implementation files('libs/autoreplyprint.aar')`; packaging drops JNA's desktop
  libraries and the SDK's `.java` sources.
- `AndroidManifest.xml`: `BLUETOOTH_CONNECT` (Android 12+, asked when needed), Bluetooth and USB-host
  features marked not required.
- `proguard-rules.pro`: keeps `com.sun.jna`, `com.caysn.autoreplyprint`, `com.lvrenyang`.
- `MainActivity.java`: `registerPlugin(CaysnPrinterPlugin.class)`.
- `MainActivity.java` also registers `AppSettingsPlugin` (`AppSettings.open({ page: 'app' | 'location' })`), which opens the app's page or the Location switch in Android Settings. `lib/native.js` exposes it as `canOpenSettings()` / `openAppSettings(page)`. The facility form's location button (`LocationPicker.jsx`) uses it after Android has refused the location permission for good. In the app that button reads the position through `@capacitor/geolocation`, so every tap shows Android's permission prompt again while Android still allows it. In a browser it detects a blocked site with `navigator.permissions` and says where to unblock it. Once location is allowed again, it continues without another tap.
- No sample keystores or credentials from the SDK archive are used.

## Building the APK

```bash
cd frontend
npm run android:apk          # web build, cap sync, gradle assembleDebug (Java 21)
cp android/app/build/outputs/apk/debug/app-debug.apk ../../Hostel-app-debug.apk
```

The APK loads the live site, so web changes (Printer dialog, Gate page) reach phones after the
frontend is deployed. The plugin itself needs this new APK installed.

## Cameras (CCTV live view)

- Backend: `src/modules/cameras.js` adds the `cameras` resource (facility-scoped, module `cameras`). Its fields are name, area, stream type (`hls`, `mjpeg`, `snapshot`, `embed`), stream address, refresh seconds, order on screen and status. The server stores only the address; video goes straight from the camera, NVR or gateway to the browser. Role templates give Warden and Security `view`. A one-time migration (`migrated:cameras` in `app.js`) gives existing roles with facilities `edit` full rights, and roles that handle visitors or approve attendance `view`. Deleting a facility also deletes its cameras.
- Frontend: `src/pages/Cameras.jsx` at `/cameras` (nav: Daily work › Cameras, tabs "Live view" and "Cameras"). HLS plays in the browser's own player where it has one, and otherwise through `hls.js`, which is loaded only on this page. MJPEG plays as an image stream; snapshots refresh off screen so they don't flicker; `embed` shows an NVR or gateway page in a sandboxed iframe. Feeds stop when scrolled off screen or when the tab is hidden. `http://` addresses show a warning, because a secure page can't load them.
- Cameras normally give RTSP, which browsers can't play. A gateway such as go2rtc or MediaMTX on the hostel network turns RTSP into HLS, MJPEG or a web player page, served over https.

## Platform console (subscription plans, team roles)
- `frontend/src/pages/Platform.jsx`: left side menu (SideNav) with Overview, Customers (`/r/vendors`), Subscription plans (`/plans`), Support access, Team and sub-admins, Activity and System health. Each page shows only if `me.platform.can` has its permission; a phone gets a scrolling tab row instead.
- Plans are the `plans` resource (`backend/src/modules/platform.js`), with price, trial days, facility limit and a list of features (`modules`). The basics in `CORE_MODULES` are always included. `setupPlans()` creates Trial, Standard and Premium on an empty table and links existing customers by their old `plan` code.
- Plan gating: `buildContext` removes the modules a customer's plan leaves out from every staff role, owners included, and `/me` returns `plan_modules`. On the web, `can()` trusts `me.permissions` when `plan_modules` is set.
- A customer's plan, renewal date, facility limit and status are `platformEdit` fields: only the platform team sees them in forms (`formFields` in `core/engine.js`).
- Platform roles are in `PLATFORM_ROLES` (`core/permissions.js`): Super admin, Platform manager, Billing, Support agent and Read only. The team is managed through `/platform/team`. Changing a role, turning off a login or setting a new password signs that person out. There is always at least one active super admin, and nobody can change their own role.

## Database guards (validation inside Postgres)
The API validates every write in JavaScript (`shared/fields.js` through `core/engine.js`). The database now applies the same rules itself, so bad data is refused even if it arrives another way: a scheduled job, a script, a bug or direct SQL.
- **Generated, not hand-written.** `backend/src/core/guards.js` turns each resource definition into one PL/pgSQL function `hm_guard_<table>()`, with a `BEFORE INSERT OR UPDATE` trigger `hm_guard` on every resource table. `syncSchema()` installs them together with the tables. When a field definition changes, the guard changes with it, so the API and the database cannot drift apart.
- **What is checked:**
  - required fields, including text that is only spaces, and empty lists;
  - allowed choices for select and multi-select fields;
  - number type, minimum, maximum and whole numbers (money in paise);
  - text length, minimum length and pattern;
  - dates, date-times and times;
  - Indian mobile numbers, email addresses and colours;
  - file ids and lists of files or tags;
  - every reference (single or a list of ids) must belong to the same customer, and `facility_id` must belong to the row's customer.
  - Duplicates are already refused by the unique indexes (`23505`), and missing records by the foreign keys (`23503`).
- **Never stricter than the API:**
  - only fields a user can fill in are checked, so server-managed values are not;
  - conditional fields (`when`, `requiredWhen`) are checked for their format only;
  - an update checks only the columns that changed, so rows saved before the guards existed keep working;
  - create-only fields are checked only on insert.
- **Field flags for values the server itself writes:**
  - `serverOptional`: required in the form, but the server may leave it empty. Used for platform and resident logins without an email or mobile, and guest-house payments without a resident.
  - `serverMin` / `serverMax`: a wider range for values the server saves. Used for the built-in Owner role at seniority 3 and a waived fine at ₹0.
- **Privacy clean-up:** `withErasure(db, fn)` lets the retention job blank required personal fields inside its own transaction. It works through a transaction-local setting, `hm.erasing`, and is used only by `runRetention()`. Formats and same-customer checks still apply during it.
- **Errors:** a guard raises SQLSTATE `HM400`, with the column and the API's exact message ("Camera name is required"). `engine.translate()` and the app's error handler turn it into the usual `400 { error: 'Please check the highlighted fields', fields: { column: message } }`. Duplicates (`23505`) and records in use (`23503`) return 409 as before, even from code that bypasses the engine. Request and response formats are unchanged.
- **SQL injection:** the guards contain no user input. Values reach them only as `NEW.column`. Table and column names come from the code and must match `^[a-z_][a-z0-9_]*$`. Labels, choices and patterns from the definitions are written as escaped SQL strings. Each pattern is first test-compiled in Postgres, with the pattern sent as a parameter. A pattern Postgres rejects is left to the API rather than breaking the schema. The app's queries were already parameterised; table names taken from a URL are checked against a fixed list first (`/slips/:kind`, gate codes).
- **Transactions:** API writes run in `tx()`, which rolls back on any error. A guard error therefore undoes the whole operation; a test confirms a valid row is rolled back with the invalid one.
- **Cost:** about 10–15 µs per row written (roughly 10–20% on raw single-row writes), which is negligible next to an API request.
- **Tests** (`backend/test/app.test.js`, "database guards" and "SQL injection"): valid and invalid values with the API's exact messages, cross-customer references, changed-columns-only updates, rollback, duplicates (409 and `23505`), the erasure window, and injection strings in search, sort, filters, ids, resource names and sign-in.
- **Planting old data in a test:** `ALTER TABLE <t> DISABLE TRIGGER hm_guard` … `ENABLE TRIGGER hm_guard`. Never do this in app code.

## Live updates and request cost (after the load test)
See `load-and-security-report.md` for the measurements.
- **Polling** (`frontend/src/lib/live.js`):
  - `/changes` every 5 s while the app is in use or things change;
  - after a minute untouched it slows step by step, to 15 s for staff and 30 s for residents and parents;
  - touching the screen, returning to the app or coming back online checks at once.
- **What reloads on a change:** open screens reload when the version `v` moves.
  - `/me` reloads only when `me` moves. `me` covers the login, role, plan, facilities, the resident and their room. There is also a once-a-minute safety net.
  - `/notifications` reloads only when the newest notification id (the 2nd part of `v`) moves.
- **Platform writes** (`liveTarget` in `backend/src/app.js`):
  - plan changes move the shared counter 0, which reloads every customer;
  - an edit to one customer moves only that customer's counter;
  - team and support changes move nothing.
- **Fewer round trips** on every signed-in request:
  - `readSession` loads the user with their customer's status and plan modules;
  - `buildContext` gets the role together with the customer's facility ids, and uses the plan passed in;
  - `/changes` is one query.
  - Staff `/changes` went from 10 queries to 4.
- **Passwords** are checked with the asynchronous `checkPasswordAsync`. An unknown email is checked against a dummy hash, so it takes as long as a real account. `passwordLogin` is async now.
- **`/api/cron` without `CRON_SECRET`** only runs `tickSoon()`, the same throttle as ordinary requests. Starting in production logs warnings for a missing `CRON_SECRET` and for `SHOW_OTP_ON_SCREEN=true`.
- **Per-network limits:** 300 sign-ins and 300 code requests per 15 min. The per-email and per-phone limits are unchanged.
- **`exceljs` dependencies:** `unzipper` and `uuid` are pinned to fixed versions through `overrides` in `backend/package.json`.
