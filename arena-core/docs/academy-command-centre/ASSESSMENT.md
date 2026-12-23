# Intelligent Academy Command Centre — capability assessment

Status: functional MVP implemented. This is not complete fulfillment of every requested capability; remaining functional and live-acceptance gaps are listed below.

The route remains `/academy/training`, and the sidebar label remains Training Dashboard. The approved Arena Fusion presentation is reused. Existing source workflows remain authoritative.

| Decision | Existing source | Implementation |
| --- | --- | --- |
| Execution intelligence | TrainingSession, TrainingOperationsService, AttendanceService, recorded start/end and assignment snapshots | Read-only occurrence monitor, recorded durations, exceptions and historical denominators; no automatic completion |
| Student engagement | AcademyEnrollment, replacement assignments, AcademyAttendance, finalized registers | Current/preceding equal periods, eligibility filtering, rule precedence, reasons, incomplete-data exclusion |
| Coach accountability | Occurrence coach snapshots and current batch assignments | Scoped workload, recorded hours, punctuality, completion, current primary/supporting assignments and pending confirmations; no quality score |
| Capacity and growth | TrainingBatch, effective AcademyEnrollment, waitlist, TrainingPlan | Separate enrollment/participation denominators; nullable capacity, opportunity classification and unambiguous calendar-month pricing |
| Attendance integrity | Smart Attendance, AttendanceArrival, AttendanceChange | Check-in/absence, duplicate, unexpected/cancelled occurrence evidence and correction totals; no factual attendance mutation |
| Membership retention | PlayMembership, renewalOf links, TrainingMembershipDirectory conventions | Activation vs renewal, originating cycle denominators, observation window, session-pack labels and lifecycle follow-ups |
| Action Centre | Existing academy locking, AuditService and notification scheduler | Reusable OperationalIntelligence service with stable tenant keys, acknowledgement, assignment, investigation, resolution, closure, snooze, escalation and history |
| Daily brief | Existing occurrences and finalized attendance | Deterministic in-application observations and recommended reviews; configurable availability time and academy enablement |
| Adaptive dashboard | AcademyAuthorization, training capability, DashboardPreference | Eight internal sections, independent requests/errors, assignment scope, financial isolation, versioned tenant/user widget preferences |

## Source architecture

- Student registration and identities: `AcademyStudent`, `AcademyStudentSport`, admission/directory services. No duplicate identities or artificial jersey numbers.
- Enrollment, transfer, replacement and effective dates: `AcademyEnrollment`, `EnrollmentRules`, `TrainingOperationsService`.
- Recurring schedules, occurrence execution, coach and facility assignments: `TrainingBatch`, `BatchSchedule`, `TrainingSession`, `TrainingAllocations`, `AttendanceService`.
- Attendance is factual source data, not inferred from elapsed scheduled time. No change to QR, NFC/RFID simulation, verification, confirmation or membership-credit workflows.
- Membership pricing and renewal source snapshots remain in existing training membership services. No invoices, financial charges, transfers or renewals are created by intelligence.
- Current financial obligations reuse `FinanceQueries` and its allocation/refund source projection. No duplicate financial ledger and no combined currency totals.
- The login BFF's existing `/api/**` proxy covers the additional endpoints. No BFF or Keycloak integration changes are necessary.

## Persistence

Additive changelog: `R1_32_command_centre/01-intelligence.xml`. All explicit schema references use `${ARENA_DB_SCHEMA}`.

- `training_intelligence_settings`: new monitoring/engagement/capacity policies only. Existing AttendanceSettings late-start/overrun and DashboardSettings confirmation/reminder policies remain authoritative; the upcoming renewal observation window is a separate policy.
- `intelligence_action`: tenant-keyed evidence and lifecycle only; no duplicate student, occurrence, attendance, membership or financial records.
- `dashboard_preference.training_hidden`: extends the existing user/tenant preference row without resetting Business Overview preferences.
- `play_membership.training_activated_at`: captures future qualifying/free/authorized-exception activation evidence. Legacy term dates are not fabricated activation timestamps; an unverified renewal cycle makes the time-window rate unavailable.
- `training_session.capacity_snapshot`: recorded when a new occurrence is created. Legacy history is not backfilled using today's capacity.
- Tenant/date/batch occurrence index and tenant/status/detection action index.

Migrations have not been applied to the user's running database by this task. Disposable database validation is separate from operator restart/migration acceptance.

## HTTP contracts

Base: `/api/academy/training/intelligence`.

- GET `/context`: authorized sections, scoped selectors, policy definitions, tenant-local dates and current-user preferences.
- GET `/overview`, `/execution`, `/students`, `/coaches`, `/capacity`, `/attendance`, `/retention`, `/actions`: independent authorized requests. Details are paginated; metadata includes freshness, timezone and definitions.
- GET `/financial`: independent, operations-authorized, current currency-separated training obligations.
- POST `/actions/{id}`: versioned lifecycle, responsibility, outcome, follow-up date and local snooze time. Source changes stay in existing workspaces.
- PUT `/preferences`: current user/tenant only; mandatory overview and actions cannot be hidden.
- PUT `/settings`: existing operations authorization and audit, current version and validated policy ranges.

Filters: authorized sport, batch, coach, facility, training level, operational date and inclusive historical range. Default operational date is academy-local today. Default historical range is 30 days with an equal preceding comparison. Historical range is bounded to 93 inclusive days; source projection safety limit is 20,000 rows, beyond which a section reports unavailable and requires narrower filters. No partial truncated aggregate is displayed as a complete metric.

## Security and reliability

Authentication and tenant identity remain supplied by AcademyAuthorization. Business capabilities are checked on the backend. Coaches receive assignment-scoped sessions and students; financial queries are independently restricted. UI preferences cannot grant permissions. Foreign batch and action identifiers are rejected. Source records never change during analytical reads.

The detector uses a canonical academy window rather than interactive dashboard filters. Scheduled scans use the existing notification scheduler and academy write lock; repeated detection updates a stable tenant key. Acknowledgement, snoozing and dismissal do not imply source correction. Integrity investigation needs an explicit outcome; objective execution conditions resolve when their source is corrected. AuditService is mandatory.

## Limits requiring further work / operator acceptance

- No authenticated local owner session was supplied. Rendered browser tests use explicitly isolated QA API contracts; their screenshots are not actual tenant financial acceptance. Database tests use real isolated H2/PostgreSQL records.
- Live Keycloak, hardware, external notification delivery and application-database migration/restart remain operator acceptance steps. No deployment, Capacitor sync or APK build.
- Existing source models do not implement membership freeze/seat-retention or approved-leave management end to end. Analytics excludes approved-leave values when present; it does not invent a leave/freeze workflow.
- Existing renewal reminder delivery is NOT_TRACKED. The UI reports that honestly. Session-credit balances and current exhaustion are read from the existing append-only credit ledger. Policy-specific eligibility for future programme/non-renewable models still needs domain support.
- Historical capacity snapshots are unavailable for existing occurrences. Utilization remains unavailable for affected legacy denominators. Frozen-seat policies cannot be inferred from missing source fields.
- Facility usable-hour denominators and unavailable resource periods are not yet integrated. No facility utilization percentage is fabricated. Dedicated resource availability/conflict analytics and full notification follow-ups remain gaps.
- Daily brief currently covers recorded execution observations and recommendations. New-enrollment counts, previous-day training collections and delivered-notification tracking are not yet part of the brief. A daily brief is exposed only for the current operational date and after its configured local availability time.
- Last participation now uses authorized finalized attendance history through the operational date, independently of the comparison window. A missing record is labeled no confirmed participation in recorded history; it is not a claim about missing pre-migration records. Historical primary/supporting coach-role snapshots are not stored; current batch roles are labeled separately.
- No location selector is exposed because authorized locations are not modeled in the reviewed academy sources.
- Detail responses are paginated over bounded bulk projections. Initial context loads permissions and selector metadata separately, with a query-budget regression test. Database-side historical action pagination and production-scale query benchmarks still need further optimization. No caching was introduced; each request reads current data, avoiding stale cross-tenant cache results.
- Existing reviewed OpenAPI/source manifests have prior unrelated drift. Generated artifacts and validation results are retained separately; no unrelated manifest hashes are silently approved.

This is functional MVP work with explicit remaining gaps, not completion of every requested intelligence capability.

## Regression compatibility

Coach profile editing, including an owner coaching through the same account, remains available from Coaches → Coach profiles using the original APIs and shared drawer. The saved baseline is updated after the authoritative response. Plan enrollment and payment operations link to the canonical Memberships workspace instead of retaining a second dashboard enrollment form. The existing BFF proxy, price snapshots, invoice/credit records, QR/NFC/RFID workflows and batch management remain unchanged.

Snoozing keeps the source issue open, defers escalation and moves the item below active work; expiry restores its priority without creating another alert. Background observation refreshes update evidence and last-seen timestamps without invalidating an open action editor; workflow changes still use optimistic version checks. Closed history stays after current work. Duplicate renewal-payment signals for a parent and pending child share one originating-cycle follow-up key. Current financial balances include inactive and unenrolled debtors when no roster filter is selected.

[Operational correction](CORRECTION.md) documents the subsequent structured Overview, read-only recurring schedule preview and verified destination-workspace navigation.
