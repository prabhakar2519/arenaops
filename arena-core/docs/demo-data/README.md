# Local Academy1 demonstration data

This is a developer-only command, outside the production application artifact. It is never invoked by application startup or a Liquibase migration. There is no HTTP seed endpoint. The existing `academy1` owner maps to tenant **4**, **V Sports Academy**, in local `arena_dev`, schema `arena_dev`, PostgreSQL **16.13**, timezone **Asia/Kolkata**. Display name, owner username and tenant ID are deliberately distinct.

## Commands

From `arena-core`, with local Docker PostgreSQL running and Java 17/Maven installed:

```sh
python3 scripts/demo-data.py --academy-id 4 --owner academy1 --database arena_dev --mode dry-run
python3 scripts/demo-data.py --academy-id 4 --owner academy1 --database arena_dev --mode apply
python3 scripts/demo-data.py --academy-id 4 --owner academy1 --database arena_dev --mode verify
```

Optional scenario parameters: `--seed 20261214 --run-id fusion-demo-v1 --students 72 --history-days 90 --future-days 30`. Volumes are bounded; the six new batches are planned around the six existing batches and five enabled training sports. The generator refuses a materially different batch/sport configuration instead of silently changing it. Defaults use the execution business date, retain the academy timezone, and do not change the operational cutoff. Credentials are read locally into process environment variables and are not printed or stored in manifests. Backups and summaries live under `artifacts/demo-academy1`, a private local directory.

A rehearsal uses a restored **database copy**, not a newly created academy:

```sh
python3 scripts/demo-data.py --academy-id 4 --owner academy1 --database arena_demo_rehearsal_20261214 --mode apply
```

`dry-run` reads configuration/counts without calling creation services. `verify` runs integrity checks and real service/API projections in independently rolled-back transactions; it does not obtain an OIDC session or bypass the BFF login. A failed projection is recorded and fails verification after all checks are attempted. `apply` requires a fresh local custom-format backup before execution. All domain writes occur in one transaction under the existing academy row lock and a dedicated advisory lock. Failure rolls back inserted records and financial allocations; PostgreSQL sequence gaps can remain after rollback. A committed `DEMO_POPULATION_COMMITTED` audit marker identifies the run. Repeating that run returns the existing manifest/counts rather than creating records again. A run ID is not an instruction to reset an existing dataset.

## Domain and integration boundaries

The developer harness starts an isolated Spring test context with real repositories and domain services against the explicitly selected local database. Application schedulers, identity provisioning, SMTP delivery and setup-metadata recomputation are disabled only inside this command. The real authorization service verifies the existing active owner, OIDC subject mapping, tenant and current entitlement; its already-authorized actor is retained under the academy write lock during historical replay. No owner credentials, app user roles or Keycloak identities are created or modified.

The existing Mockito inline adapter replays the clock only in this single-threaded developer process; no production clock or business rule is changed. Historical creation, membership assignment/payment, recorded execution, attendance confirmation and settlement run through the same domain services as supported operations. This allows real historical lifecycle events while preserving restrictions on dates, capacity, pricing, allocation and future records. The generator does not mark an occurrence complete merely because time passed. Financial amounts originate in existing plan snapshots, invoice lines, facility rates, collections, allocations and authorized adjustments.

The transaction uses repeatable-read isolation to compare its own writes consistently. Original application rows are snapshotted in memory and verified unchanged before commit. Tenant 4's derived intelligence actions and operational notices may be refreshed by the existing intelligence service; records in other tenants remain protected. No protected row contents or credentials are written into the report. New records have fictional `Demo` identities, deterministic scenario/request identifiers, `.invalid` email addresses, and where a telephone is mandatory, reserved NANP **+1 202-555-0100–0199** numbers. No random routable mobiles are used.

No invitation, external messaging job, payment-provider request or webhook is created. Financial methods/references are offline synthetic bookkeeping only. Schedulers are disabled so the command cannot process unrelated tenant lifecycle/notification jobs. In-app notices are allowed. Restoring a database does not enable a demo delivery queue: no external delivery jobs were inserted.

## Supported and unavailable scenarios

Duration/month/calendar and session plans, historical renewals, activation debt, partial/split collections, finalized and unconfirmed attendance, manual corrections, current/future schedules, genuine session-derived customer visits, unpaid sessions, reservations, invoice adjustments, receipts, cash counts and manual reconciliation use existing contracts.

The existing `Monthly` plan is a **fixed 30-day** legacy plan; it is reused without converting it to a calendar month. New month-based plans explicitly declare their billing basis. QR/NFC/RFID are disabled in the academy configuration and are not silently enabled. Programme/multi-sport pricing, freeze/resume and approved student-leave write operations are not available in the current contracts; the command does not invent those states. Registered multi-sport students and family links are distinct from unsupported family packages or multi-sport membership pricing. Non-badminton training sports have no configured facilities and use the existing facility-optional training path. Recreational activity uses the existing configured badminton courts; unsupported recreational sports/facilities are not invented.

## Backup and SIT restoration procedure

A custom-format **pre-population archive** is required before each apply. Keep it private: it contains existing local identities and financial records. The archive checksum, exact database version, local application commit/source state and Liquibase tip must accompany a post-population snapshot. Validate custom archives with PostgreSQL 16 `pg_restore --list`, then rehearse restoration into a separate local database. Verify row counts, financial allocations, memberships, attendance and application schema compatibility after restore. Successful applies automatically create a verified post-population archive, checksum and JSON metadata with PostgreSQL version, Liquibase tip, source commit and dirty-worktree indication. Timestamped summaries/logs preserve the first import evidence when an idempotent replay is run later.

Example local backup commands (read-only against the source):

```sh
umask 077
docker exec dev-postgres pg_dump -U arena -d arena_dev --format=custom --no-owner --no-acl > arena-demo-after.dump
sha256sum arena-demo-after.dump
docker exec -i dev-postgres pg_restore --list < arena-demo-after.dump
```

**Do not run the following against an existing SIT database.** After explicit operator approval and verification of the SIT target, prefer a fresh dedicated demonstration database. Provision the database/owner through the infrastructure repository's approved process, copy the archive securely, verify its checksum and restore into that empty target:

```sh
pg_restore --dbname="$SIT_DEMO_DATABASE_URL" --no-owner --no-acl --exit-on-error arena-demo-after.dump
```

Do not use `--clean` or overwrite an existing SIT database automatically. PostgreSQL 16 compatibility and the application's matching Liquibase history/schema must be checked. Never reset Liquibase checksums. Retain the current SIT backup and a documented connection-switch rollback plan before changing any application target. Rollback preferably switches the demo application to its previous verified database; it is not an automatic destructive restore.

PostgreSQL alone does **not** recreate Keycloak realms/users/client settings, uploaded documents, external object storage, application secrets, host keys, domain routing, payment configuration or environment settings. The copied `keycloak_subject` mappings must match separately prepared local/SIT test identities through the supported Keycloak workflow. Do not change real owner credentials or use production integrations. Before a future SIT application is started, independently verify mail/SMS/WhatsApp/push/webhooks/payment adapters and delivery queues are disabled or safely redirected. No SIT restoration or deployment is part of this command.

## Verification evidence

Execution summaries, generated entity deltas, protected-row checks, financial reconciliation and actual API projection checks are recorded with the private local run artifacts. Live authenticated browser verification and screenshots are pending an approved Academy1 session; the user requested API validation first. Service projections are not presented as HTTP/BFF/OIDC or visual verification. Any unsupported scenario or actual application defect remains visible in the execution report; charts are not populated with frontend constants.

The source tree contains prior uncommitted feature work. The snapshot metadata records this explicitly; reproduce SIT using the matching reviewed application source/artifact rather than treating the recorded Git commit alone as the full application version. This task adds only the developer harness, CLI, local artifact exclusion and documentation.

See [known gaps and the observed PostgreSQL payment defect](KNOWN-GAPS.md) for precise coverage limits.
