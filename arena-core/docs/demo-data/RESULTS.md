# Academy1 demonstration population — verified local result

Executed **15 December 2026**, timezone **Asia/Kolkata**, against existing local database **arena_dev**, schema **arena_dev**, tenant **4**, owner **academy1**, display name **V Sports Academy**. No academy or authentication account was created. Original configuration, identities, prices and historical records were retained.

The dataset spans **2026-09-16–2026-12-15**, with future training/reservations through **2027-01-14**. Current-day timestamps are capped at actual execution time; no future payment was recorded as received. The committed run is **fusion-demo-v1**, seed **20261214**.

## Execute and verify

From `arena-core`:

```sh
python3 scripts/demo-data.py --academy-id 4 --owner academy1 --database arena_dev --mode dry-run
python3 scripts/demo-data.py --academy-id 4 --owner academy1 --database arena_dev --mode apply
python3 scripts/demo-data.py --academy-id 4 --owner academy1 --database arena_dev --mode verify
```

The run has already been applied. Repeating the same apply validates its manifest and creates no duplicate records. Supported volume/date options and restoration precautions are in [README.md](README.md).

## Generated records

These are committed import deltas, not mock dashboard totals. `ClubCustomer` includes 72 student person records and **100** recreational customers. Running-session rows also include training facility holds; they are not all recreational visits. Payments can contain multiple tenders/allocations per receipt.

| Entity | Before | Added | After import |
|---|---:|---:|---:|
| AcademyStudent | 6 | 72 | 78 |
| ClubCustomer | 7 | 172 | 179 |
| AcademyStaff | 1 | 8 | 9 |
| TrainingBatch | 6 | 6 | 12 |
| TrainingPlan | 2 | 4 | 6 |
| AcademyEnrollment | 7 | 62 | 69 |
| TrainingSession | 44 | 347 | 391 |
| AcademyAttendance | 3 | 2285 | 2288 |
| PlayMembership | 2 | 139 | 141 |
| AcademyRunningSession | 19 | 675 | 694 |
| AcademyFeeCharge | 2 | 209 | 211 |
| AcademyPayment | 5 | 571 | 576 |
| AcademyPaymentAllocation | 1 | 217 | 218 |
| FinanceDocument | 0 | 529 | 529 |
| FinanceCashClosing | 0 | 3 | 3 |
| FinanceReconciliation | 0 | 12 | 12 |
| IntelligenceAction | 19 | 184 | 203 |
| TrainingSessionCredit | 0 | 168 | 168 |
| FinanceCreditEntry | 0 | 7 | 7 |
| PlayCreditEntry | 0 | 0 | 0 |
| TrainingWaitlist | 0 | 4 | 4 |
| ClubCustomerVisit | 1 | 449 | 450 |

Operational scenarios verified from the restored final snapshot:

- **12 total batches**, **6 total plans**, **5 additional coaches** and **3 additional operational staff**. Existing staff and plans remain intact.
- **260 historical training occurrences**: 236 recorded completed, 11 cancelled and 13 without completion. Another **87** occurrences remain scheduled, including a linked makeup occurrence.
- **2,285** new factual/draft attendance records, authorized corrections, late confirmations, varying engagement and **168** training session-credit ledger transactions. No future/cancelled/out-of-enrollment attendance.
- **62 enrollments**, including **3 ended** through the existing service; 10 new students without batches; 4 waiting-list records; multi-sport registrations and five linked sibling families.
- **139 training membership terms**, linked early/late renewals, expiry ranges, initial activation debt, partial/full payments, and one distinct renewal awaiting payment. Renewal directories return 43 upcoming, 6 expired, 1 awaiting payment and 66 renewed terms. Discontinued membership is genuinely empty; ending training enrollment does not silently cancel membership.
- **450 historical recreational session records**: 336 settled, 113 completed but unsettled, and 1 no-show. **449 actual visit records** support customer visit counts. Fixed/open-ended play, reservation advances and final settlements use existing operations.
- **125 future customer reservation records**: 121 reserved and 4 cancelled, including a recurring series and a rescheduled booking. No historical session is incorrectly left running; expired reservations are excluded from the current Live Floor queue.
- Additional invoices, consolidated family payment, split tenders, authorized waivers/credits/debits/refund/reversal, three prepaid student accounts, prepaid application/refund, 3 cash closings and 12 manual reconciliation observations. External references/evidence are explicitly synthetic; no provider or delivery request was made by the generator.
- Intelligence refresh deduplicated correctly, and confirming a genuinely pending register resolved its source-driven alert. Historical alert detection dates were not fabricated. The running application's own schedulers subsequently generated legitimate in-app notices; the final snapshot includes them.

## Verification

**29 focused regression tests passed** across membership rules, pricing, attendance, billing, intelligence rules and dashboard periods. Maven compiled the application/test sources and the real PostgreSQL import/verification runs completed successfully. No frontend/native code changed; authenticated rendering and screenshots remain pending the approved session, as requested by the user.

**39 real service/API projections passed** on the original populated database, including all eight Training Dashboard sections, financial data, Business Overview, Live Floor, history, renewal categories, students, membership history, batch roster/history/workspace and Smart Attendance. These are persisted-data service checks, not HTTP/BFF/OIDC/browser attestation. Each projection runs in an independently rolled-back outer transaction. The separately running application may refresh its own legitimate in-app notices.

There are **45 Training Dashboard chart datasets**; **44 contain observations**. The attendance-arrival evidence chart is empty because QR/NFC/RFID are disabled and no arrival evidence was fabricated. See the private `graph-data-coverage.json` and individual API JSON exports for exact observations.

All **17 integrity checks** returned zero:

| Check | Violations |
|---|---:|
| future attendance | 0 |
| cancelled attendance | 0 |
| attendance outside enrollment | 0 |
| future payment timestamps | 0 |
| future received payments | 0 |
| payment overallocated | 0 |
| invalid renewal links | 0 |
| negative session credit balance | 0 |
| duplicate credit revision | 0 |
| negative prepaid funds | 0 |
| duplicate invoice collection keys | 0 |
| seed historical sessions still running | 0 |
| seed future completed training | 0 |
| cross tenant allocations | 0 |
| overpaid charges | 0 |
| seed session payment mismatch | 0 |
| alert duplicate source keys | 0 |

The generator preserved protected original row multisets across **94 tables**, with other-tenant row counts unchanged by the import. Tenant 4’s derived intelligence actions and operational notices were explicitly allowed to refresh; existing identities, configuration, students, customers, memberships and financial history remained protected. Repeating the committed generator run produced **zero count changes in all 94 tables**. The final snapshot restored successfully into separate local database **arena_demo_rehearsal_verified_20261215**; all 94 table counts match, all database constraints are validated, and exactly one commit marker exists.

## Financial reconciliation

Actual INR amounts over the selected historical period/current balance:

| Measure | INR |
|---|---:|
| Effective charges | 675,900.63 |
| Applied funds | 539,093.56 |
| Outstanding | 136,807.07 |
| Net payment ledger / collections | 540,243.56 |
| Available prepaid credit | 1,150.00 |

Effective charges equal applied funds plus outstanding. Net collections reconcile to the actual dated payment ledger and all five report dimensions (day, method, source, sport, staff). Net receipts exceed applied funds by the **1,150.00** still held as prepaid credit; applying credit did not create another cash receipt. Projected renewal fees remain separate from invoices, receipts and outstanding balances. Refund/reversal allocations were validated using their signed amounts.

## Backups and version compatibility

Private archives are in `arena-core/artifacts/demo-academy1/`, excluded from Git. Keep access restricted; they include original local records.

**Pre-population rollback archive (before the first successful import):**

`arena_dev-before-20261215T002435.dump`

SHA-256: `6b7c1506b4c98ca0fa35fea1342261e33968fd1a1cfbdff2c8b6b2a2993eb89e`

**Final verified post-population archive:**

`arena_dev-after-20261215T003254.dump`

SHA-256: `b23b052bed2cb2c27858f67f2dbef2c8708f61cb85a3d929e4f111494f9ef7da`

Do not mistake the later idempotence run's `before` archive for the pre-population rollback archive: it already contains the demo data. The earlier post-import archive was superseded by the final snapshot after natural in-app notices were generated.

- PostgreSQL: **16.13**.
- Application Git commit: `760878d518011a0a6b4e28363c4fd038100df1a6`; existing working tree is dirty.
- Core application source SHA-256: `69a2e4dbe6543d445546be733275ce48eb352fb2defe9dfbd893bba358cd7f9c`.
- Generator SHA-256: `9caa0d54c36f14df6062204981c9c8c00d21b0340627b8b4f13e3255faa94be4`.
- Liquibase tip: `00-create-arena-schema|db/changelog/db.changelog-master.xml`.
- Archive listing and a full local restore were verified. Restored payment net: **540,243.56 INR**.

Use the matching reviewed application source/artifact and migration history, not the Git commit alone. [README.md](README.md) documents backup/restore, a fresh dedicated SIT demo database, rollback by connection switch, and external dependencies including Keycloak subjects, uploads, secrets and notification/payment adapters. **No SIT restore, deployment, native synchronization or APK build was performed.**

## Defects, gaps and pending evidence

The actual recreational-membership purchase failure and exact schema/service cause are documented in [KNOWN-GAPS.md](KNOWN-GAPS.md). This scenario was omitted without changing constraints or inventing paid entitlements. Other documented limits include disabled arrival methods, absent non-badminton facilities, unavailable programme/multi-sport/freeze/leave/personalized assignment contracts and separate staff login verification.

Live authenticated desktop/mobile review and screenshots remain pending the approved Academy1 session. Existing fixture screenshots are not evidence of this populated database.

## Files added for this task

- `scripts/demo-data.py` — guarded local CLI, backup/snapshot/checksum/version metadata.
- `src/test/java/com/arena/core/demo/AcademyDemoPopulationTest.java` — explicitly gated domain-service import, manifest, row protection, validation and API projection checks.
- `artifacts/demo-academy1/.gitignore` — keeps private dumps, logs and exports out of Git.
- `docs/demo-data/README.md`, `KNOWN-GAPS.md`, `RESULTS.md` — commands, evidence, limits and restoration procedure.

The task did not change production application code, API contracts, dependencies, schema or UI designs. Prior unrelated dirty work was retained.
