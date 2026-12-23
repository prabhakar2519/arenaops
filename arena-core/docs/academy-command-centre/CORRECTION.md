# Training Dashboard correction — operational workspace

This correction retains the existing `/academy/training` route, backend intelligence services, action lifecycle, permissions, Arena Fusion theme and canonical source workflows. It changes information architecture and adds missing read-only projections. No new schema migration, dependencies, deployment or native packaging.

## Why the previous dashboard was insufficient

The primary header sliced the first six entries of a long KPI array, so attendance, capacity and financial obligations were secondary tiles. Overview showed alert/opportunity counts without underlying entities. Occurrence queries omitted recurring schedules until materialized. Definitions and scope explanations occupied the primary workspace, while all reporting filters competed for the same narrow grid.

## Correction by section

| Section | Functional presentation and source actions |
| --- | --- |
| Overview | Six authorized primary metrics; prioritized actual alert previews with evidence/recommendation/source links; selected-day schedule; attendance distribution/trend; weighted capacity and batch progress; actual growth candidates; student, coach, renewal and current financial summaries |
| Training Execution | Selected-day planned schedule separately from historical execution; recorded start/end, duration, assignments, exceptions and confirmation; direct Training & Batches/coaching and Smart Attendance links |
| Students | Follow-up and insufficient-history counts; actual classification reasons, current/previous finalized rates, change, consecutive confirmed absences and all-recorded-history last participation; Student 360°/assigned-coach navigation and Action Centre |
| Coaches | Current responsibilities and historical recorded execution; unresolved confirmations and punctuality; assigned-training/source actions and retained coach-profile editor; no quality score |
| Capacity & Growth | Configured/effective enrollment and available seats, labeled utilization progress, finalized participation, waiting lists and theoretical estimates with batch/waiting-list links |
| Attendance Intelligence | Finalized Present/Late/Absent distribution, day-level trend from eligible finalized records, incomplete/leave/correction counts, actual integrity evidence and Smart Attendance investigation links |
| Membership Retention | Business-readable Renewal rate with formula tooltip/help; active/upcoming/expired counts, original-cycle evidence, validity/reminder limitations and canonical Renewals links |
| Action Centre | Existing prioritized/deduplicated queue, source evidence/recommendations, responsible staff, status, snooze/follow-up/outcome, audited versioned editor and actual source navigation |

Source drill-downs are connected to the existing destination workspaces: exact student and renewal-category filtering in Memberships, coach/sport/facility filters in Training & Batches, selected day/batch in the coaching workspace, and actual historical occurrence IDs/dates for execution and integrity alerts. The membership directory's optional student filter is tenant-scoped and does not change renewal/payment calculations. Action rows retain the original lifecycle/version fields while adding bulk-resolved source context; no per-action source lookup loop.

The Overview respects optional widget preferences and backend section capabilities. Coach scope has no finance/capacity/retention access unless existing permissions allow it. Finance is fetched independently; failed or missing balances show unavailable. Currency groups remain separate and currency-aware formatting never invents an unverified currency.

## Schedule correctness

The new selected-day preview reads active recurring `BatchSchedule` records through their tenant-owned batch, using the same weekday, effective dates, active batch dates, assignment fallback and holiday conditions used by `AttendanceService.materialize`. It preserves persisted cancellations/reschedules. The batch/date/start identity prevents a preview from duplicating an existing occurrence. Schedule-specific coach/facility assignments override batch defaults and applicable filters remain authoritative.

Unmaterialized rows explicitly say that execution has not been recorded, have a schedule ID and no fabricated occurrence ID, and link to the batch/date workflow. Preview reads create no execution, attendance, allocation or financial records. They are not silently inserted into historical attendance/performance denominators. Existing source materialization remains authoritative.

## Calculations and counts

- Daily schedule counts derive from the combined stored-occurrence/recurring-preview list. Completion requires actual recorded end; planned time passing never produces completion.
- Finalized attendance trend groups the same confirmed eligible Present/Late/Absent source records as the existing weighted attendance calculation. No missing day is filled with invented zero attendance.
- Enrollment utilization is total occupied seats / total applicable configured seats, rather than an average of batch percentages. A real PostgreSQL acceptance dataset verifies 5 / 31 = **16.13%**, **26 available seats** and **three distinct underutilized batch opportunities**. This verifies the calculation, not the user's current tenant values.
- Growth previews expose distinct underutilized batches or batches with a real waiting list. Growth candidates remain separate from operational failures; estimates retain the existing unambiguous-calendar-month-price restriction and financial permission checks.
- Renewal rate remains the existing activation-evidence/eligible-origin-cycle calculation. The label and tooltip are simplified; existing prices, financial snapshots, attendance, scheduling and membership decisions are unchanged.

## Filters and interpretation

The default toolbar contains operational date, sport, historical-period presets, More filters and Apply. Advanced filters retain batch, coach, facility, training level and local custom date range. The result scope uses the returned applied period, so changing an unapplied draft does not relabel old results. Each section retains error/retry, source freshness, paging and meaningful empty states. Definitions/interpretation live in collapsed help and local information tooltips; daily-brief availability is a small contextual indicator.

## Rendered acceptance and limits

[Desktop/mobile screenshot gallery](../../../arena-ui/artifacts/academy-command-centre/correction/screenshots.html). All eight sections are captured at desktop/tablet and phone widths, in light and dark themes. Rendered review caught and corrected KPI button layout inheritance and oversized analytical captions; browser assertions now cover them.

Browser fixtures are explicitly isolated QA API contracts. They are actual Angular-rendered screenshots, **not authenticated tenant data or a claim of live tenant acceptance**. Actual source calculations, read-only behavior, tenant isolation and coach permissions are tested with real disposable PostgreSQL records. User-owned application services/database were not restarted or migrated; locally running Core must load the revised implementation before live acceptance.

Remaining missing functionality from the original MVP is still listed in [ASSESSMENT.md](ASSESSMENT.md): facility usable-hour/resource-availability analytics; complete daily brief enrollment/collections/follow-up content; reminder delivery tracking; source-dependent freeze/leave and historical snapshot gaps; production-scale query benchmarks and database-side historical action pagination. None is replaced by mock operational data. The locked Pro backlog remains untouched.

## Test and build results

| Check | Result | Evidence |
| --- | --- | --- |
| Focused Java 17 PostgreSQL behavior suite | **35 passed** | [Log](../../../arena-ui/artifacts/academy-command-centre/correction/verification/postgres.log) |
| UI regression checks | **284 passed** | [Log](../../../arena-ui/artifacts/academy-command-centre/correction/verification/ui-checks.log) |
| Browser TypeScript check | Passed | [Log](../../../arena-ui/artifacts/academy-command-centre/correction/verification/ui-typecheck.log) |
| Angular production build | Passed, 153.617 seconds | [Log](../../../arena-ui/artifacts/academy-command-centre/correction/verification/angular-build.log) |
| Rendered browser regression | **42 passed**, no skips or flaky cases | [Log](../../../arena-ui/artifacts/academy-command-centre/correction/verification/browser.log), [JSON](../../../arena-ui/artifacts/academy-command-centre/correction/verification/browser.json) |
| Complete Java 17 `mvn --batch-mode clean verify` | 667 run; 610 passed, 3 failed, 54 skipped; 0 errors | [Log](../../../arena-ui/artifacts/academy-command-centre/correction/verification/core-verify.log) |

The three complete-suite failures remain `RunningSessionServiceTest.partialCollectionRemainsUnsettledUntilFullyPaid` (expected 40, actual 80), `RunningSessionServiceTest.stoppingWhilePausedPersistsCompletedAndOpenPauseTime` (expected 23, actual 0), and `OpenApiContractTest.exportAndVerifyEveryMappedOperation` (reviewed-source manifest drift). The session implementation was not modified by this correction. Existing broad source-review drift and intentional new source changes were not silently approved by rewriting manifest hashes. A fresh generated [API export](../../../arena-ui/artifacts/academy-command-centre/correction/verification/generated-core-openapi.yaml) is retained separately. Full backend verification is **not green**.

Browser cases cover all eight sections and responsive layouts, unavailable financial/attendance/schedule states, scoped filters, actual source hrefs, exact-student/category navigation into the existing Memberships workspace, coach/sport/facility/date parameters in the existing training workspace, coach/date/batch navigation, existing plan/payment/renewal behavior, shared modal/drawer/date controls, versioned actions, hidden mandatory widgets and capability/role restrictions. PostgreSQL tests additionally verify read-only recurring previews, holiday/deduplication behavior, schedule-only coach responsibility, weighted 16.13% capacity, tenant-bound membership filters and source context for historical integrity actions.

There are **36 rendered PNGs**: all eight sections at desktop/tablet and phone widths in both themes, plus Overview viewport images. Screenshot fixtures are QA-only. Current application-database migration/restart, authenticated live tenant data and real Android hardware were not verified. No application data was reset, no native sync/APK build was run, and nothing was deployed.

No schema migration was added or changed for this correction, so the unchanged schema validation was not repeated. Login/BFF source was unchanged; its suite was not rerun. Existing dependencies were reused.

## Modified files for this correction

- `arena-core/src/main/java/com/arena/core/intelligence/TrainingIntelligenceQueries.java`
- `arena-core/src/main/java/com/arena/core/intelligence/TrainingIntelligenceAnalytics.java`
- `arena-core/src/main/java/com/arena/core/intelligence/TrainingCommandService.java`
- `arena-core/src/test/java/com/arena/core/play/SmartAttendanceIntegrationTest.java`
- `arena-ui/src/app/training/academy-management.component.ts`
- `arena-ui/src/app/training/academy-management.component.html`
- `arena-ui/src/app/training/academy-management.component.scss`
- `arena-ui/src/app/training/training-command.service.ts`
- `arena-ui/e2e/specs/training-command-centre.spec.ts`
- `arena-core/src/main/java/com/arena/core/training/TrainingMembershipDirectory.java`
- `arena-ui/src/app/training/training-workspace.component.ts`
- `arena-ui/src/app/training/coaching-schedule.component.ts`
- `arena-ui/src/app/training/memberships/training-memberships.component.ts`
- `arena-ui/src/app/training/memberships/training-memberships.component.html`
- `arena-ui/src/app/training/memberships/training-memberships.service.ts`
- `arena-ui/src/app/training/memberships/student-membership-directory.component.ts`
- `arena-ui/e2e/specs/training-memberships.spec.ts`
- `arena-ui/e2e/specs/training-workspace.spec.ts`
- This report, metric documentation and correction verification artifacts.
