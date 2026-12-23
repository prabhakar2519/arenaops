# Public website implementation and verification — 16 December 2026

The public website is implemented in the existing Angular application, with 18 public routes, responsive Arena Fusion presentation, local licensed WebP imagery and six lazy browser-only product tours. Authenticated workspace routes remain guarded and are now lazy-loaded. Explicit `/?public=true` opens the public site for authenticated reviewers; venue-host behavior remains first.

Platform Admin has Website & Growth: structured plain-text content/FAQ/contact configuration, validated immutable drafts, preview, publish/schedule/history/restore; subscription catalogue configuration consumed by the existing new-checkout billing path; and paginated lead search/follow-up/customer linking that reuses invitations. Published rules never rewrite existing contract/order/invoice snapshots. Exact ADMIN and existing audit services enforce administration. Public requests never borrow staff tokens. Enquiries require consent, are size/rate limited and deduplicated. PostgreSQL owns publication and lead persistence through additive Liquibase `R1_33_public_website`.

No approved commercial rates, legal policies or contact channels were supplied. Pricing therefore says Contact Sales; Pro is Coming Soon, unconfigured channels stay hidden and policy pages state that approved text is pending. Sample tour fees are explicitly fictional and never submitted to operational services.

## Verification

- Production Angular build passed; generated public HTML, sitemap and robots exclude authenticated routes and rates. Indexing is disabled by default.
- All 306 UI regression checks and e2e TypeScript validation passed.
- Public browser checks cover desktop hero/tour, mobile navigation/consent, six-tour isolation exercises, meaningful unique route metadata, unavailable-config fallback, hidden unconfigured contacts and dark mobile pricing. They ran within the passing 23-test combined browser suite.
- Website/catalogue unit tests pass within the 118-test Core regression. Existing billing and checkout tests remain passing.
- BFF 23-test proxy regression passes, including website anonymous forwarding/body bounds/rate limiting and existing public/facility checks.
- Two actual PostgreSQL tests pass using a new disposable rehearsal copy, real Liquibase/Hibernate and service/MVC validation. Website publication, drafts, quote, consent, dedup and admin/public boundaries are exercised. No live identity credentials, email delivery or real customer invitation were used.
- API exports validate 349 Core and 25 BFF operations, including the new website contracts and existing previously omitted controller coverage. The known nonfatal Springdoc map-schema warning remains documented.

Browser requests use isolated fictional fixtures; this is rendered local production-build verification, not a deployed website or live authenticated admin session. Real administrator/public traffic through running BFF/Core still requires normal operator session/environment verification. No full-repository `clean verify` claim is made.

## Performance

Initial Angular payload fell from approximately 2.83 MB raw / 536.45 kB estimated transfer to 665.42 kB / 171.60 kB through lazy operational routes. Marketing and tours load on demand. One local unthrottled Chromium sample measured DOMContentLoaded around 671 ms, load 684 ms and 2.89 MB transferred across 37 resources including fonts/hero assets. This is a local diagnostic sample, not Lighthouse, mobile-network or production performance certification. Raw measurements are in `artifacts/public-website/performance-local.json`.

## Rendered evidence

`artifacts/public-website/`: `home-desktop-hero.png`, full `home-desktop.png`, `home-mobile.png`, `contact-mobile.png`, `pricing-desktop.png`, `pricing-mobile-dark.png`, `interactive-academy.png`.

## Files and integration

- UI: `src/app/marketing/*` (page, tour, admin, content, models, HTTP service), guarded routes, app shell public-layout selection, admin sidebar link and existing invitation-prefill integration.
- Build/SEO: `scripts/prerender-marketing.mjs`, existing package build script, public local WebP assets, marketing browser spec and route-aware local test server.
- Core: `website/*`, BillingPricing/BillingService catalogue adapter, security/customer-access public exceptions, shared website error codes and Liquibase master/new changeSet.
- BFF: TokenController public body bounds/signing exemption, WebsiteRateLimit, shared error codes and WebsiteProxyTest.
- Documentation: OpenAPI export/context/source manifests and README in this directory. Full configuration, license provenance, pricing semantics and APIs are documented in README.

## Remaining gaps

Approved rates/contact/legal content and a verified production origin are operator inputs. No testimonial/customer proof was fabricated. The admin uses existing asset/release URLs; a new file-upload manager is not implemented. Static SEO snapshots use centralized build content; continuous server rendering of live CMS revisions is not implemented. Complex discount stacking, automatic migration of existing contracts and completed-registration analytics across external identity remain unsupported. The invitation workflow remains deliberate and audited. Authenticated rendered admin verification awaits the approved session already deferred by the user. No deployment, native sync or APK build occurred.
