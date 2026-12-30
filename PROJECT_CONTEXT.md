# Kaizen Browser Extension — Complete App Context & Kaizen Report Reference

> **Purpose of this document:** Self-contained technical and business context for the **Kaizen** Chrome/Edge browser extension (`v0.1.0`). Designed to be read directly by humans or pasted into another LLM to generate a Kaizen / continuous-improvement report without losing accuracy or fabricating unmeasured metrics.
>
> **Important honesty note for report generation:** This repository is an **early-stage working prototype (`v0.1.0`)**. Live **free-room discovery** (read-only) and **sanitized network recording** work against the office Power App's SharePoint backend; **room booking** (write) and **live meal ordering** are **not yet wired up** (Meals runs on sample data). No baseline/after time-study numbers, headcount, or salary figures exist in this repository—those are explicitly marked `[TBD — user input required]` with ready-to-use formulas.

---

## 1. Executive Summary (What This App Does)

**Kaizen** is a lightweight **Manifest V3 Chrome/Edge browser extension** (vanilla JavaScript, zero runtime or build dependencies) that injects a compact floating overlay panel (**"Rooms & meals"**) into the bottom-right corner of an existing internal **Microsoft Power Apps** office canvas app.

Without modifying the original Power App, requesting new backend infrastructure, or storing any user credentials, it adds three tabs inside an isolated Shadow DOM panel:

| Tab | What it does | Current Status (`v0.1.0`) |
|---|---|---|
| **Free rooms** | Displays **every free meeting room across every floor in one sorted list**, starting from right now (rounded down to 15-minute intervals). Filters by date, start time, duration (30 min–4 hr), headcount/capacity, building, and meeting type (`Internal`/etc.). Shows each room's seat count and when its next booking starts (`free until HH:MM` or `free for the rest of the day`). | **Reads live data** from the Power App's SharePoint Online lists. **Read-only** (cannot book yet). Has not yet been fully verified side-by-side against every scenario in the real app. |
| **Meals** | Bulk meal planner: choose a range (`This week`, `Next week`, `Next 2 weeks`), pick a default meal category (`Regular`, `Vegetarian`, `Healthy`, etc.) and target weekdays (Mon–Fri), override individual days (pick a different dish or `No meal`), skip already-ordered/closed days, and submit all orders with **one button** (partial failures do not stop remaining days). | **UI and planning logic complete, but runs on sample/demo data only.** Nothing is sent to the real meal backend yet. |
| **Connect** | Built-in developer/discovery tool that records how the Power App communicates with its backend APIs so engineers can inspect endpoints and build new integrations (e.g., live room booking, live meal ordering, desk booking). Automatically strips credentials, tokens, cookies, emails, and person-identifying fields before data leaves the page, and masks GUIDs/long hex IDs consistently as `<id-1>`, `<id-2>`, etc. | **Working.** Used to reverse-engineer the Power App's SharePoint connector calls safely. |

### Key Technical Characteristics
- **Platform:** Chrome / Edge Extension (Manifest V3, `minimum_chrome_version: 119`).
- **Host target:** `https://apps.powerapps.com/play/*` (scoped by `appId` in local git-ignored `extension/config.js`; hook/relay run on `*.powerapps.com` and `*.powerplatform.com` including iframes).
- **Language & Dependencies:** Plain HTML/CSS/JS inside a closed-style-collision Shadow DOM (`mode: 'open'`, `adoptedStyleSheets`, `all: initial`). **Zero external npm packages**, zero backend servers, zero cloud hosting costs.
- **Data Access Pattern:** Reuses the user's existing authenticated browser session inside the Power App page (`bridge/page-hook.js`). Credentials/headers are held **strictly in page memory**, never persisted to disk, never logged, and never transmitted to the extension or any third party.
- **Caching:** Room list cached for **10 minutes**; bookings cached per day for **60 seconds** (failed requests are evicted immediately so retries genuinely refetch). Changing start time, duration, capacity, building, or meeting type for the same day is instant without re-querying the server.
- **Correctness / Safety Rule:** *"Show an error rather than a guess."* Paginated SharePoint OData reads traverse all pages (up to 100 pages) because the server returns empty pages before populated ones; stopping early or accepting malformed booking rows would falsely show an occupied room as free, so errors abort loudly.
- **Verification:** **24 / 24 unit tests pass** via `npm test` (`node --test`, Node 22+, ~67 ms runtime), covering room availability sorting/overlap logic, live SharePoint row mapping & caching, meal-plan rules & partial-failure submission, and PII/secret sanitization. No automated browser/E2E tests exist yet.
- **Extensibility:** Plugin-like registry (`Kaizen.registerFeature` / `Kaizen.registerSource`). Adding a new office tool (such as **desk booking**, already mentioned as a future idea) requires one new file in `extension/features/` and one line in `extension/manifest.json`. A real source automatically replaces a demo source (`isDemo: true`).

---

## 2. How the System Works (Architecture & Data Flow)

```mermaid
flowchart LR
    subgraph Page["Power Apps Tab (MAIN world)"]
        PA["Existing Power App\n(rooms, bookings, meals)"]
        Hook["bridge/page-hook.js\n(listens to fetch/XHR,\nlearns SharePoint table URLs\n& in-memory auth headers)"]
    end

    subgraph Content["Content Script (Isolated world)"]
        Relay["bridge/relay.js +\ncore/sanitize.js"]
        Widget["Shadow DOM Widget\n(widget/shell.js)\nFree rooms | Meals | Connect"]
        Sources["Data Sources\ndata/live-rooms.js (real)\ndata/demo-meals.js (sample)"]
        Core["Core Logic\navailability.js, dates.js,\nmeal-plan.js, registry.js"]
    end

    BG["background.js\n(Service Worker:\ntab relay & in-memory\nsession recording)"]
    SP["SharePoint Online Lists\n(via Power Apps Connector)"]

    PA <-->|Normal app calls| SP
    Hook -.->|Passively observes| PA
    Hook <-->|Paginated OData GET\nusing page-only auth| SP
    Hook <-->|CustomEvent\n(sanitized / rows only)| Relay
    Relay <-->|chrome.runtime messages| BG
    BG <-->|chrome.runtime messages| Widget
    Widget --> Sources
    Widget --> Core
```

### Privacy & Security Safeguards Built Into Code
- `extension/config.js` (contains tenant/app URL, `appId`, and `hiddenRooms` rules) is **git-ignored** and never committed.
- `bridge/page-hook.js` never stores, logs, or forwards `Authorization`, `Cookie`, tokens, or headers to the extension background or storage.
- `core/sanitize.js` strips auth/telemetry hosts (`login.microsoftonline.com`, `applicationinsights`, OAuth/token paths), drops headers outside a 4-header allowlist (`content-type`, `accept`, `x-ms-request-url`, `x-ms-request-method`), redacts JWTs/Bearer tokens/emails/secret keys (`booking_code`, `token`, `password`, etc.), masks person fields (including SharePoint Excel-imported `field_1` when it is a string name in bookings, while preserving numeric `field_1` floor numbers in rooms), caps arrays/text length, and refuses to store unparseable non-JSON bodies.
- Recordings are kept only in `chrome.storage.session` (in-memory, wiped when browser closes) and capped at 300 calls.
- DOM construction (`widget/dom.js`) sets text via text nodes/attributes only—never `innerHTML`—avoiding XSS injection.
- `widget/shell.js` stops keyboard event propagation (`keydown`, `keyup`, `keypress`) so typing inside the overlay does not trigger Power App shortcuts; `Escape` closes the panel.

### Repository File Map

| Path | Responsibility |
|---|---|
| `extension/manifest.json` | Manifest V3 setup, permissions (`storage` only), script injection order |
| `extension/background.js` | Service worker coordinating recording state (`storage.session`), `live:read` message fan-out across frames, and toolbar icon toggle |
| `extension/bridge/page-hook.js` | Runs in `MAIN` world; passively learns SharePoint table bases (`rooms`, `bookings`), keeps credentials in page memory, executes full paginated `GET` reads |
| `extension/bridge/relay.js` | Content script bridge between `page-hook.js` and `background.js`; sanitizes recorded calls before leaving the page |
| `extension/config.example.js` | Template for `appId`, `appUrl`, and `hiddenRooms` exclusions (e.g., floors/room types the app hides) |
| `extension/core/availability.js` | Computes free rooms without booking overlap, computes `freeUntil`, sorts by floor → capacity → name |
| `extension/core/dates.js` | Local `YYYY-MM-DD`, `HH:MM`, 15-min rounding, Monday-based weekday math, `this`/`next`/`fortnight` ranges (skips past days) |
| `extension/core/meal-plan.js` | Builds multi-day meal plans (respects `ordered`/`closed`, overrides, weekday selections, `noMatch` warnings) and submits sequentially without aborting on one failure |
| `extension/core/registry.js` | Feature/tab and data-source registry (real sources override `isDemo` sources) |
| `extension/core/sanitize.js` | Strips secrets, tokens, emails, PII, auth/telemetry calls, and masks IDs consistently |
| `extension/data/live-rooms.js` | Live SharePoint reader for rooms (`Title`, `active`, `type`, `field_1`/`3`/`5`/`6`) and bookings (`field_3`, `start_time`, `end_time`) with TTL caching |
| `extension/data/demo-meals.js` | Sample weekday menu data (`Regular`, `Vegetarian`, `Healthy`) and in-memory order mock |
| `extension/features/rooms.js` | `Free rooms` tab UI (filters, grouped-by-floor results, ready-made two-step `Book`/`Confirm` button that activates once `bookRoom()` exists) |
| `extension/features/meals.js` | `Meals` tab UI (range chips, category fill, weekday multi-select, per-day override dropdowns, sticky `Order N meals` button) |
| `extension/features/connect.js` | `Connect` tab UI (start/stop recording, live call counter, preview with masked IDs, download `kaizen-recording.json`, delete) |
| `extension/widget/dom.js`, `shell.js`, `styles.js` | Shadow DOM panel, tabs, chips, toast announcements, light/dark theme (`prefers-color-scheme`) |
| `tests/*.test.js` | 24 unit tests (`availability`, `live-rooms`, `meal-plan`, `sanitize`) |

### Underlying Office Power App Context (Learned from Code & `NEXT_STEPS.md`)
From `page-hook.js`, `live-rooms.js`, `sanitize.js`, and `NEXT_STEPS.md`, the existing internal Power App has the following backend structure:
- **Backend:** SharePoint Online lists accessed via the Power Apps SharePoint connector (`/apis/sharepointonline/connections/.../datasets/.../tables/...`). Many columns use Excel-import names (`field_1`, `field_3`, `field_5`, `field_6`).
  - **Rooms list:** identified by `$select` containing `field_6` (building) and `type` (meeting type). Also uses `Title` (room ID), `active`, `field_1` (floor number), `field_3` (room name suffix), `field_5` (capacity).
  - **Bookings details list:** identified by path `entities/Booking_Status` (note: history list uses lowercase `Booking_status`). Stores `field_3` (room ID), `start_time`, `end_time`, `field_1` (booker name), and `Booking_code`.
  - **Desks list:** exists in the app, not yet analyzed.
  - **Meals / menu list & settings list:** one row per dish (date, vendor, dish, zone); orders appear to select a **vendor per day** plus floor & wing; ordering cut-off times come from a settings list (one entry per weekday).
- **Room booking write sequence (5 steps executed by the Power App):**
  1. Create an Outlook calendar event.
  2. Insert a row into the booking details SharePoint list (title = timestamp + room code).
  3. Insert a matching row into the booking history SharePoint list (including Outlook event ID).
  4. Update both rows with a check-in code and status `"Waiting for Checkin"`.
  5. Send two emails.
  *(Note: `NEXT_STEPS.md` specifically recommends asking the app owner for a single backend Power Automate flow covering all 5 steps instead of replicating them client-side, to prevent half-completed bookings.)*

---

## 3. Direct Answers & Templates for the Kaizen Report Questions

### Q1. Is your project related with Automation? (Power Automate, UI Path, RPA, etc.)

**Answer: Yes — it is lightweight browser-based workflow automation / UI augmentation (a Chrome/Edge extension), NOT Power Automate, UiPath, or traditional RPA.**

- **What it *is*:** A client-side **browser extension** (JavaScript, Manifest V3) that automates repetitive data aggregation and form planning directly inside the user's existing Microsoft Power Apps web session. It automatically intercepts/learns the SharePoint list endpoints, paginates through all booking pages (including empty ones), filters and sorts available rooms across all floors in real time, caches results, and (for Meals) automates building and submitting multi-day meal plans in a single click.
- **How it relates to Power Automate / RPA:**
  - It is **not** built with UiPath, Power Automate Desktop, or unattended RPA bots—there are no bot licenses, screen-scraping loops, or brittle coordinate clicks.
  - Instead, it sits **alongside Power Platform** as an API-level browser overlay (`fetch`/OData reuse).
  - For **future write automation** (booking a room safely in 5 steps: Outlook event, 2 SharePoint list inserts, 2 status updates, 2 emails), the project's own roadmap (`NEXT_STEPS.md`) explicitly recommends pairing the extension with a **single Power Automate flow** owned by the app owner so multi-step transactions stay atomic and reliable.
- **Why this approach fits a Kaizen project:** Zero additional software licensing cost (no UiPath/RPA/premium connector license), no downtime or changes required on the existing Power App, faster user experience than RPA bots (runs in-browser on demand), and strict privacy (credentials never leave the page).

---

### Q2. Problem Statement and Data Before Improvement

#### Problem Statement (Grounded in Codebase Facts)
Employees using the internal Microsoft Power App for office room booking and daily meal ordering face slow, repetitive, manual workflows:
1. **Fragmented room discovery:** Users cannot view all free rooms across every floor in one list for a given time slot (e.g., "free right now for 1 hour for 4 people"). Checking availability requires repeatedly navigating the Power App floor by floor / building by building / type by type.
2. **Slow / noisy data loading:** The SharePoint booking list returns paginated OData responses where many pages are empty before populated rows appear, and the Power App enforces hidden-room exclusion rules and Excel-imported column schemas.
3. **Complex multi-step room booking:** Creating one booking in the app involves 5 separate backend steps (Outlook event, booking details row, booking history row, status/check-in-code updates, and 2 emails) plus manual fields (meeting title, attendees, snacks/coffee/lunch box).
4. **Repetitive day-by-day meal ordering:** Employees must order meals one day at a time rather than filling a full week or two weeks by preferred category and weekday with one-click overrides and cut-off awareness.
5. **High barrier to extending office tooling:** Because the Power App is closed to regular employees and its backend schemas/calls are undocumented, building small UX improvements (like faster room lookup, meal bulk-ordering, or desk booking) is slow without a safe way to inspect API traffic without exposing credentials or colleagues' personal data.

#### Data Before Improvement — `[TBD — Measure Before Submitting Report]`
*(No empirical timing or usage data is stored in this repository. Fill in these rows from observation / a quick stopwatch baseline before finalizing the report.)*

| Metric | Current / Baseline Value (Before) | How to Measure |
|---|---|---|
| Number of active office employees using the Power App | `[TBD]` employees | IT / GA headcount or app usage stats |
| Avg. time to find an available room across floors (in Power App) | `[TBD]` sec / search (or min) | Time 5–10 real searches with a stopwatch |
| Avg. clicks / screen switches per room search | `[TBD]` clicks | Count steps across floors/filters |
| Room searches per employee per week | `[TBD]` searches/week | Quick team survey |
| Avg. time to order meals for 1 week (day-by-day in Power App) | `[TBD]` min / week | Time ordering 5 weekdays manually |
| Missed meal orders / late cut-off incidents per month | `[TBD]` incidents/month | Estimate or GA catering log |
| Avg. time to inspect/document Power App API calls safely | `[TBD]` hours | Manual DevTools inspection + manual redaction |
| Working days per year | `[TBD]` (typically `240`–`250` days, or `48`–`50` workweeks) | Company calendar |

---

### Q3. Root Cause Analysis

Using the technical findings visible in the codebase (`page-hook.js`, `live-rooms.js`, `sanitize.js`, `NEXT_STEPS.md`):

| Area | Observable Symptom | Technical / Process Root Cause |
|---|---|---|
| **Room Search UX** | Users struggle to see "what's free right now on any floor" | The Power App UI organizes room lookup around separate selections (building, floor, meeting type) rather than aggregating active rooms against overlapping booking intervals (`start < end && end > start`) across all floors sorted by floor & capacity. |
| **Data Model & Pagination** | Queries are slow and fragile to implement | Backend SharePoint lists were imported from Excel, leaving cryptic column names (`field_1`, `field_3`, `field_5`, `field_6`), inconsistent casing (`Booking_Status` vs `Booking_status`), and SharePoint OData pagination that emits empty pages before populated pages. |
| **Meal Ordering Friction** | Users repeat the same choices every day | Menu data is stored as one row per dish (`date`, `vendor`, `dish`, `zone`) with weekday cut-off settings, and the app UI exposes day-by-day ordering without a batch planner or saved defaults (category, weekdays, floor, wing). |
| **Booking Orchestration Risk** | Adding one-click room booking directly in the browser is risky | A single room booking performs **5 separate side effects** client-side (Outlook event, 2 SharePoint list inserts, 2 row updates, 2 emails) instead of calling one atomic backend flow (e.g., Power Automate). |
| **Discovery & Privacy Barrier** | Improving UX requires inspecting live traffic safely | Raw browser network logs contain bearer tokens, cookies, emails, booking codes, and employee names, making it unsafe to share raw captures while analyzing the app. |

#### Suggested 5-Whys Summary *(verify organizational "Whys" with app owner)*
1. **Why** does finding a free meeting room take too long? → Users have to check floors/filters individually in the Power App instead of seeing one cross-floor free list.
2. **Why** isn't there one cross-floor free list? → The Power App's current interface was designed around single-room/floor lookups rather than instant "free from now" discovery.
3. **Why** didn't users just modify the Power App directly? → The Power App is centrally owned/managed and tightly coupled to SharePoint lists and a 5-step client-side workflow (`[TBD: confirm governance/ownership constraint]`).
4. **Why** was building an external integration/overlay slow previously? → Backend list IDs, Excel-imported field names, pagination quirks, and auth headers were undocumented and raw captures exposed PII/secrets.
5. **Why** did meal ordering remain tedious? → Each day has to be ordered individually despite most employees following a repeating weekday + category pattern.

---

### Q4. Goals Statement

#### Project Goal
Deliver a **zero-license, privacy-safe browser extension** overlaid on the existing office Power App that eliminates repetitive navigation and planning steps for **meeting room discovery** and **weekly meal ordering**, while providing an extensible foundation and safe API-discovery tool for future office improvements (e.g., room booking, live meal ordering, desk booking).

#### Specific Objectives & Current Alignment
1. **Cross-floor free-room visibility (Built, read-only):** Aggregate every active, non-hidden room across all floors into a single view starting from "now" (15-min rounded), showing capacity and `free until` time, sorted lowest floor first and smallest fitting room first.
2. **Zero-wait re-filtering (Built):** Cache rooms (10 min) and daily bookings (60 s) so changing time, length, people count, building, or meeting type is instant.
3. **Bulk meal planning (Logic/UI built; sample data):** Reduce multi-day meal ordering to setting preferred weekdays/category once, tweaking exceptions per day, and clicking one submit button (`Order N meals`).
4. **Zero-risk security & privacy (Built):** Never store, log, or transmit credentials; sanitize PII/secrets before any recording leaves the browser; fail loudly instead of guessing room availability.
5. **Future-ready / modular architecture (Built):** Allow new features (room booking via Power Automate, live meals, desk booking) to be added as isolated tabs without rewriting the core shell.

#### Quantitative SMART Target — `[TBD — Set Targets]`
- Reduce average free-room lookup time by **`[TBD]%`** (from `[TBD]` sec to `[TBD]` sec).
- Reduce weekly meal ordering time by **`[TBD]%`** (from `[TBD]` min to `[TBD]` min, once live meal connector is completed).
- Achieve **`[TBD]`** pilot/office users with **Rp 0** additional licensing cost and **0** credential/security incidents.

---

### Q5. Implementation of Improvement

#### What Has Been Implemented (`v0.1.0`)
1. **Extension Shell & UX (`widget/shell.js`, `dom.js`, `styles.js`)**
   - Injects a floating `"Rooms & meals"` button into the Power App (`apps.powerapps.com/play/*`) matched to `config.appId`.
   - Renders inside a Shadow DOM (`all: initial`) with light/dark mode support, keyboard isolation, `Escape` to close, accessible ARIA roles/labels, and toolbar icon toggle.
2. **Secure Page-to-Extension Bridge (`bridge/page-hook.js`, `relay.js`, `background.js`)**
   - Runs in `MAIN` world at `document_start` (including iframes).
   - Passively detects the SharePoint connector URLs for `rooms` and `bookings`.
   - Performs full paginated OData `GET` reads (up to 100 pages; validates `@odata.nextLink` stays on the same table endpoint) using the app's in-memory credentials.
   - Coordinates session-only call recording (`storage.session`, max 300 calls) via `background.js`.
3. **Free Rooms Feature (`data/live-rooms.js`, `core/availability.js`, `features/rooms.js`)**
   - Reads live SharePoint rows (`Title`, `active`, `type`, `field_1`, `field_3`, `field_5`, `field_6` for rooms; `field_3`, `start_time`, `end_time` for bookings).
   - Applies `config.hiddenRooms` rules to match rooms hidden by the Power App itself.
   - Filters out any overlapping booking (`b.start < end && b.end > start`), treats back-to-back bookings as non-overlapping, calculates `freeUntil`, sorts by floor → capacity → name.
   - Caches rooms for 10 min and bookings per local day for 60 s.
   - Suppresses flashing loading text for fast responses (<200 ms) and guards against stale async race conditions.
   - Includes pre-built two-step `Book` → `Confirm` button ready to activate once `bookRoom()` is implemented.
4. **Meals Planner Feature (`core/meal-plan.js`, `features/meals.js`, `data/demo-meals.js`)**
   - Supports `This week`, `Next week`, and `Next 2 weeks` ranges (automatically omits past days in the current week).
   - Remembers user preferences (`range`, `weekdays`, `category`) via `chrome.storage.local`.
   - Supports per-day overrides (`No meal` or specific dish), flags missing category matches (`noMatch`) rather than silently substituting, skips `ordered`/`closed` days, and submits orders sequentially with per-day error reporting.
   - Currently wired to `demo-meals.js` (labeled clearly with an amber `"Sample data"` banner in the UI).
5. **Connect Recorder & PII Sanitizer (`features/connect.js`, `core/sanitize.js`)**
   - Reloads the app to capture startup calls too, shows live count, masks GUIDs/hex IDs (`<id-1>`, `<id-2>`), removes tokens/emails/person fields (including Excel-imported string `field_1`), previews JSON, downloads `kaizen-recording.json`, or deletes recording.
6. **Automated Unit Tests (`tests/*.test.js`)**
   - 24 Node.js built-in test runner specs (`npm test`), zero third-party packages.

#### Remaining Roadmap to Full Production Rollout (from `NEXT_STEPS.md`)
1. **Verify Free rooms against the real app** (compare dates/times/buildings, confirm newly booked room disappears after 60 s cache, measure full-page first-load latency).
2. **Add live room booking (`bookRoom`)** — ideally by requesting a single atomic Power Automate flow from the app owner covering Outlook event + 2 SharePoint lists + check-in code + 2 emails; add UI inputs for meeting title, attendees, and catering fields; handle cancelation and race-condition re-check.
3. **Connect live meals (`data/live-meals.js`)** — record ordering 2 days + canceling 1 day, group dish rows by date & vendor, prompt once for floor & wing, enforce weekday cut-off settings, ignore canceled orders.
4. **UI polish & accessibility pass** — compact filters, inline day timeline per room, "next free time" suggestion, better loading/empty/error states, Power App visual alignment, extension icon, and IT review prior to company-wide rollout.
5. **Future extensions** — desk booking, favorite rooms, repeat previous booking, automated browser/E2E tests.

---

### Q6. Data After Implementation

#### Verified Technical Metrics (From Current Codebase & Test Run)
| Metric | Verified Value (`v0.1.0`) | Evidence |
|---|---|---|
| Cross-floor room views required to inspect all floors | **1 single panel / 1 list** | `extension/features/rooms.js` + `core/availability.js` |
| Time-slot re-filter queries (same day, within 60 s) | **0 network calls** (instant from memory cache) | `extension/data/live-rooms.js` (`BOOKINGS_FRESH_FOR = 60000`, `ROOMS_FRESH_FOR = 600000`) |
| Clicks to submit a multi-day meal plan (demo flow) | **1 primary button click** (`Order N meals`) | `extension/features/meals.js` |
| Software / RPA / cloud license cost | **Rp 0 / year** | Vanilla JS Manifest V3 extension, 0 dependencies |
| External npm dependencies | **0** | `package.json` |
| Unit tests passing | **24 / 24 passed** (~67 ms) | `npm test` (Node `--test`) |
| Credential exposure to extension storage | **0** (kept in page memory only) | `extension/bridge/page-hook.js` |
| Max paginated SharePoint pages supported safely | **100 pages** (error if exceeded, never silent truncation) | `MAX_PAGES = 100` in `page-hook.js` |
| Max sanitized recording buffer | **300 calls** in `storage.session` (cleared on browser close) | `extension/background.js` |

#### Operational Metrics After Implementation — `[TBD — Measure After Pilot/Rollout]`
| Metric | Before (from Q2) | After Implementation | Delta / % Improvement |
|---|---|---|---|
| Avg. time to find a free room across floors | `[TBD]` sec | `[TBD]` sec | `[TBD]`% |
| Avg. clicks / screen switches per room search | `[TBD]` clicks | `[TBD]` clicks | `[TBD]`% |
| First-load latency of live bookings pagination | N/A | `[TBD]` sec | Note from `NEXT_STEPS.md` |
| Avg. time to order meals for 1 week *(once live meals connected)* | `[TBD]` min | `[TBD]` min | `[TBD]`% |
| Missed meal orders / cut-off incidents per month | `[TBD]` | `[TBD]` | `[TBD]`% |
| Pilot / rollout adoption (`N` employees) | 0 | `[TBD]` | — |

---

### Q7. Benefit or Improvement Calculation

#### Qualitative Benefits
- **Faster ad-hoc meeting discovery:** One click reveals every free room on every floor right now with capacity and `free until` visibility, preventing walking around or clicking through multiple floors.
- **Reduced repetitive admin (Meals):** Once connected to live data, weekly/fortnightly meal ordering drops from repeated daily selections to a single review-and-submit flow with saved preferences.
- **Accuracy & reliability:** Exhaustive pagination + strict error handling avoids falsely displaying busy rooms as free.
- **Security & governance alignment:** Reuses the user's own session without storing secrets; `Connect` strips PII/tokens so backend discovery never leaks sensitive corporate data.
- **Zero-cost extensibility:** Registry design enables rapid addition of desk booking and other Power App shortcuts without modifying the core app.
- **No license / infrastructure overhead:** Avoids UiPath/RPA bot licenses, premium Power Automate licenses, or dedicated servers.

#### Quantitative Formulas (Ready to Calculate Once `[TBD]` Inputs Are Supplied)

Let:
- $N$ = number of adopting employees
- $W$ = working weeks per year (e.g., `48` or `50`)
- $S_r$ = room searches per employee per week
- $T_{r,\text{before}},\ T_{r,\text{after}}$ = minutes per room search (before / after)
- $T_{m,\text{before}},\ T_{m,\text{after}}$ = minutes per weekly meal-ordering task (before / after) *(applies after live meals integration)*
- $F_m$ = meal-ordering cycles per employee per week (typically `1` if ordering weekly)

**1. Annual Room-Search Time Saved (hours/year):**
$$\text{Hours}_{\text{rooms}} = \frac{N \times W \times S_r \times (T_{r,\text{before}} - T_{r,\text{after}})}{60}$$

**2. Annual Meal-Ordering Time Saved (hours/year, after live meals integration):**
$$\text{Hours}_{\text{meals}} = \frac{N \times W \times F_m \times (T_{m,\text{before}} - T_{m,\text{after}})}{60}$$

**3. Total Time Saved (hours/year) & Percentage Reduction:**
$$\text{Total Hours Saved} = \text{Hours}_{\text{rooms}} + \text{Hours}_{\text{meals}}$$
$$\text{\% Time Reduction (per task)} = \frac{T_{\text{before}} - T_{\text{after}}}{T_{\text{before}}} \times 100\%$$

*(Optional: also add avoided missed-meal/rework hours or developer hours saved via the `Connect` sanitized recorder.)*

---

### Q8. Annual Saving Cost (IDR / year)

> **Status:** `[TBD — user input required]`. Do **not** fabricate an IDR figure until the inputs below are supplied.

#### Inputs Needed
| Variable | Description | Value |
|---|---|---|
| $N$ | Number of active employees using Kaizen | `[TBD]` |
| $W$ | Working weeks / year | `[TBD]` (e.g., `48` or `50`) |
| $H_{\text{rate}}$ | Average loaded employee cost per hour (IDR/hour) | `[TBD]` |
| $\text{Hours}_{\text{rooms}}$ | Annual hours saved from Free Rooms (Q7) | `[TBD]` |
| $\text{Hours}_{\text{meals}}$ | Annual hours saved from Bulk Meals *(post live integration)* (Q7) | `[TBD]` |
| $C_{\text{license}}$ | External software / RPA license cost avoided or saved (IDR/year) | `[TBD]` (extension itself = **Rp 0**) |
| $C_{\text{maint}}$ | Estimated ongoing maintenance / IT support cost (IDR/year) | `[TBD]` |

#### Formula
$$\text{Gross Annual Saving (IDR/year)} = (\text{Hours}_{\text{rooms}} + \text{Hours}_{\text{meals}}) \times H_{\text{rate}} + C_{\text{license}}$$

$$\text{Net Annual Saving (IDR/year)} = \text{Gross Annual Saving} - C_{\text{maint}}$$

*(Note: When reporting savings for **current `v0.1.0` scope**, separate **Realized/Pilot-Ready Savings (Free rooms read-only)** from **Projected Full-Scope Savings (after live room booking + live meal ordering)** so reviewers see a clear, honest distinction.)*

#### Suggested Scenario Table Template (For External LLM Once Inputs Are Given)
| Scenario | Adoption Rate | Hours Saved / Year | Loaded Rate (IDR/hr) | Gross Saving (IDR/year) | Net Saving (IDR/year) |
|---|---|---|---|---|---|
| Conservative (Free rooms only) | `[TBD]%` | `[TBD]` | `[TBD]` | `[TBD]` | `[TBD]` |
| Base (Rooms + live booking) | `[TBD]%` | `[TBD]` | `[TBD]` | `[TBD]` | `[TBD]` |
| Full Scope (Rooms + booking + Meals) | `[TBD]%` | `[TBD]` | `[TBD]` | `[TBD]` | `[TBD]` |

---

## 4. Prompt Note for Using This Document in Another LLM

When pasting this Markdown into a separate LLM to draft your final Kaizen presentation/report:
1. **Do not invent missing numbers.** Keep `[TBD]` markers or ask the user for `N`, `W`, `S_r`, `T_before`, `T_after`, and `H_rate` (IDR/hr) before outputting final calculations.
2. **State the prototype status accurately:** Free rooms reads live SharePoint data (read-only); Meals uses sample data; Connect works and sanitizes PII/secrets; all 24 unit tests pass.
3. **Frame automation accurately:** Describe it as lightweight **browser-based workflow automation / UI overlay extension** (not UiPath/RPA/Power Automate), while noting the planned collaboration with a **single Power Automate flow** for safe 5-step room booking.
4. **Separate realized vs. projected benefits** if live meal ordering and room booking are not yet deployed when the report is submitted.
