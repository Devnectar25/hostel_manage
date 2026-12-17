# Load and security test report

First test: 17 December 2026. Updated the same day after fixing the issues found and re-running the test.
Scope: the web app and API (the `hostel_manage` and `hostel_manage_api` repositories, branches `feature/kuldeep_face_system` and `feature/kuldeep_face_system_api`).

## Summary

- **500 users: no problems, before or after the fixes.** With one API process, 0 requests failed and 95% of requests took under 15 ms.
- **1000 users on one API process: fixed.**
  - Before: while users were joining, 0.75% of requests failed and responses slowed to about 0.5 s.
  - After: **0 requests failed**. The server handles **less than half the requests** for the same users (483 per second instead of 1,017), and 95% of requests finish within 24–29 ms once everyone has joined.
  - There is still a short slowdown while 500 users join within one minute: about 0.4 s for 40 s, with no failures.
- **With 8 API processes**, 1000 users already ran with 0 failures before the fixes.
- **What still limits the API:** each API process runs one database query at a time. Every request now makes fewer queries, but on Vercel the database region and the connection pooler still matter (issue 1). These are two settings to confirm.
- **Security: no serious hole found.** Four gaps were fixed in code: page headers, the open cron endpoint, sign-in timing, and the Excel library's high-severity issues. Four settings still need checking on Vercel or Supabase.

Load tests ran on a local copy only, never against the live site.

## Status of the issues

| # | Issue | Status |
|---|---|---|
| 1 | One API process runs one database query at a time | **Partly fixed.** Round trips per request are cut by up to 60%. Two settings to confirm, and one larger change remains (below). |
| 2 | The app checked for changes every 4 seconds | **Fixed.** It now checks every 5 s while in use and slows to 15–30 s when idle. |
| 3 | One change reloaded every open screen and the account | **Mostly fixed.** The account and notifications reload only when they change, and platform-team work no longer reloads every customer. Per-facility counters are still open. |
| 4 | Connections reset under overload (local only) | **No longer seen** in the user test, because the server is far less loaded. Unchanged in the no-pause stress test (a local operating-system limit). |
| 5 | Password checks blocked the process | **Fixed.** Checking now runs off the main thread, and unknown emails take as long as known ones. |

## How the test was run

| | |
|---|---|
| Machine | MacBook, 10 CPU cores. The API, the Postgres database and the load generator all ran on the same machine. |
| Database | Postgres, filled to a realistic size: 1,242 residents, 1,299 staff and logins, 3,375 invoices, 219,000 gate entries, 17,388 attendance records, 55,327 notifications and 201,747 audit entries. Rebuilt the same way for the second run. |
| Users | 1000 real signed-in sessions: 850 residents, 116 staff (wardens, managers, accounts and other roles), 17 owners and 17 gate guards |
| Behaviour | Each user opens a new screen every 20–40 s. Residents post a suggestion every 10–20 min; staff log a parcel every 1–3 min. When anything changes, the open screen reloads, just as the app does. In the first run, users checked for changes every 4 s and reloaded the account and notifications on every change. In the second run, users behaved like the updated app (see issue 2 and issue 3). Because every simulated user keeps changing screens, they all count as active and check every 5 s. Real idle screens check even less often. |
| Steps | Ramp to 500 users over 60 s, hold for 3 min. Ramp to 1000 over 60 s, hold for 3 min. |
| Stress test | A separate test sent requests back to back with no pauses, from 500 and then 1000 connections. This finds the most the API can handle. |
| Setups | 1 API process (as one server instance) before and after the fixes. 8 API processes before the fixes only. |

## Results

### Real usage, 1 API process: before and after the fixes

| | Users | Requests per second | Median | 95% under | 99% under | Failed |
|---|---|---|---|---|---|---|
| Before | 500 | 518 | 2 ms | 17 ms | 34 ms | 0 |
| **After** | 500 | **243** | 2 ms | 15 ms | 27 ms | **0** |
| Before | 1000 (includes the ramp) | 1,017 | 25 ms | 293 ms | 476 ms | 1,381 (0.75%) |
| **After** | 1000 (includes the ramp) | **483** | 7 ms | 201 ms | 312 ms | **0** |
| Before | 1000, after the ramp | ~1,050 | – | 41–127 ms | – | 39 in 2 min |
| **After** | 1000, after the ramp | ~490 | – | **24–29 ms** | – | **0** |

| After the fixes | |
|---|---|
| Saving a record at 1000 users | 39 ms (95%), was 280 ms |
| Highest CPU use of the API process | 20%, was about 45% |
| Where requests come from | "Anything changed?" is 41% of requests; the screens people open make up most of the rest. The account (`/me`) and notification reloads no longer appear among the top requests. Before, `/me` and notifications were 27% of requests. |

### Real usage, 8 API processes (before the fixes; not repeated)

| Users | Requests per second | Median | 95% under | 99% under | Failed |
|---|---|---|---|---|---|
| 500 | 533 | 1 ms | 6 ms | 19 ms | 0 |
| 1000 | 1,071 | 1 ms | 8 ms | 16 ms | 0 |

### Stress (no pauses, the most the API can do)

| Setup | Connections | Requests per second | Median | 99% under | Failed |
|---|---|---|---|---|---|
| 1 process, before | 500 | 668 | 480 ms | 2.3 s | 0 |
| 1 process, after | 500 | 638 | 479 ms | 1.7 s | 0 |
| 1 process, before | 1000 | 356 | 823 ms | 8.3 s | 586,590 connection errors, 123 timeouts |
| 1 process, after | 1000 | 366 | 890 ms | 7.7 s | 597,556 connection errors, 123 timeouts |
| 8 processes, before | 500 | 2,459 | 142 ms | 720 ms | 0 |
| 8 processes, before | 1000 | 2,249 | 275 ms | 1.5 s | 0 |

The stress test sends the heaviest screens with no pauses, so the fixes, which cut how often the app asks, barely show there. One process still cannot take 1000 connections that ask without pausing. The connection errors come from the operating system's queue of waiting connections (128 on macOS; see issue 4). Real users never behave like this, and more processes handle it (the 8-process rows).

### Other observations

- **Permission checks held under load.** Every refused request was a role opening a screen it has no right to, such as a mess worker opening invoices. No user saw another hostel's data.
- **Memory was stable** at about 200–240 MB per process.

## Issues and what was done

### 1. One API process runs one database query at a time (high, partly fixed)

`backend/src/core/db.js` runs each query on a worker thread, and the main thread waits until it finishes. So one process handles one query at a time. On Vercel, each function instance is one such process with one database connection, and every query also pays the network trip to Supabase.

**Fixed: fewer queries per request.** The requests every open app makes most often now combine their queries.
- The sign-in check loads the user, their customer's status and plan together.
- The staff role comes with the facility list.
- The change check (`/changes`) is a single query.

| Request | Queries before | Queries after |
|---|---|---|
| `/changes`, staff | 10 | **4** |
| `/changes`, resident | 8 | **4** |
| `/me`, staff | 8 | 5 |
| `/notifications`, staff | 8 | 5 |
| `/me`, resident | 7 | 6 |
| `/notifications`, resident | 6 | 5 |

**Settings to confirm:**
1. **The Supabase database must be in Mumbai (`ap-south-1`).** The API runs in Vercel's Mumbai region (`regions: ["bom1"]` in `backend/vercel.json`). If the database is elsewhere, each query costs 20–100 ms instead of about 1 ms, and that is paid 4–6 times per request.
2. **Use the Supabase connection pooler** (port 6543, transaction mode) in `DATABASE_URL`. Each Vercel instance holds its own connection, and the direct connection limit is low.

**Still open (larger change):** moving `db.js` to an asynchronous `pg` pool, so one process can run several queries at once. Every module calls the database synchronously today, so this is a rewrite of the data layer. It is only needed well beyond 1000 users per instance.

### 2. The app checked for changes every 4 seconds (fixed)

`frontend/src/lib/live.js` now adapts:
- It checks every 5 s while the app is in use or things are changing.
- When nobody touches the screen for a minute, it slows down step by step, to every 15 s for staff and every 30 s for residents and parents.
- Touching the screen, coming back to the app or getting back online checks at once.
- It still stops completely while the app is in the background.

A busy screen sees changes as before. An idle screen, such as a phone lying on a desk with the app open, costs 4–7 times fewer requests.

### 3. One change reloaded every open screen and the account (mostly fixed)

Fixed:
- **The account (`/me`) reloads only when it changed.** `/changes` now also returns a separate account version. It moves only when the person's login, role, plan, facilities, resident record or room changes. The app reloads `/me` only then, with a once-a-minute safety net, instead of on every change in the hostel.
- **Notifications reload only when a new one arrives for that person.** The notification bell still refreshes itself every 30 s.
- **The platform team's work no longer reloads every customer's screens.** Changing a subscription plan reloads every customer, because it changes what they may use. Editing one customer reloads only that customer. Team and support changes reload no customer.

The test shows the effect: saves at 1000 users took 39 ms (95%) instead of 280 ms, and the total load halved.

Still open: a change anywhere in a customer's group still reloads the open screen of everyone in that group, including other facilities. Keeping one counter per facility and area (fees, gate, notices) would narrow this further. It is not needed at 1000 users.

### 4. Connections reset under overload (low; local only)

The resets happened when more connections were waiting than the operating system's queue allows (128 on macOS). After the fixes, the user test at 1000 users had none. The no-pause stress test still triggers it on one process. Vercel queues requests differently, so production would show slower responses rather than resets.

### 5. Password checks blocked the process (fixed)

Sign-in and password changes now check the password with the asynchronous `crypto.scrypt` (`checkPasswordAsync` in `backend/src/core/util.js`). Other requests keep running while a password is checked. An unknown email is now checked against a dummy password too, so the answer takes as long as for a real account and does not reveal which emails exist. A test confirms both cases get the same answer.

## Security review

### What was checked and is fine

- **Sign-in and sessions:** session tokens are stored hashed. The cookie is HttpOnly and SameSite=strict, so scripts cannot read it. Sessions expire, and resetting a password signs the user out on every device.
- **Requests from other sites (CSRF):** blocked. Every change must carry the app's own header.
- **Customers kept apart:** every list, record, file and report is filtered to the signed-in customer and facility. Custom endpoints were checked one by one, including payments, receipts, gate logs and files. The load test confirmed no data crossed between customers.
- **Roles:** checked on the server for every list, form, action and export, not only hidden in the menu.
- **Uploads:** checked by their real content, not their name. Only JPG, PNG, WebP, PDF, MP4 and WebM are accepted. Stored files are encrypted, with random names.
- **Database queries:** use parameters. Sorting and filtering accept only known column names. The database also checks every saved value against the same rules as the API, and refuses links to another customer's records (see "Database guards" in `tech.md`). Injection strings in search, sort, filters, ids and sign-in are tested.
- **Errors:** the API does not reveal internal details or stack traces.
- **Limits on guessing:**
  - sign-in: 10 tries per email and 300 per network in 15 min;
  - one-time codes: 5 per phone and 300 per network in 15 min;
  - two-step codes: 8 tries;
  - password resets: 3.
- **API headers:** a content security policy, no framing, no content-type guessing, and HTTPS only.
- **The web app:** no secrets in the built files, and no unsafe HTML from user input.

### Fixed

| Issue | Fix |
|---|---|
| The web pages (`hostel-manage-sooty.vercel.app`) had no security headers, so another site could show the app inside a frame (click-jacking) | Added in `frontend/vercel.json`: `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy` and `Permissions-Policy` (camera, location and Bluetooth for the app's own pages only). Takes effect on the next deploy. |
| A camera feed added as "web page" from the app's own address could have run scripts inside the app | The camera viewer now blocks scripts for such addresses. |
| Without `CRON_SECRET`, anyone could call `/api/cron` and make the server run its jobs | Without the secret, the endpoint now runs jobs no more often than normal traffic already does: at most once a minute, and only jobs that are due. With the secret, Vercel Cron runs as before. Each start also logs a warning while the secret is missing. |
| `SHOW_OTP_ON_SCREEN=true` on a live site was silent | Each start in production now logs a warning while it is on. |
| A wrong password for a real account took longer than an unknown email, so emails could be discovered | Both now take the same time and get the same message (issue 5). |
| The per-network sign-in limits (100 sign-ins and 60 codes per 15 min) could block a whole hostel on one shared connection | Raised to 300 each. The per-email (10) and per-phone (5) limits, which stop guessing, are unchanged. |
| Libraries: 8 known issues in the API (2 high), all through the Excel library `exceljs` | The two packages behind the high-severity issues are pinned to fixed versions through `overrides` in `backend/package.json`: `unzipper` 0.12.5 (zip-slip) and `uuid` 11.1.1. All Excel import and export tests pass. **5 moderate issues remain**, all from `glob`, which `exceljs` uses only when building zip files with fixed names. No user input reaches it, and no fixed `exceljs` release exists yet. The web app has 0 known issues. |

### Settings to check on Vercel or Supabase

These can't be seen from the code. Please confirm them.

1. **Set `CRON_SECRET` on the API project.** It is no longer a risk without it, but with it the daily jobs run exactly when Vercel Cron calls.
2. **`SHOW_OTP_ON_SCREEN` must not be `true` in production.** When it is, the sign-in code is shown on screen, and anyone who knows a phone number could sign in. The logs now warn about this.
3. **`APP_SECRET` is at least 32 random characters and is not the development default.** The API refuses to start in production without it, so this is likely fine.
4. **Change the demo passwords** (`Demo@1234`) on the live site if demo data was loaded there. That includes the platform super admin `platform@demo.test`.
5. **Supabase in Mumbai and the connection pooler in use** (issue 1).

### Things to keep in mind

- **The user's IP address** is taken from the `X-Forwarded-For` header, which Vercel sets. If the API ever moves off Vercel, check the `trust proxy` setting in `backend/src/app.js`.
- **After deploying**, restart or redeploy the API so the new queries, guards and limits are in use. The web app's new update rules reach the Android app as soon as the site is deployed; no app rebuild is needed.

## Tests

- Backend `npm test`: **97 of 97 pass.** New tests cover:
  - the account version moving only for account changes;
  - platform-team work not reloading customers, and a plan change doing so;
  - the same sign-in answer for a wrong password and an unknown email;
  - the database guards and SQL injection attempts.
- Web app: builds without errors.

## Running the test again

The test scripts are not in the repositories. To repeat the test:

1. Load a copy of the database with realistic data.
2. Start the API with `DATABASE_URL` pointing at that copy.
3. Simulate users with the behaviour described above, using a tool such as k6 or autocannon.

**Never point a load test at the live site.** It would slow it down for real users and add to the Vercel and Supabase bills.
