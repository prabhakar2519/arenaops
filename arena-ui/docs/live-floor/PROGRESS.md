# Live Floor & Snooker enhancements — implementation checkpoint

Last updated: 16 December 2026 (Claude, continuing Codex). Spec: "ArenaOps — Live Floor & Snooker Operational Enhancements" §1–36.
Companion notes: `README.md` (design decisions) and `RESULTS.md` (Codex verification and layout measurements).

Status legend: COMPLETED = implemented and covered by an executed automated test; UNVERIFIED = code exists, not exercised by an executed test; PARTIAL; NOT STARTED; BLOCKED.

| § | Requirement | Status | Main files | Verification / remaining |
|---|---|---|---|---|
| 3,5,6 | Compact header, metrics as filters, shortcut bar above facilities (sticky), All/Available/Running, search, sport filter | COMPLETED | `sessions/running-dashboard.component.{html,ts}`, `dashboard-structure.scss` | `live-floor-compact.spec.ts` |
| 4 | Shared terminology desktop/mobile | COMPLETED | same template for all viewports | compact spec, tablet/mobile viewports |
| 7 | Compact actionable alerts, hidden when none | COMPLETED | `.floor-alerts` | compact spec |
| 8,9 | Compact running/available cards, Grid/List with saved preference, 6/15/30/50 facilities | COMPLETED | `ui/facility-card.component.ts` | `live-floor-measurements.spec.ts`, see RESULTS.md |
| 10 | Facility released on stop regardless of payment | COMPLETED | existing checkout engine | `live-floor-workflows.spec.ts` (deferred settlement) |
| 11,12 | Start dialog: known-customer search, Open-ended default for snooker, Planned Duration 30/60/90/120/custom, server estimate; badminton unchanged | COMPLETED | running-dashboard | workflows spec, `badminton-play.spec.ts` |
| 13–15 | Flexible/Strict policy, 7-minute reminders, shared acknowledgement, superseding/resolution | COMPLETED (backend) | `play/SessionDeadline`, `OperationalNotice`, `PlayEngine`, `DashboardNotifications`, Liquibase `R1_34_live_floor/01-timing.xml` | `SessionDeadlineTest`, `SessionEndingAcknowledgementTest`; PostgreSQL run claimed by Codex, not re-run |
| 16 | Pause/Resume preserved | COMPLETED | unchanged rule | workflows spec |
| 17 | Smart Reservation dialog | COMPLETED (Claude) | running-dashboard: `reservationTimeline`, `reservationOverlap`, `setReservationMinutes`, `reservationChanged` | `live-floor-continuation.spec.ts`, `scripts/test-session-checkout.mjs`. Server calendar now loads for every sport; snooker falls back to floor data if the calendar is denied/unavailable. Slot alignment remains badminton-only (matches backend). |
| 18 | Walk-in before reservation: window, alternatives, expected vs confirmed | COMPLETED (Claude) | `walkInOptions`, `useWalkInFacility` | continuation spec |
| 19 | Transfer: rates, change label, next reservation, playing window, current deadline | COMPLETED (Claude for window/deadline) | transfer dialog | transfer behaviour covered by `shared-facility-operations.spec.ts`; new labels not separately asserted |
| 20,21 | Branded QR check-in, awaiting/expired states | PARTIAL | `checkin/public-checkin.component.ts` | Live "confirmed/rejected" status needs a public status credential the contract lacks — documented, not fabricated |
| 22 | Staff check-ins: availability, masked mobile, countdown, shared start editor | COMPLETED (Claude: availability column) | `checkinAvailability` | continuation spec, workflows spec |
| 23 | Usage & Payments tabs | COMPLETED | `play/session-operations.component.ts`, `RunningSessionService` | `SessionCheckoutIntegrationTest` |
| 24,26 | Settlement panel; Quick Stop vs settle later vs collect | COMPLETED (Claude: exclusive radio options, previously received, amount to collect, Collect full) | stop dialog, `settlementOption` | continuation + workflows specs, `dashboard.spec.ts` UI-12/13 |
| 25 | Frozen quotes with countdown/refresh | COMPLETED | stop dialog | workflows spec |
| 27 | Discounts, Cancel under More Actions | COMPLETED | stop dialog | existing discount specs |
| 28 | Compact presence | COMPLETED | `presence/team-presence.component.ts` | `business-overview-compact.spec.ts` |
| 29 | Actor attribution | COMPLETED (existing audit) | `AuditService` | checkout integration tests |
| 30–32 | Responsive layouts, performance | COMPLETED in Chromium viewports | — | Not verified on Android hardware/APK |

## Defects fixed during continuation
- Hourly reservation grid compared `HH:mm` slot strings with backend `HH:mm:ss` timestamps, so the slot immediately after a booking showed as booked. Normalised to minutes.
- Quick Stop and "settle later" were independent checkboxes although the backend stores a single stop type (QUICK wins). Now one radio group.
- `arena-core/target` contained a truncated class file from the interrupted run; a clean compile fixed it (build output only).

## Not in this spec
Codex also started an unrelated "Action Centre" (`arena-core/.../actions/`, `arena-ui/src/app/actions/`). It compiles and builds; it was not reviewed or extended here.

## Remaining / blockers
- Public QR live confirmation polling (see §20–21 row).
- Known-customer search filters the loaded customer page only.
- Real device / APK, live Keycloak session and production PostgreSQL migration not verified.
- OpenAPI source-review manifest: see RESULTS.md; no API contract change was made in this continuation.

## Verification executed in this continuation (16 Dec 2026)
- `mvn clean test-compile` (core) OK. Focused core tests: SessionCheckoutIntegration 30, SharedFacilityOperationsIntegration 36, SessionDeadline 6, SessionEndingAcknowledgement 2, PresenceService 7, DashboardDisplayOptions 2 — 83 passed.
- `ng build` OK; `npm run e2e:typecheck` OK; `npm test` 306 passed before the 3 new checkout unit tests; `scripts/test-session-checkout.mjs` 22/22 after.
- Playwright (desktop-light + tablet-dark): dashboard, live-floor-compact, live-floor-workflows, live-floor-continuation, booking-planner, business-overview-compact — 146 passed, 0 failed.
- Baseline comparison: the same regression set run against a pre-continuation build failed identically (74 vs 72 failures, no new failures introduced).

## Stale pre-redesign specs (failed before this continuation too)
`e2e/pages/dashboard.ts` and `dashboard.spec.ts` were migrated to current terminology (now 58/58). Still asserting the pre-redesign presentation and failing:
- `shared-facility-operations.spec.ts` — whole-card background tints (Ending soon/Overtime/running), "Reserved sessions" tab label at 390/1440.
- `badminton-play.spec.ts` — exact `body` theme class, old overtime sentence, start dialog submit label.
- Not run here and likely stale for the same reason: `consolidated-dashboard`, `mobile-dashboard`, `emerald-frost` (reference "Active floor").
Decide per assertion whether the old visual rule is still required (e.g. whole-card status tint) before rewriting.
