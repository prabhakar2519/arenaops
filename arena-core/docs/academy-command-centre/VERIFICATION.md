# Intelligent Academy Command Centre — delivery and verification

Status: functional MVP implemented at the existing `/academy/training` route. Full specification acceptance remains incomplete; see limits below. No deployment, native sync, APK build or application-database migration was performed.

## Delivered functionality

Eight internal sections reuse Arena Fusion and the existing Training Dashboard sidebar entry: Overview, Training Execution, Students, Coaches, Capacity & Growth, Attendance Intelligence, Membership Retention and Action Centre.

Implemented read-only source aggregation, independent section failure/retry/loading, scoped filters and drill-downs, deterministic classifications, configurable policies and user widget preferences. Durable tenant-keyed actions support assignment, acknowledgement, investigation, outcome, follow-up, snooze, escalation, resolution and retained history. Background evidence refreshes preserve editor versions; actual workflow updates still reject stale writes.

Existing Memberships, Smart Attendance, Student 360°, Training & Batches and Finance remain the authoritative management workflows. The existing owner/coach profile editor remains available from Coaches. No intelligence read invents completion, absence, payment, prices or participation.

## Deliverable index

- [Capability assessment and nine-decision implementation map](ASSESSMENT.md)
- [Metric definitions and calculation boundaries](METRICS.md)
- [Locked future Pro backlog](PRO_BACKLOG.md)
- [Modified runtime, migration, test and documentation files](../../../arena-ui/artifacts/academy-command-centre/modified-files.txt)
- [Rendered screenshot gallery](../../../arena-ui/artifacts/academy-command-centre/screenshots.html)
- [Verification logs and generated API export](../../../arena-ui/artifacts/academy-command-centre/verification/)

## Architecture and schema

The existing BFF `/api/**` proxy serves `/api/academy/training/intelligence`. Context, eight section queries and financial summaries are independently authorized. Action updates, settings and preferences reuse existing lock/audit/version conventions. See the assessment for the endpoint list.

Additive Liquibase changeSet: `src/main/resources/db/changelog/features/R1_32_command_centre/01-intelligence.xml`. It adds policy/action persistence, user training-widget preferences and nullable future occurrence-capacity/membership-activation evidence. Existing histories are not backfilled with invented evidence. All schema references use `${ARENA_DB_SCHEMA}`. The application database was not modified.

## Acceptance evidence

PostgreSQL tests exercise actual persisted source records across two tenants, owner/manager/assigned-coach permissions, financial isolation, metadata query budget, weighted attendance, execution exceptions, no fabricated absence/completion, renewal attribution, capacity denominators, replacement enrollment, all-history last participation, independent current debt, alert deduplication, source correction, snooze and optimistic concurrency.

Browser tests exercise actual Angular rendering against explicitly isolated QA API responses. They cover all sections, desktop light/tablet dark/coach mobile, independent endpoint failure, capability guard, mandatory widgets, saving while hiding the active section, stale filter-response cancellation, versioned action save and existing membership/form/training workflows. Screenshots are actual rendered output but do **not** constitute authenticated tenant acceptance or actual tenant financial data.

## Results

| Check | Result | Evidence |
| --- | --- | --- |
| Java 17 focused PostgreSQL behavior tests | 30 passed | [Log](../../../arena-ui/artifacts/academy-command-centre/verification/postgres-reviewed.log) |
| Disposable schema startup/repeated-startup validation | 2 passed | [Log](../../../arena-ui/artifacts/academy-command-centre/verification/schema-final.log) |
| UI regression checks | 284 passed | [Log](../../../arena-ui/artifacts/academy-command-centre/verification/ui-unit.log) |
| Playwright TypeScript | Passed | [Log](../../../arena-ui/artifacts/academy-command-centre/verification/ui-typecheck.log) |
| Angular production build | Passed, 138.243 seconds | [Log](../../../arena-ui/artifacts/academy-command-centre/verification/angular-build.log) |
| Java 17 complete Core verify | 662 run; 605 passed, 3 failed, 54 skipped | [Log](../../../arena-ui/artifacts/academy-command-centre/verification/core-verify.log) |

The complete Core run retains two session-domain failures (`partialCollectionRemainsUnsettledUntilFullyPaid`: expected 40, actual 80; `stoppingWhilePausedPersistsCompletedAndOpenPauseTime`: expected 23, actual 0) and the OpenAPI source-review manifest drift failure. No new intelligence-test failures remain. Reviewed source/OpenAPI manifests were not rewritten to hide unrelated prior changes. The current generated [API export](../../../arena-ui/artifacts/academy-command-centre/verification/generated-core-openapi.yaml) is retained separately.

The Login/BFF was unchanged and its suite was not rerun. Final rendered browser regression: **34 passed, 0 failed**, covering desktop light and tablet dark plus representative coach/mobile views. [Browser log](../../../arena-ui/artifacts/academy-command-centre/verification/browser-final.log), [machine-readable result](../../../arena-ui/artifacts/academy-command-centre/verification/browser-final.json). The final source cleanup removed only trailing whitespace; it does not change rendered behavior.

## Remaining functional and acceptance gaps

- Facility usable-hour/unavailable-period denominators and dedicated coach/facility availability-conflict analytics remain incomplete; no fabricated utilization is displayed.
- Daily brief covers execution observations/recommendations. New-enrollment counts, prior-day collections, complete follow-up/capacity content and delivery tracking remain incomplete.
- Renewal reminder delivery is explicitly `NOT_TRACKED`; external notification delivery was not implemented here.
- Freeze/seat-retention and approved-leave management depend on missing end-to-end source functionality. Historical capacity, activation and coach-role snapshots remain unavailable where source evidence is missing.
- No authorized location source exists. Database-side historical-action pagination and production-scale query benchmarks require further work; current bulk projections are bounded and fail visibly instead of silently truncating totals.
- No authenticated running tenant session was supplied. Live Keycloak, hardware and current application-database migration acceptance remain unverified. The running user-owned Core/BFF were not restarted; local Core restart is needed to load the new APIs and Liquibase migration before live acceptance.
- Existing OpenAPI/source-review manifest drift was not silently approved. Full backend verification is not green; documented failures are retained in the final logs.

This delivery must not be represented as full completion of all requested intelligence capabilities.

## Subsequent operational correction

See [the correction delivery report](CORRECTION.md) for the revised Overview, recurring-schedule preview, full eight-section screenshots and newer verification results. The original logs above describe the initial MVP.
