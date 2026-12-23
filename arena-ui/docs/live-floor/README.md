# Live Floor operational enhancements

## Behavior and presentation

Live Floor reuses the existing dashboard, reservation, check-in, session, transfer, discount and checkout services. The compact header distinguishes live estimated charges from collected payments. Reservations, Check-ins, Unsettled and Recent Sessions remain in a sticky bar **above** facilities. Recent Sessions retains the existing 20-record quick reference; complete history remains in Session History.

All/Available/Running views, sport/type/search filters and personal Grid/List preferences share the same data on desktop and mobile. Paused, overtime, imminent deadlines and reservation conflicts retain semantic status handling. Inactive/ineligible facilities are excluded. Held reservations remain discoverable from All and Reservations. Cards use compact shared facility headers, side-by-side duration/charges, masked mobile information and accessible operational actions. Expandable details retain start and reservation information. Shared team presence is compact; expanded rows retain status details. Unknown/stale presence is not relabeled offline.

Snooker defaults to Open-ended. Planned Duration offers 30/60/90/120-minute shortcuts and a custom duration, with an authoritative pricing preview. No new start engine or mandatory customer registration is introduced. Known customer filtering reuses loaded existing customer records. The existing badminton mode, rate snapshot and fixed-duration behavior are retained.

Staff check-in confirmation now opens the same Start Session editor with prefilled customer data, then commits through the existing transactional check-in confirmation command. Countdown uses backend expiry; processed/expired requests leave the queue. Public QR inspection returns only venue branding, sport/facility/rate metadata and the existing nonce. It does not reveal customer history. The mobile page keeps name, unverified mobile, privacy acknowledgement, no OTP, no login and two-minute request expiry. It shows awaiting-confirmation/expiry, never falsely claims a session was confirmed. There is no public status-polling credential in the existing contract, so live confirmation/rejection after submission is not fabricated.

## Strict timing and shared acknowledgement

Existing sport Business Settings now include `FLEXIBLE` / `STRICT`, defaulting to FLEXIBLE to preserve current behavior. Both retain booking/extension restrictions and actual-usage billing. Strict generates one session-ending reminder at seven minutes before the earliest actual planned end, applicable reservation deadline or existing long-running restriction. Unrestricted open-ended play gets no invented planned deadline. A late start within the reminder window is discovered on the immediate operations refresh; the existing background scan also reconciles reminders.

The existing `operational_notice` infrastructure stores session/deadline identity, acknowledging user and timestamp. Notice generation is serialized by the academy lock and backed by a narrow unique index. The existing notification read endpoint persists team-wide acknowledgement for session-ending notices. Acknowledged notices cannot be reopened by unread/poll/relogin. Other notification kinds keep their existing per-user behavior. Revised deadlines/facilities supersede old reminders; ended sessions resolve pending reminders. The card countdown remains visible independently of notification acknowledgement.

Authorization matches the existing facility-operation capability; no financial permissions are granted to staff by reminder acknowledgement. Existing tenant checks remain authoritative. No automatic closure, transfer or billing pause is added. The previously existing long-running approval/timeout lifecycle is retained.

Liquibase `R1_34_live_floor/01-timing.xml` adds timing policy, deadline and acknowledgement fields and a partial unique notice index. All changes are additive and schema-qualified.

## Usage, payments and settlement

Usage & Payments has Usage, Payments and Activity tabs. Summary and usage allocations come from existing authoritative session pricing and the shared allocation method; previewing never finalizes usage rows. Original `usage` response data remains available, with additive `summary`, `usageSummary` and recorded `activity` fields. Historical rate snapshots and actual audit actors are retained. Payment records and refund commands reuse their existing idempotency keys and permissions. Activity is read through the existing audit service, never invented.

Stop quotes stay frozen at their server capture time. The panel shows expiry and requires an explicit refresh after expiration; it never silently changes the captured bill. Closing discards the quote and leaves play running. Settlement labels say **Expected Settlement Status** until backend completion. Full, partial and deferred payments preserve existing calculations. Cancel Session is under More Actions, separate from stopping and closing.

Quick Stop remains distinct from deferred/unconfirmed payment. With no agreed fixed charge or prior advance, a normal under-minute stop is ignored/cancelled without charge; Quick Stop retains the calculated short-session bill while recording no new collection. Both Quick Stop and deferred payment preserve their distinct stored stop types. Pause and Resume exclusions are unchanged; their actual actors now also produce audit events.

Transfer keeps identity, start time, accrued charges, rate segments, payments and commit-time destination validation. Its preview distinguishes increased/decreased/same rate and labels `price` as the estimate for remaining planned play. It does not imply a price change when rates match.

## Verification boundaries

Browser fixtures are isolated fictional operator data, not an authenticated live academy session. Real PostgreSQL service/MVC tests use a newly created disposable copy of the approved local rehearsal snapshot; Academy1 and identity systems are not modified. SMTP, external identity calls and schedulers are disabled in that test context. Real authenticated browser verification still awaits the approved session previously deferred by the user. Native device/hardware and APK validation were not performed; no native sync, package build or deployment was requested.

Matched before/after screenshots use the original saved template in an isolated `/tmp` build and the final application, with identical viewport, clock, role and running-facility fixtures. The baseline retains current shared business code and changes only the saved pre-enhancement presentation template. It is a reproducible layout comparison, not an old production release or a financial-regression baseline.
