# Live Floor implementation and verification — 16 December 2026

## Delivered

Compact Arena Fusion Live Floor; All/Available/Running with active-state filters; Grid/List persistence; sticky Reservations/Check-ins/Unsettled/Recent Sessions above facilities; compact shared presence; compact responsive running and available cards. Live estimates and collected payments remain separately labeled. Existing court/table graphics, tenant permissions and business services remain in use.

Snooker defaults to Open-ended, with optional planned-duration shortcuts. Existing fixed-duration badminton behavior remains. Staff QR requests use the same start editor. Public inspection includes venue/facility branding and rates without exposing customer history. Usage, Payments and Activity share the existing panel, authoritative billing allocation and actual audit records. Read-only usage estimates do not finalize rate segments.

Flexible/Strict sport policies default to Flexible. Strict reminders use the earliest applicable deadline at seven minutes, with locked/idempotent generation and a database unique index. Team-wide acknowledgement records actor/time, survives refresh/relogin, cannot be reopened by unread and is independent of the card countdown. Changed deadlines supersede old reminders; closure resolves them. No new automatic stop or financial permission is introduced.

Frozen stop quotes retain captured values, show expiry and require explicit refresh after expiry. Expected settlement status is distinct from completed backend settlement. Cancellation is separate from Stop/Close. Full, partial, deferred and Quick Stop rules remain in the existing checkout engine. Transfer preserves session identity, elapsed usage, historical rates and payments; its preview explicitly describes rate changes and remaining planned-play estimates.

## Automated verification

- UI: `npm test`: **306 passed**, no failures; form-standard checks passed.
- Angular production build passed; 18 public routes prerendered, indexing disabled.
- `npm run e2e:typecheck` passed.
- Core focused regression: **118 passed** across website/catalogue, checkout, shared facility operations, pricing, deadlines, shared acknowledgement, billing and training/attendance rules. A subsequent **38-test** focused run passed including the newly added nonmutating usage-preview/settlement equivalence case. These runs overlap; counts are not additive.
- BFF proxy regressions: **23 passed** across website, public check-in and facility proxy tests.
- Real PostgreSQL: **2 passed**, with actual Liquibase migration and Hibernate validation in a newly created disposable rehearsal copy. Covers public/admin/quote/enquiry contracts and strict reminder deduplication, shared acknowledgement, changed deadlines and early closure. The operational tenant and identity services were not mutated.
- API export tests and schema/reference/source coverage validation passed: **349 Core / 25 BFF operations**. The test export context now includes already-existing finance, training-intelligence and presence controllers; Spring regex variables normalize to OpenAPI path templates. Existing nonfatal Springdoc map-schema warning remains.
- Final post-adjustment Live Floor browser run: **36 passed** across light and dark projects, covering six desktop/tablet/mobile viewports. The preceding combined website/Live Floor run had **23 passed** (overlapping cases). Covers 6/15/30/50-facility layouts, All/filter/Grid/List, planned/open mode, full/partial/deferred settlement, frozen quote/close, pause/resume, QR/staff start, website routes/contact/tour isolation and dark mobile pricing.

Browser tests use explicitly fictional API fixtures against the production Angular build. They verify rendered behavior and contracts, not a real authenticated academy session. PostgreSQL service/MVC verification is separate. No full repository Maven `clean verify`, real payment gateway, physical QR/NFC scanner or native build was claimed.

## Comparable layout measurements

The baseline is the saved original Live Floor template compiled in an isolated temporary build with current shared business code. Both presentations use identical all-running facility fixtures, clock, role and viewports. This is a reconstructed presentation baseline, not a historical production binary. Fully visible means the entire card fits above the bottom navigation allowance.

| Viewport; running facilities | Header before → after | Card before → after | Fully visible before → after | Page height before → after |
|---|---:|---:|---:|---:|
| 1920×1080; 6 | 261 → 94 px | 505 → 268 px | 0 → 4 | 1221 → 1113 px |
| 1440×900; 15 | 258 → 94 px | 493 → 268 px | 0 → 3 | 2720 → 1952 px |
| 1366×768; 30 | 257 → 94 px | 493 → 268 px | 0 → 0 | 4738 → 3350 px |
| 820×1180; 50 | 342 → 162 px | 505 → 268 px | 0 → 2 | 9648 → 7683 px |
| 390×844; 6 | 300 → 133 px | 563 → 284 px | 0 → 0 | 2620 → 2515 px |
| 375×812; 50 | 300 → 133 px | 563 → 284 px | 0 → 0 | 15216 → 15344 px |

All measured layouts avoid document horizontal overflow. Mobile running cards use one readable column with 44 px controls; available facilities can use two columns. This improves action readability but does not reduce total page height for 50 running facilities on the narrowest phone. Short phones still require scrolling before a complete running card fits. Mobile shortcuts scroll horizontally rather than clipping labels. Personal List mode is available.

Common action paths retain direct buttons: Pause/Resume one click; Start and Stop each open the existing editor/quote then confirm; Transfer opens the existing destination selection and confirmation; Check-in Start opens the shared prefilled editor then confirms. These are interaction-path counts, not measured task-time claims.

## Screenshots

Actual production-build Chromium captures are in `arena-ui/artifacts/live-floor/`: matched `before-*` / `after-*`, mixed available/running `floor-*`, `stop-session-quote.png` and `qr-awaiting-mobile.png`. Measurement JSON sits beside each matched capture. Light desktop/mobile and dark captures are separate. Do not interpret fictional venue/customer data as live academy evidence.

## APIs, migrations and changed files

Additive fields on existing operations context/details and public QR inspect responses; shared acknowledgement uses the existing notification-read command. Original raw `usage` is preserved; `usageSummary`, `summary` and actual `activity` are additive. Existing session, reservation, transfer, payment/refund and checkout endpoints remain authoritative.

- UI: `src/app/sessions/running-dashboard.component.{ts,html}`, `dashboard-structure.scss`, `src/_arena-workspaces.scss`, shared `ui/facility-card.component.ts`, `presence/team-presence.component.ts`, `play/facility-operations.service.ts`, `play/session-operations.component.ts`, `play/play-management.component.html`, `checkin/public-checkin.component.ts`.
- Core: `play/SessionDeadline.java`, `OperationalSettings`, `OperationalNotice`, `FacilityOperations`, `PlayEngine`, `sessions/RunningSessionService`, `dashboard/DashboardNotifications`, existing audit repository/service, `PermanentCheckinService`, `FacilityCheckinContracts`.
- Liquibase: additive `R1_34_live_floor/01-timing.xml` and master include. Every schema reference uses `${ARENA_DB_SCHEMA}`.
- Verification: focused play/session/website PostgreSQL tests; `e2e/specs/live-floor-{compact,measurements,workflows}.spec.ts`; existing checkout/source-contract fixtures adjusted to frozen time and current labels.

## Remaining gaps and boundaries

- Live authenticated browser verification awaits the approved session previously deferred by the user. Running local services were not restarted or silently migrated; deployment was not performed.
- Known-customer search filters already loaded records; it is not a new server-wide customer search.
- Public QR displays honest awaiting-confirmation/expiry. Live public confirmation/rejection polling remains unsupported because the existing contract has no safe public polling credential. No false confirmation is shown.
- Reservation start/end, conflict checks and calendar remain functional. Additional custom-duration shortcut/calculator work beyond the existing controls is not complete. Existing discount permissions/approval engines are preserved rather than replaced with a new editor.
- No APK/native synchronization, production data migration or infrastructure change was performed. Android/browser responsiveness is checked through Chromium viewports, not hardware.
