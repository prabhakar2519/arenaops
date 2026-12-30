# Complete Snooker MVP branch

Branch: `feature/snooker-mvp-complete`

This branch consolidates the developed application sources, migration chain, fonts/assets, automated tests, API contracts, Keycloak provider/theme sources, deployment validation and QA documentation. Local credentials, ignored development configuration, browser authentication state, client source images, editor files and generated local artifacts are excluded.

## Release scope

Includes facility setup and independent rates, Snooker session start/pause/resume/stop, server billing and checkout/discount approvals, payments and unsettled sessions, reservations, history/reports, permanent QR check-in and staff confirmation, customer management, staff identity provisioning safeguards, operational alerts/notification read presentation, shared dialogs, business profile validation and MVP feature controls. Public club website management and public reservation requests remain disabled for MVP.

## Snooker-only facility UI

`MVP_FEATURES.snookerFacilitiesOnly` is enabled in this branch. Registered sports remain selectable. Selecting Badminton or any non-Snooker activity in Facilities & Resources shows **Coming soon**, hides rates/generation/QR controls, and does not load that sport's facilities. Direct `?sportId=` links behave the same way. Returning to Snooker restores normal configuration. Inactive Snooker facilities retain their existing read-only behavior.

Dashboard sport filtering also shows Coming soon for non-Snooker selections. All-sports facility lists and new reservation facility choices include only Snooker facilities. Summary counts/financial totals remain academy-wide and are not recalculated or deleted. Existing persisted data and backend API capabilities remain intact; this is a release UI availability switch, not a new authorization policy. No pricing/billing calculation or database migration was added for this lock. Retained future-sport algorithms remain covered separately with the UI switch disabled in isolated unit fixtures.

## Initial verification findings

The broader PostgreSQL checks exposed outdated tests: the legacy pre-academy changelog fixture excluded only the older academy migrations, and its expected addition count was stale. It now consistently excludes R1_10–R1_18 when constructing the old baseline and verifies all 18 new changesets. A personnel persistence fixture now distinguishes Standard Manager denial from Full Operations Manager access and re-fetches the versioned membership before updating its access level. Production migration and authorization rules were not changed to accommodate the tests.

One browser test still expected the generator to be visible after sport reactivation. It now checks the requested collapsed generator with the + Add Tables action, while preserving rate/identifier/status assertions.

## Deployment boundary

No SIT/PROD services, DNS, TLS, live data or Keycloak realm settings were modified. The feature-branch push runs CI validation only. Current workflow behavior: `main` pushes target SIT; `release/v*` pushes target production. To deploy this feature branch to SIT, use the manual application workflow with environment **sit**, operation **deploy** and confirmation **DEPLOY** after review. Do not use a production release branch as a substitute for the SIT target.

Before SIT rollout, take the normal database backup, review Liquibase changes, and verify the existing Keycloak realm/client configuration, required-action provider and setup-email settings described in `keycloak/academy-provider/README.md`. QR links use the configured SIT origin through the existing deployment environment configuration. Public wildcard hosting remains a separate, unenabled infrastructure prerequisite.
