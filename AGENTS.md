# ArenaOps agent instructions

## Architecture
- Repository modules: `arena-ui/` Angular 20 UI + Capacitor Android, `arena-login/` Spring Boot authentication BFF, `arena-core/` Spring Boot business API and PostgreSQL/Liquibase persistence, plus `deploy/` and `docs/`.
- Normal backend flow: HTTP controller -> business service -> JPA repository -> PostgreSQL. Keep HTTP/auth concerns in controllers, rules in services, and persistence in repositories.
- UI calls the login BFF; public or UI API traffic must pass through `/api` and existing proxy rules. Core and BFF/Keycloak integration remains separate; no distributed database/Keycloak transaction is assumed.
- Keycloak supplies OIDC identity. PostgreSQL stores application users, tenant/customer state, academy operations and audit history. Liquibase owns schema evolution.
- Core/lifecycle boundaries: authentication, customer entitlement, and UI permissions are independent. Backend authorization and access checks are authoritative.
- Infrastructure remains in the separate `arenaops-infrastructure` repository. Never apply infrastructure, deploy, or build/deploy native packages unless explicitly requested.

## Coding conventions
- Java: Java 17 locally, Java 21 in Docker/CI. Follow Spring Boot 3.4 patterns, constructor injection/Lombok where established, Jakarta validation, `@Transactional` for mutations, JPA entities/repositories, and `@RestController` API classes.
- Preserve existing API contracts and error shapes. Use `ArenaOpsException`/`ErrorCode`, controller OpenAPI annotations, and `DocumentedErrors`; extend shared exception handling rather than inventing response formats.
- Keep tenant membership and ownership derived from the authenticated user. Never trust caller-supplied customer/academy identity for authorization.
- Use additive, idempotent Liquibase changeSets. Reference `${ARENA_DB_SCHEMA}` for every table, column, index, sequence, FK, precondition, SQL and rollback schema reference. Never move/drop existing application data or reset checksums.
- Keep business calculations, state transitions, audit evidence and concurrency/row-lock rules in services. Preserve version checks and 409 conflict behavior.
- Angular: standalone components and established feature folders/services. Prefer existing helpers and native controls over new frameworks. Keep API models and `HttpClient` work in feature services.
- TypeScript: use explicit types for public interfaces/contracts; preserve existing names and route guards. RxJS subscriptions/actions stay in existing service/component patterns.
- Do not change application code for documentation-only work. Do not overwrite or revert dirty/untracked work; inspect first and make surgical changes.

## UI design standards
- Import `ArenaFormsModule` for form, modal, drawer, picker and wizard work:
  `import {ArenaFormsModule} from '../ui/standard/form-standard.module';`
  Add it to standalone component imports. Existing and future feature components must follow `arena-ui/src/app/ui/standard/README.txt`.
- Preserve native control semantics: names, `NgModel`, validation, min/max/step, readonly/disabled state and local date/time values. Do not convert local ISO date/time strings to UTC.
- Use shared theme tokens. Font/typography and semantic aliases come from `arena-ui/src/_design-tokens.scss`; form theme variables come from `arena-ui/src/_arena-forms.scss`. Never copy palette values or duplicate theme CSS.
- Inter/Inter variable typography and existing dimensions are authoritative. Preserve light/dark surfaces and contrast (WCAG 2.2 4.5:1 normal text, 3:1 relevant graphics). Amber text uses the documented darkened amber.
- Reuse existing page/header, form-section, status, summary, drawer, modal, wizard and feedback patterns. Native modal/drawer headings/footers/bodies and mobile safe-area behavior take precedence over feature-specific markup.
- Reusable components: `ao-page-header`, `ao-status`, `ao-empty`, `ao-drawer`, `ao-confirm`, `AoWizardStepper`/`ao-wizard-stepper`, `AoDateRange`/`ao-date-range`, `app-form-section`, `app-profile-navigation`, `app-completion-checklist`, `app-activity-timeline`, `ArenaControlDirective`, `ArenaModalDirective`, and `UiFeedbackService`.
- Use `ao-drawer` for editors and `UiFeedbackService.confirm/acknowledge` for decisions. Never add another confirmation implementation. Preserve modal draft guards, busy state, duplicate-submit prevention, close/discard behavior and `draftRevision` baseline updates.
- Mark close controls `data-arena-close` or a clear `aria-label="Close…"`; mark dismissible backdrops `data-arena-dismiss`. Leave blocking backdrops unmarked.
- Verify desktop/tablet/mobile layouts, light/dark themes and keyboard/focus behavior. The module-specific [UI instructions](/home/prabhu/Prabhu/Projects/Logos%20Technologies/Arenaops/arenaops/arena-ui/AGENTS.md) remain in force.

## Reusable business modules
- Admin platform lifecycle, customer onboarding, subscription/billing and audit: `AdminCustomerController/Service`, `CustomerAccessFilter/Service`, `AuditService`.
- Academy setup and authorization: sports, staff/coaches, batches/schedules, facilities/play areas, business profile and timezone settings.
- Student/training operations: `AcademyStudent`, enrollments, occurrences, attendance, batches and coach assignments.
- Facility operations: running sessions, start/stop/pause/resume/settlement, billing collections, QR/NFC/check-in and public club/reservation flows.
- SaaS subscription billing and academy fee collection are separate. Preserve existing session pricing and business totals; do not combine or silently mutate them.

## Business constraints
- A successful login does not grant customer entitlement. Exact realm role `ADMIN` is required for platform administration; `OWNER`, `COACH`, `STAFF` and applicable setup/operations guards define workspace access.
- Customers and academy records are tenant-isolated in queries, repositories and composite database constraints. Academy ownership is derived from the authenticated owner/active app user, not a caller ID.
- Customer/subscription states, trials, grace, cancellation/suspension/reactivation and payment periods must follow existing lifecycle rules. Invitation codes are hashed; only delivery may expose plaintext.
- Academy membership and entitlements are mandatory. Batch activation needs eligible active coach assignment and a valid schedule. Schedule times increase, effective dates are valid, IANA timezone rules apply, and internal/coach overlaps are rejected.
- Updates with `version` use optimistic concurrency and stale writes return 409. Academy row locks serialize mutations; no cross-academy FK joins.
- Session elapsed time excludes paused duration; quick/under-minute behavior, Snooker rounding, Badminton cent rounding and facility rate snapshots follow existing domain tests.
- Public QR/check-in: require environment-specific `PUBLIC_CLUB_HOST_KEY` of at least 32 characters. Browser payloads must not receive the key or tenant identity; local booking times remain local and are interpreted in the academy timezone.
- Public reservations require accepted country-code mobile format, quarter-hour local starts, valid booking windows/hours/durations and safe allowlisted errors. Unknown/foreign facilities must not reveal tenant existence.
- QR/NFC credentials store only hashes. Public payload keys and downstream error descriptions remain bounded and allowlisted.
- Never expose database, Keycloak, mail, registry, payment or host secrets to the UI.

## Testing rules
- Before backend changes, identify focused existing tests; add behavior tests for fixed edge cases, not trivial implementation/constants. Preserve environment-gated and H2/PostgreSQL split behavior.
- Core: `mvn --batch-mode -f arena-core/pom.xml clean verify`
- Login/BFF: `mvn --batch-mode -f arena-login/pom.xml clean verify`
- UI: `npm ci && npm test && npm run build` inside `arena-ui/`
- UI typecheck: `npm run e2e:typecheck`; run relevant Playwright specs and responsive/light/dark workflows.
- Shared deploy validation: `./deploy/validate.sh`, `./deploy/validate-ui.sh`; disposable PostgreSQL verification: `./deploy/validate-db-schema.sh`
- OpenAPI changes require the repository's existing export/validation scripts; update generated snapshots only when API contracts intentionally change.
- Never execute APK build, native sync, real VPS deployment or destructive database commands unless explicitly instructed. Manual live Keycloak/login and real hardware verification are separate operator steps.
