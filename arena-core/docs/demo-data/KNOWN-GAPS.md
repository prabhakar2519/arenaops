# Demonstration coverage and observed limitation

## Observed PostgreSQL payment defect

A real paid recreational playing-membership purchase was attempted through `FinanceCollections.collect` → `PlayOperations.pay` in a restored local rehearsal. PostgreSQL rejected the payment with `violates check constraint "payment_subject"`; the whole import rolled back. Evidence is retained privately in `artifacts/demo-academy1/arena_demo_rehearsal_20261214c-apply-20261215T000835.log`.

`PlayOperations.pay` saves and flushes the payment before assigning a student, session or customer subject. The existing Liquibase `R1_16_session_checkout/01-checkout.xml` check permits a student or session subject, and does not permit a customer-only payment. Merely assigning `customerId` would therefore be insufficient. The current customer-only prepaid funding path has the same schema incompatibility (confirmed from its implementation and the constraint, not a second executed purchase).

The generator does not attach a recreational purchase to an unrelated student, disable constraints, invent a successful receipt, or mark an unpaid package as paid. Paid recreational memberships and their playing-credit consumption are omitted until the payment flow/schema are corrected and tested together. Training session-credit plans and student prepaid funding/application/refunds use the supported student-subject paths.

No production code, API contract, migration or business rule was changed to conceal this defect. H2-generated schemas do not reproduce this Liquibase check; the PostgreSQL rehearsal was necessary to expose it.

## Configuration and contract limits

- Academy1 has four configured synthetic badminton courts at the existing ₹500/hour rate. Other enabled training sports have no configured facilities; they use the existing facility-optional training path. No sports, courts, operating hours or rates are changed.
- The existing legacy `Monthly` plan remains a fixed **30-day** plan. New plans explicitly identify calendar/month/day/session validity.
- QR, NFC and RFID methods are disabled in the academy configuration. No simulated hardware arrivals or check-ins were fabricated and the methods were not silently enabled.
- Programme and multi-sport pricing, membership freeze/resume and approved student-leave write operations are unavailable in the inspected contracts. Multi-sport registrations, sibling/family links and consolidated payments are included without inventing those membership products or leave states.
- Three training enrollments are ended through the supported operation. Membership cancellation is independent: no membership-discontinue write operation is available, so the Renewals Discontinued category remains genuinely empty.
- Per-student personalized prices and sibling-package discount terms cannot be supplied through the current training `Assignment` contract. Authorized invoice waivers/credits/debits and owner-approved financial adjustments are demonstrated through existing controls.
- Domain coaches/staff are created without unnecessary Keycloak accounts. Owner credentials and existing authorization mappings are unchanged. Staff login and real hardware verification need separately approved sessions/devices.
- Current live recreational sessions are only appropriate when the actual time and availability permit them. This overnight run completes historical sessions and leaves future activity scheduled; it does not fabricate daytime live activity.
- Alerts are detected when the existing engine actually observes the imported conditions. Historical detection dates are not invented to make a three-month alert chart. A register confirmation exercises genuine source-driven resolution and refresh deduplication.

## Verification boundary

The user requested API validation first and an authenticated session later. Service/API projections use real persisted PostgreSQL data and actual business services; getter side effects are rolled back independently. This does not claim HTTP/BFF/OIDC, browser rendering, mobile screenshots or hardware verification. These remain pending the approved session. Existing QA fixture screenshots are not reused as evidence of the populated academy.

All snapshots and API exports are private local artifacts. No SIT restore, deployment, native synchronization or APK build is performed.
