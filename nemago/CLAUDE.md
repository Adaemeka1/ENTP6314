# nemago

Working rules for this subfolder. See [prd.md](prd.md) for the product spec.
This file applies only within `nemago/` and does not override or replace the
root [`../CLAUDE.md`](../CLAUDE.md), which still governs the unrelated
`Session2_BadPrompt` / `Session2_DetailedPrompt` comparison project.

## What this folder is

- `prd.md`: the spec for NemaGo as a **commercial MVP**, an on-demand
  roadside dispatch platform with real triage, matching, pricing, payments and
  a predictive-maintenance engine. This is the source of truth for scope.
- `index.html`: the **original clickable prototype**, a single-file simulated
  demo with mocked diagnosis, pricing, matching and tracking. It predates the
  MVP spec and does not implement it. It is deployed to Vercel from this
  folder (`.vercel/`).
- `app/`: the **MVP app** (Next.js + Supabase Auth, approved 2026-10-21).
  So far it has sign-in (F0), driver/mechanic tables, a simulated payment
  screen and a keyword-based Car Helper chat (these are demos, not the real
  F1/F5 features), plus a first cut of F3 dispatch: live driver requests and
  mechanic accept (Supabase Realtime), Stripe Connect payments (F5a to F5f in the
  PRD), a visible Smart Dispatch Match (F3 first cut), and an F1 first cut: saved
  vehicles and a guided demo triage. Setup steps are in `app/README.md`.
- `research/`: market and competitor research.
- `strategy/`: spec audits (`spec-audit.md` is current; `spec-audit-v1.md`
  audited the earlier prototype PRD).

## The prototype (`index.html`)

If asked to change the prototype, keep its original constraints: one file
with inline CSS and JS, no dependencies, no network calls, everything mocked
client-side. Do not grow it into the MVP piece by piece.

## Building the MVP

- **Stack:** Next.js (App Router) + Supabase (Auth and Postgres), hosted
  on Vercel, plus **Stripe Connect** for payments (approved 2026-10-29, test
  mode only). MVP code lives in `app/`, not in `index.html`. Adding another
  major service or framework still needs explicit approval first.
- **Auth rules:** check sign-in on the server with `supabase.auth.getUser()`.
  Protect data with Row Level Security; users must never be able to set
  their own `mechanic_verified`. Database changes go in `app/supabase/`.
- **`app/` is not part of the prototype deploy.** `.vercelignore` keeps it
  out of `npx vercel --prod` runs from this folder; the app gets its own
  Vercel project.
- **Build in the PRD's feature order (F0 to F7)**, one feature at a time, and
  check each against its "Done means" line before moving on.
- **Don't build anything on the PRD's "Out of scope for the MVP" list**, even
  if it would be easy. Treat a request for one of those items as a scope
  change and confirm it first.
- **Don't silently settle an "Open decision".** If work depends on one (launch
  segment, city, fees, Mitchell 1 vs. ALLDATA, contractor vs. employee, etc.),
  ask, or make it a clearly labeled config value with a placeholder.

## Integrations and secrets

- Use sandbox or test credentials only (Stripe test mode, provider sandboxes).
  Never use live keys during development.
- Never commit API keys, tokens or credentials. Keep them in environment
  variables or an untracked local env file, and add it to `.gitignore`.
- Mitchell 1 / ALLDATA data is licensed: don't commit copies of their data
  into the repo, and don't call them until the licence question in the PRD
  is resolved.

### Stripe Connect (payments)

Test mode only (`sk_test_...`). Never use live keys, and never put any key in
chat, in the repo, or in `.env.example` (placeholders only). Real values live in
Vercel's Environment Variables (and an untracked `app/.env.local` for local runs).

Environment variables (all server-side secrets except the site URL):

| Variable | What it is | Where to get it |
|---|---|---|
| `STRIPE_SECRET_KEY` | Stripe test secret key, `sk_test_...` | Stripe Dashboard -> Developers -> API keys |
| `STRIPE_WEBHOOK_SECRET` | Signing secret for our webhook endpoint, `whsec_...` | Stripe Dashboard -> Developers -> Webhooks -> the endpoint |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret key. Bypasses all security rules. Server routes only, never `NEXT_PUBLIC_`, never in client code | Supabase -> Project Settings -> API keys |
| `NEXT_PUBLIC_SITE_URL` | Public address of the app, e.g. `https://nemago-app.vercel.app`. Used for Stripe return links | Vercel project URL |

Backend API routes (all in `app/app/api/`, all server-only):

| Path | Who calls it | What it does |
|---|---|---|
| `POST /api/checkout` | Driver | Validates a booking (fixed-price or diagnosis, with the vehicle), creates the request (`awaiting_payment`) and a Stripe Checkout Session priced on the server; returns the Stripe URL. `{requestId}` alone resumes payment for an unpaid request |
| `POST /api/stripe/webhook` | Stripe only (no sign-in; verified by signature) | `checkout.session.completed` -> request becomes `open`; `checkout.session.expired` -> cancelled; refunds stray payments |
| `POST /api/stripe/connect/onboard` | Verified mechanic | Creates the mechanic's Stripe account if needed (Accounts v2: Express dashboard, recipient config, NemaGo collects fees and losses) and returns the onboarding link ("Set Up Payouts") |
| `POST /api/stripe/connect/status` | Mechanic | Asks Stripe if payouts are enabled and saves the answer |
| `POST /api/dispatch/arrive` | Accepting mechanic | "I've arrived". Ends the driver's refund window. Diagnosis jobs: pays the mechanic 90% of the $80 now. Safe to repeat (never pays twice) |
| `POST /api/dispatch/complete` | Accepting mechanic | Completes the job (diagnosis jobs: after the diagnosis note; fixed-price jobs: after arriving) and pays 90% of the labor via a Stripe transfer. Also retries a failed payout |
| `POST /api/match` | Driver (own request only) | Read-only. Scores and ranks eligible mechanics (waiting: top 3, no names; accepted: that mechanic's breakdown). Returns 503 `match_unavailable` if `match.sql` has not been run, and the screen then hides the panel |
| `POST /api/triage` | Driver | Read-only. Validates the picked warning lights, symptoms and description and returns the **demo** triage result (cause, confidence, safety call, service). No AI provider, no photos, no database writes |
| `POST /api/repair/pay` | Driver | "Pay Final Balance" (only after the repair is marked complete): opens Stripe Checkout for the saved quote's balance (parts + labor - $80 credit). The webhook completes the job and pays the mechanic |
| `POST /api/repair/complete` | Accepting mechanic | Retries a failed repair payout (and finishes repairs paid under the earlier flow). Safe to repeat (never pays twice) |
| `POST /api/review` | Driver | Saves the star rating, tags and comment for their completed job, then opens Stripe Checkout for the chosen tip |
| `POST /api/tip` | Driver | Opens Stripe Checkout again for a tip they chose but didn't pay. 100% goes to the mechanic when the webhook confirms it |
| `POST /api/photo/purge` | Any signed-in user (the driver's screen calls it when a job closes) | Deletes the issue photos of jobs that are already closed. Takes no input |
| `GET /api/cron/purge-photos` | Vercel cron, daily (public, no input) | Same clean-up as a safety net |
| `POST /api/dispatch/cancel` | Driver | Cancels the request. Before the mechanic arrives: full refund. After arrival: no refund, the mechanic is paid their 90% |

Shared server code: `app/lib/stripe.ts` (Stripe client, site URL),
`app/lib/supabase/admin.ts` (service-role client), `app/lib/fees.ts` (the $35 / $80 / $115
price). Database changes: `app/supabase/payments.sql`.

Money rules:

- **Amounts are decided on the server** (`lib/fees.ts`), never taken from the
  browser. The webhook checks the paid amount against the saved price.
- **Only the signed webhook marks a request paid.** The success page the driver
  lands on after Stripe is just a message. The webhook route must read the raw
  request body, and `/api/stripe/webhook` must stay public in
  `lib/supabase/middleware.ts` (Stripe has no sign-in cookie).
- **Request status flow:** `awaiting_payment` -> `open` (paid, visible to
  mechanics) -> `accepted` -> `arrived` (mechanic tapped "I've arrived") ->
  `diagnosed` (diagnosis jobs only) -> `in_progress` (repair quote approved, balance not yet paid) ->
  `completed`; or `cancelled`. Not `searching` or `matched`: "matched" means a
  mechanic accepted.
- **Prices** (constants in `lib/fees.ts`, calculation in `lib/pricing.ts`): a diagnosis
  booking is $115.00 = $35.00 NemaGo Dispatch Fee + $80.00 Diagnosis Fee; a fixed-price
  booking is tiered labor + NemaGo-sourced parts + the $35.00 dispatch fee. Cancel before the
  mechanic taps "I've arrived" -> full refund (including the $35). After arrival there is no
  refund: the $35 and the parts stay with NemaGo and the mechanic is paid 90% of the labor /
  diagnosis bucket (diagnosis jobs: $72 on arrival; fixed-price jobs: on completion, or on a
  cancel after arrival). Completion is only allowed from `diagnosed` (diagnosis jobs) or
  `arrived` (fixed-price jobs). These rules live in `admin_begin_arrival`,
  `admin_begin_cancel` and `admin_begin_completion` in `app/supabase/booking.sql`
  (which supersedes `pricing-diagnostic.sql`'s versions).
- **Separate charges and transfers:** the driver pays NemaGo's platform account;
  on completion NemaGo transfers the mechanic's share. NemaGo's fee stays in the
  platform balance. Use idempotency keys on every Stripe write so retries never
  pay or refund twice.
- Stripe IDs live in `dispatch_payments`, which only the server (service role)
  can read. Never store card details.
- **Accounts v2 only.** Stripe rejects the old `accounts.create({ type: "express" })`
  for new platforms, so mechanic accounts use `stripe.v2.core.accounts` and
  `stripe.v2.core.accountLinks`. Because the driver pays NemaGo first and the
  mechanic is paid later (separate charges and transfers), Stripe only allows
  NemaGo as the losses collector. This needs the "Refunds and chargebacks
  liability acknowledgement" accepted once in Stripe (Settings -> Connect ->
  Platform profile). "Managed Risk" (Stripe collects losses) does not work for
  this flow.
- The US country code is a labeled placeholder (open decision in the PRD). The
  $35 / $80 split is decided; open items are listed in the PRD.

### Two-path booking, vehicle tiers and parts (update after F5)

- **Run `app/supabase/booking.sql` before deploying this update.** Without it the booking
  screens fail.
- **Pages:** `/driver/request` (chooser "How can we help today?" + live status),
  `/driver/book/service` (I Know What I Need) and `/driver/book/diagnosis` (Something Is Wrong).
  Code: `lib/vehicleTier.ts` (tier from make/model, placeholder lists), `lib/services.ts`
  (10 services; `partsShare` is a PLACEHOLDER split of price into parts and labor),
  `lib/pricing.ts` (`priceBooking`, `tieredPriceDollars` = base x tier rounded to the nearest
  $5, `MECHANIC_PERCENT` = 90), `lib/booking.ts` (validation, shared by browser and server),
  `components/booking/*`.
- **Prices are always recomputed on the server** from the service id and the vehicle. The
  browser's amounts are ignored.
- **Money buckets** live in `job_transactions`: `dispatch_fee` ($35, 100% NemaGo),
  `parts_total` (100% NemaGo), `labor_and_diag_total` (90% mechanic, 10% NemaGo). The old
  `platform_fee_cents` column still equals price minus the mechanic's payout, so
  `lib/payout.ts` is unchanged.
- **Parts policy:** NemaGo buys all parts; the warranty is the manufacturer's, NemaGo does not warranty parts itself. No customer-supplied parts, no mechanic
  reimbursement. The policy text (`PartsTrustBadge`) must appear on every checkout screen.
  Store and order number in `parts_orders` are entered by staff via SQL until a real store
  integration exists. Never invent them. (Owner-approved exception: the technician's parts card shows a
  **labelled "Demo order"** sample store and 4-digit pickup PIN until a real store connection exists; see
  "Launch-readiness updates" below. Real staff-entered values always win, and the demo label must stay.)
- **Refund cut-off** is the "I've arrived" tap (`/api/dispatch/arrive`), not the diagnosis note.

### Live job tracking map (driver screen)

- **What:** once a mechanic accepts, the driver's job card shows a Leaflet street map, a moving
  mechanic icon, a live ETA / status (Mechanic assigned, En route to your location, Arrived) and a
  mechanic card (initials, ASE badge, rating, van, Message / Call). Code: `components/tracking/`
  (`JobTracker.tsx`, `TrackingMap.tsx`), `lib/tracking.ts` (pure maths), `lib/demoRoutes.ts`
  (three saved Dallas road routes), styles at the end of `app/globals.css`.
- **The movement is SIMULATED.** NemaGo has no live location (and live locations must not be
  stored), so the van is placed on a saved route from the real accept time and the mechanic's real
  ETA. "Arrived" only shows when the mechanic taps "I've arrived". The rating and van are demo
  values; ASE is real. The card says so on screen. Message / Call only show a "not switched on
  yet" note: drivers never get a mechanic's phone number.
- **Hidden demo switch:** opening the driver screen with `?demo=fast` (for example `/driver/request?demo=fast`) plays the whole
  trip in about 15 seconds from page load. There is no button or visible sign of it; without the
  parameter everything runs at real speed.
- **Tiles:** OpenStreetMap's own tiles (no key). CartoDB's free tiles now return "API key
  required". OSM's policy is for light use: switch the one `TILES` URL in `TrackingMap.tsx` to a
  paid provider before real traffic.
- `/api/match` now also answers for the `arrived` status (read-only) so the card keeps its ASE badge
  and rating after arrival.

### Secondary Approval Gate: repair quote after a diagnosis (Path B)

- **Run `app/supabase/repair.sql` before deploying this.** If it hasn't been run, the quote form and
  the driver's approval card quietly hide (they read `repair_quotes` on their own, so nothing else breaks).
- **Flow (approve first, pay after the repair):** diagnosis job -> mechanic records the diagnosis
  (`diagnosed`) -> mechanic sends ONE "Send Repair Quote" (issue summary, repair description, photo proof,
  parts total, labor total, repair date and a 2-hour time window) -> driver sees the "Secondary Approval
  Gate" card -> **Approve Repair Quote** (RPC `approve_repair_quote`, no charge: quote `approved`, job
  **`in_progress`**, parts order created) -> mechanic repairs and taps **Mark Repair Complete** (RPC
  `mark_repair_complete`: quote `balance_due`, job still `in_progress`) -> driver taps **Pay Final
  Balance** (Stripe Checkout, test mode) -> the webhook marks quote and job **`completed`** and pays the
  mechanic automatically; the receipt, warranty summary and Rate & Tip card then appear. **Decline
  Repair** (before approval only) closes the job (`completed`; the mechanic keeps the 90% of the $80 paid
  on arrival; the $80 is not refunded). While `in_progress` the existing cancel and complete functions
  refuse the job, so the final payment can't be skipped from the app.
- **No card hold:** nothing is authorised or saved at approval, so a driver could leave without paying
  (open item, see the PRD). On-screen text must not say a card is on file or held; the line under
  "Approve Repair Quote" says nothing is charged today.
- **Can't Complete / Cancel Repair** (run `app/supabase/repair-cancel.sql` after `repair.sql`): while the
  quote is `approved`, the assigned technician can close it with a reason (car owner canceled, part
  unavailable, needs shop lift, other) via RPC `cancel_repair`: quote and job become `cancelled`, the parts
  order is cancelled, nothing is charged for the repair, the visit payment is not refunded, and the car
  owner can book again. Not offered once the repair is marked complete (`balance_due`).
- **Legacy:** quote status `paid` only exists on repairs paid up front under the earlier flow; the
  mechanic finishes those with "Mark repair complete" on the completed card (`/api/repair/complete`,
  which also retries a failed repair payout).
- **Math** (`lib/repair.ts`, mirrored in `repair.sql`): net balance due = parts total + labor total -
  $80.00 diagnostic credit. Labor must be at least $80 and the balance due at least $1. The first $80
  of labor was already split 90/10 as the diagnosis fee, so only (labor - $80) is split now.
- **Buckets for the balance:** `parts_total` 100% NemaGo; `labor_total - $80` 90% mechanic (Stripe
  Connect transfer when the driver's final payment is confirmed) / 10% NemaGo; there is no dispatch fee on the repair.
  Parts follow the parts policy (NemaGo buys them, the manufacturer's warranty; the trust badge is on the
  approval card and on Stripe's page). Approving a quote with parts creates a `parts_orders` row.
- **Code:** `components/repair/*` (`RepairQuoteForm`, `RepairQuoteGate` + `RepairProgress` +
  `RepairOutcomeNote`, `MechanicRepair`, `DemoPhoto`, `RepairBreakdown`), `lib/repair.ts` (pure),
  `lib/repairPay.ts` (server money), `lib/useRepairQuote.ts`, `app/api/repair/{pay,complete}`.
  The webhook sends `kind: "repair"` sessions to `handleRepairPaid`. The quote is written with RPCs
  (`submit_repair_quote`, `approve_repair_quote`, `mark_repair_complete`, `decline_repair_quote`); the money
  functions are `admin_*repair*`.
- **Money safety:** the charge is read from the saved quote, never the browser. Only Stripe's signed
  webhook marks it paid; a payment for a repair that isn't finished, a duplicate, or a wrong amount is
  refunded. The repair transfer uses its own group `repair_<id>` and an idempotency key. A trigger on
  `dispatch_requests` withdraws an unanswered quote if the job is closed another way.
- **Photo proof is a DEMO picker** (6 labelled drawings, including a "Use sample under-hood photo (for testing)" button): real photo upload needs a consent and storage
  flow first (see Data handling). A quote can't be edited after it's sent.
- **Demo rating:** `demoSignals()` in `lib/match.ts` now shows every demo mechanic as 5.0 stars.

### Rate & Tip Your Mechanic (driver, after a completed job)

- **Run `app/supabase/reviews.sql` before deploying this.** If it hasn't been run, the card
  quietly hides itself (it reads `job_reviews` on its own, so the rest of the driver screen
  keeps working).
- **Screen:** `components/RateTipCard.tsx`, shown by `DriverDispatch` when the driver's last
  request is `completed`. 1 to 5 stars, quick tags (On Time, Clear Photo Proof, Clean Work,
  Great Communication), optional comment (500 characters), tip $0 / $5 / $10 / $15 / Custom
  ($1 to $200) and the note "100% of your tip goes directly to your mechanic."
- **Database:** `job_reviews` (one per job, saved only by `submit_review()`; the driver and the
  assigned mechanic can read it; nobody can edit it) and the private `tip_payments` (no browser
  access, like `dispatch_payments`). Tip rules are in `lib/review.ts` (shared) and `lib/tip.ts` (server).
- **Routes:** `POST /api/review` saves the review, then opens Stripe Checkout for the chosen tip.
  `POST /api/tip` finishes a chosen-but-unpaid tip. The webhook sends `kind: "tip"` sessions to
  `handleTipPaid`, never to the job-payment code.
- **Tip money rules:** the amount comes from the saved review, never the browser. Only Stripe's signed
  webhook marks a tip paid, then 100% is transferred to the mechanic with `source_transaction` and an
  idempotency key (no application fee). Tips use their own transfer group `tip_<id>` so they can never be
  confused with the job payout (`dispatch_<id>`). A duplicate or wrong-amount tip payment is refunded.
  NemaGo still pays Stripe's card-processing fee on the tip charge; the mechanic gets the whole tip.
- A review is saved once and can't be changed. If the driver abandons the tip payment, the review
  stays and the card offers "Pay tip" again.
- Not built yet: showing reviews or tips on the mechanic's screen (the mechanic can read their
  reviews in the database already).

### Smart Dispatch Match (PRD F3)

- **Code:** `app/lib/match.ts` (pure scoring, no imports, used in the browser and on the
  server), `app/components/MatchBreakdown.tsx` and `MatchPanel.tsx` (display),
  `app/app/api/match/route.ts` (driver's ranking), `app/supabase/match.sql`
  (`admin_match_candidates()`, service-role only).
- **Five weighted factors:** proximity & live ETA 30, ASE skill match 25, shift
  availability 20, parts readiness 10, quality 15. These weights are **placeholders**
  (PRD open decision) and must always add up to 100.
- **Real vs. demo:** only ASE certification and eligibility (verified + payouts
  enabled) are real. ETA, shift, parts, rating and acceptance rate are simulated by
  `demoSignals()` and must stay labelled "Demo signals" on screen until real data
  exists. Do not present them as real.
- **Privacy:** never send a driver's browser a mechanic's id, phone, certification
  number or last name. Before acceptance mechanics are "Mechanic 1, 2, 3"; after,
  only the first name. Scores are calculated on demand and not stored.
- The match is **display-only**: it must not change who can see or accept a job, or
  touch any price, payment or payout.

### Vehicles and guided triage (PRD F1)

- **Pages:** `/driver/vehicles` (add, view, update mileage, remove) and `/driver/triage`
  (guided intake and result). Code: `lib/vehicles.ts` and `lib/triage.ts` (pure, no
  imports), `components/VehicleManager.tsx`, `TriageFlow.tsx`, `TriageResultCard.tsx`,
  `PhotoDropZone.tsx`, `app/api/triage/route.ts`. Database: `app/supabase/vehicles.sql`.
- **`vehicles` table:** drivers read, add, edit (year, make, model, mileage only) and delete
  only their own rows through Row Level Security, up to 10 each. Mechanics and the server
  key cannot read it. The driver's browser talks to it directly with their own sign-in.
- **The triage is a DEMO.** `lib/triage.ts` is rules, not an AI vision model, and every
  result must stay labelled "Demo triage". **Do not add an AI/vision provider or key without
  the owner's explicit approval** (new major service). When one is approved it plugs in
  behind `/api/triage` with the same request and response shape.
- **Triage photos never leave the device.** `PhotoDropZone` (triage screen) only previews the file. The booking screens
  use it differently (see "Driver issue photo" below). Do not upload
  or store photos until a consent and storage flow exists (see the PRD data table).
- **The handoff to a request** goes through `sessionStorage` (`nemago.triage`, expires in an
  hour), never the URL, so no symptom text ends up in an address. The request screen then
  writes the car and a one-line triage into the request description with `composeProblem`
  (max 500 characters). `/api/checkout`, the webhook and every money rule are unchanged:
  the vehicle is only text in the existing description, not a new column.
- Triage must route low-confidence results to a **diagnostic visit**, never a specific
  repair (PRD F1).

### Launch-readiness updates (technician wording, issue photo, parts PIN, safety check, receipt)

- **"Car Owner" in the UI.** Everything people read says "car owner" / "Car Owner", never "driver", except
  "driver's license" for ID checks. Database names (`drivers`, `driver_id`, `driver_first_name`), routes
  (`/driver/...`) and the role value `"driver"` are unchanged. New text must say "car owner".
- **"Technician" in the UI.** Everything people read says "technician" / "Technician". Code, routes
  (`/mechanic/...`), database names (`mechanic_id`, `mechanic_first_name`, `is_verified_mechanic()`), and
  the role value `"mechanic"` stay as they are so nothing breaks. New text must say "technician". Brand
  names like YourMechanic are left alone.
- **Driver issue photo** (run `app/supabase/issue-photos.sql` first; if it hasn't been run, the photo
  field uploads fail with a friendly message and the technician view shows nothing). The driver adds a photo
  on either booking screen and must tick a consent box. After `/api/checkout` saves the booking (it now also
  returns `requestId`), the browser re-saves the picture as a plain JPEG (drops GPS tags), uploads it to the
  PRIVATE bucket `issue-photos` at `<requestId>/issue.jpg`, then calls the RPC `attach_issue_photo`
  (records consent, path computed in the database). Code: `components/booking/IssuePhotoField.tsx`,
  `lib/issuePhoto.ts`, `lib/issuePhotoConst.ts`, `components/IssuePhoto.tsx` (technician view with
  tap-to-enlarge, signed link valid 10 minutes), table `job_photos`.
  **Access:** the driver reads their own; a verified technician reads it only while the job is `open` or
  assigned to them. **Deletion:** a trigger marks the photo closed when the job becomes `completed` or
  `cancelled` (technicians lose access at once); `lib/photoCleanup.ts` then deletes the file from Storage
  (called from the webhook, `/api/dispatch/complete`, `/api/dispatch/cancel`, `/api/photo/purge` which the
  driver's screen calls when a job closes, and a daily Vercel cron `/api/cron/purge-photos` in `vercel.json`
  as the safety net). The cron route is public (no input; it only deletes photos of already-closed jobs).
  Photos are NOT kept for training; that needs its own consent first. Deleting rows in Storage with SQL does
  not remove the file: always delete through the Storage API.
- **Parts status and pickup PIN** (`components/booking/PartsPickupCard.tsx`, `lib/partsStatus.ts`): the card
  moves by itself Order received -> Being processed -> **Processed & Ready for Pickup** (green), counted from
  the accept time (6 s / 18 s), or from page load with the hidden `?demo=fast` (2 s / 5 s). When ready it shows
  the store, a 4-digit Order Pickup PIN and "Government Photo ID Required at Counter". **DEMO:** the timer,
  sample store name and PIN (made from the job id) are not real; the card says "Demo order" unless staff
  entered a real store name. Staff-set `ready` / `picked_up` always win.
- **On-site safety check** (`components/SafetyCheck.tsx`): after "I've arrived", the diagnosis form and
  "Mark job complete" stay hidden until the technician ticks "Vehicle VIN / plate verified" and "Parked safely
  away from traffic". Remembered on the device only; NOT saved to the database.
- **Digital receipt & warranty** (`components/DigitalReceipt.tsx`, `lib/warranty.ts`,
  `components/booking/WarrantyNotice.tsx`): on the driver's completed job, itemizes the visit, any approved
  repair (parts, labor, the $80.00 diagnostic credit applied, balance), the total, and a "6-Month Labor
  Warranty" badge (only when work was actually done). The owner's warranty notice (6-month labor warranty; no mileage
  figure) appears on both booking screens, the repair approval card, the receipt, the FAQ and the footer. Note: the notice mentions customer-supplied parts, but
  our parts policy does not allow them; the wording is the owner's, kept as written.

### Public storefront and driver home

- `/` shows the public storefront (`components/site/*`, page `app/page.tsx`) to signed-out visitors; signed-in
  people are redirected to their own home as before. `/`, `/terms` and `/privacy` are public in
  `lib/supabase/middleware.ts`. Sticky nav: How It Works, Services & Pricing, FAQ, **For Technicians** (`/login`) and
  **Request a Technician** (goes to `/driver/request`, via sign-in). Hero badges include "Manufacturer-Warrantied
  Parts". Service-card prices are computed from `lib/services.ts`,
  `lib/vehicleTier.ts` and `lib/fees.ts`; don't hard-code them. Alternator/starter isn't on the menu, so it
  shows the diagnosis visit price.
- Hero photo: a free Unsplash photo hotlinked from `images.unsplash.com` (`lib/siteInfo.ts`).
- **Placeholders:** operating hours are SAMPLE hours (`SAMPLE_HOURS`, labelled on screen, owner to decide).
  `/terms` and `/privacy` are labelled drafts, not legal advice. Nothing enforces the DFW service area yet.
- **Keep claims honest:** the live map and repair-quote photos are simulated; the owner had the homepage's
  "Demo note" sentence removed (2026-12-03), so the in-app demo labels are now what says so. Star ratings
  shown while matching are 5.0 sample values and the FAQ says so.
- **Sign-in page** (`app/login/page.tsx`, `components/LoginForm.tsx`, `AppleButton.tsx`): one "phone number or
  email" box. An email reveals the password step (the same `signInWithPassword` action); a phone number only
  shows an "SMS coming in pilot launch" notice (no SMS provider; adding one needs approval). Google is the
  existing OAuth. **Apple is a placeholder button** that shows a notice. No trust pills or warranty text on
  this page; the other auth pages keep `AuthCard`.
- **Driver home** has only two cards: "Request a technician" (featured) and "My vehicles". The Car Helper chat
  and "Report a car problem" triage screens (and `/api/triage`) were **removed at the owner's request**
  (2026-12-03); old links redirect to `/driver` (`next.config.ts`). The F1 triage description below is history;
  `lib/triage.ts` remains only for the unused booking handoff.
- The issue photo field also has a "Use Sample Car Issue Photo" button (`lib/samplePhoto.ts`, drawn in the
  browser, stamped SAMPLE); it goes through the same consent and private upload.

### App tour (`/demo`)

- A public, self-playing walkthrough for pitch videos: `app/app/demo/page.tsx` and
  `app/components/demo/*` (the narration, scene lengths and pace are in `script.ts`). The homepage
  "How It Works" section links to it ("Watch 2-Min App Tour").
- It reuses the real screens and components with **sample data**. It must never call the database,
  the API routes or Stripe: forms are never submitted. The payment screen, matching card, rating
  card and technician cards are demo-only copies, so update them when the real screens change.
- The header says "Simulated walkthrough · sample data"; keep that label. Inside the tour only,
  green badges are recoloured sky/navy and the map is greyscale; the live app is unchanged.

## Design system

One stylesheet, `app/app/globals.css`, for every screen. Calm, high-trust, readable
in bright outdoor glare: deep slate navy `#0F172A` (header, headings, text),
soft off-white cards `#F8FAFC` with 2px borders, emerald badges for "Verified" and
"Price locked", sky blue `#38BDF8` for the main action. **There is no orange anywhere in the
app** (owner's rule since the two-path booking update; the four `--action*` tokens at the top
of the stylesheet are the only place to change the action colour). **Action buttons use navy
text on sky blue** (about 8:1 contrast). Base text is 17px, tap
targets are at least 54px, and colour pairs must keep WCAG AA contrast. Components rely
on the class names in this file, so change styles in the stylesheet and rename
classes only with the components. Stripe's payment page is Stripe's own and cannot be
restyled.

## Data handling

Follow the PRD's "Data we store" table exactly:

- Never store card numbers; card data stays with the payment provider.
- Live driver and mechanic locations are used live only, not persisted
  (keep the job address only).
- Symptom photos and descriptions are kept for training only with the
  driver's consent; otherwise delete them when the job closes.
- Training data has personal identifiers removed.
- Support driver data export and deletion.

If a feature needs to keep data the table doesn't list, flag it and update
the PRD before building it.

## Next up in class (Session 8, Part 11)

We plan to tackle these two milestones next, in the room walkthrough:

- **Milestone 11a:** add Vercel Analytics.
- **Milestone 11f:** add email notifications with Resend (test API key only, kept in an env variable, never committed).

Not started yet. Don't build either one until we start it in class.
