# Public product website

The product website lives in the existing Angular application. It uses the existing Arena Fusion tokens, locally bundled Inter and Barlow Condensed fonts, shared forms, navigation icons and the presentation-only badminton court renderer. Authenticated feature routes are lazy-loaded; their guards and service contracts remain in place.

## Public routes

`/`, `/features`, `/solutions`, `/pricing`, `/about`, `/contact`, `/privacy`, `/terms`, `/solutions/snooker`, `/solutions/badminton`, `/solutions/academies`, `/solutions/recreational-clubs`, `/solutions/multi-sport`, `/features/bookings`, `/features/training`, `/features/attendance`, `/features/memberships`, `/features/finance`.

The existing club-host root still resolves the venue site first. Authenticated root navigation retains its existing workspace landing behavior. `/?public=true` explicitly opens the marketing site for authenticated reviewers without granting any operational access.

Six embedded tours are browser-only and loaded on request: owner dashboard, snooker sessions, badminton booking, training attendance, finance and memberships. Fictional names and amounts are labeled. Reset clears memory. Tours do not call operational APIs or initiate payments. The training tour protects already-marked absent/late/leave records during bulk present marking and requires review before confirmation.

## Central branding and content

Default public branding is centralized in `src/app/marketing/website.models.ts`; published content overrides those defaults. In Platform Admin, open **Website & Growth → Website Management**, edit plain-text branding, hero content/images, company details, contact channels, social links, FAQs, legal approvals, visibility and metadata. Save a validated draft, review its preview, enter a reason, then publish immediately or schedule publication. History preserves actor, reason and effective time. Restore copies a prior published revision into a new publication. Unsaved edits have a route/discard guard.

No channels or contact addresses are invented. WhatsApp is hidden without a configured number. Content is text, never administrator-supplied HTML or executable embeds. Asset URLs accept local public paths or HTTPS. Product imagery should be uploaded through the established asset/release process before referencing its URL; this workspace is not a new file-upload system.

Website configuration is read from the effective database revision on each page load. `no-store` avoids stale publication/scheduling results. Public reads never return draft history or leads. A network failure retains the safe default narrative and displays unavailable pricing; enquiry errors never display a false success.

## Pricing without deployment

Open **Website & Growth → Subscription Catalogue**. Configure Standard monthly/annual rates, currency, approved trial days, tax/discount percentages, public feature descriptions, availability and additive business/facility/sport rules. Save, preview and publish/schedule. An empty rate means contact sales, not free service. Pro must remain Coming Soon.

No approved public rates were supplied, so the implementation does not publish sample subscription prices. Tour membership fees are fictional student fees, not subscription offers.

`WebsiteBillingCatalogue` adapts published rules to the existing `BillingPricing` / `BillingService` checkout. Actual customer dimensions come from their registered active sports and facilities, not caller tenant IDs. Only a new explicit checkout quote/order consumes current catalogue rates. Existing orders, subscription amounts, entitlements and invoices are not rewritten. No automatic subscription migration policy is introduced. When no catalogue is published, existing configured checkout pricing is preserved. Public catalogue projections omit internal pricing rules; the quote endpoint calculates authoritative indicative totals.

A rule adds its configured amount per selected billing period; a facility/sport rule applies above the included count, and a business rule applies once to the selected business model. Versioned publication dates can support approved promotions. Complex discount stacking and automatic migration of existing contracts are intentionally not inferred.

Feature lists are marketing descriptions. They do not implement software capabilities or grant permissions. Existing platform Standard/MVP and future Pro boundaries remain authoritative.

## Leads and invitations

Get Started requests access; it does not bypass invitations. Demo, sales, general and Pro-interest requests require consent. Submissions use a honeypot, bounded body/field sizes, per-peer BFF rate limiting, daily database deduplication and a transaction advisory lock. Forwarded IP headers are not trusted. Deploy behind the existing trusted proxy configuration; a shared proxy peer can share an abuse quota.

Lead Management provides paginated search/status filters, details, notes, follow-up dates/due indicators and source/campaign tracking. Its invitation action prefills the **existing** customer invitation form. Complete that approved workflow, then link its customer ID. INVITED/CONVERTED require matching contact email; CONVERTED additionally requires an active owner. Existing customer-email duplicate checks still apply.

Administrators can explicitly apply retention to CLOSED/LOST leads via the retention API, with a 30–3650-day bound and audit evidence. No retention period is silently chosen and no active lead/customer/financial record is deleted.

## APIs and persistence

Public BFF paths:

- GET `/api/public/website`
- GET `/api/public/website/catalogue`
- POST `/api/public/website/quote`
- POST `/api/public/website/leads`

Administration requires exact realm `ADMIN`, using the existing authorization and audit services:

- GET/POST `/api/admin/website/revisions/{WEBSITE|CATALOGUE}`
- POST `/api/admin/website/revisions/{id}/publish`
- POST `/api/admin/website/revisions/{id}/restore`
- GET `/api/admin/website/leads?page=&search=&status=`
- PATCH `/api/admin/website/leads/{id}`
- POST `/api/admin/website/leads/retention?days=`

Liquibase `R1_33_public_website/01-website.xml` adds immutable content/catalogue revisions and a versioned lead table with a verified-customer FK. It does not replace subscriptions or create tenants. Public BFF requests strip staff tokens/cookies and do not borrow sessions. Ordinary shared API errors remain in use.

## SEO, consent and production configuration

Public routes are lazy-loaded and statically prerendered at build time using existing TypeScript tooling; authenticated routes are not migrated to SSR. Static snapshots contain evergreen descriptive content, never approved rates, customer data or account pages. Runtime titles, metadata, canonical URLs and structured application data use published branding.

`npm run build` generates public route HTML, sitemap and robots output. Development/SIT remain `noindex,nofollow` and robots-disallowed by default. Before a separately approved production release, set the verified HTTPS `ARENA_WEBSITE_ORIGIN` and explicitly set `ARENA_WEBSITE_INDEXABLE=true` for public snapshots; Core `app.website.production-origin` must match the actual production origin for runtime indexing. Do not enable these in SIT. Host the generated route files with SPA fallback for protected routes. Static snapshots use the centralized build defaults; refreshed static SEO snapshots require a new build, while visible published content updates immediately on reload. Server/edge rendering of every live CMS revision is not implemented.

Optional Google Analytics requires an actual `G-…` identifier and explicit visitor opt-in. No invented identifiers, enquiry contact fields or messages are sent. UTM attribution is retained in the lead. Search Console verification is configurable. Completed-registration attribution across the external identity/invitation flow is not implemented in this public-site change.

Approved legal text must be supplied and reviewed before production publication. Defaults explicitly state that approved policies have not been published. No testimonials, customer counts, endorsements or performance claims are fabricated. The full Pro roadmap remains planned with no promised release dates.

## Assets and licensing

Images are locally bundled WebP assets; no stock-site request occurs at visitor runtime.

- `snooker.webp`, `snooker-mobile.webp`: [Pexels billiards room 34310224](https://www.pexels.com/photo/vintage-billiards-room-in-scottish-hotel-34310224/), used under the [Pexels license](https://www.pexels.com/license/).
- `training.webp`: [Pexels shuttlecocks 5767580](https://www.pexels.com/photo/shuttlecocks-on-wooden-floor-in-sports-hall-5767580/), same license.
- `courts.webp`: [Palak Pitroda’s empty badminton hall](https://unsplash.com/photos/empty-indoor-badminton-courts-with-blue-flooring-AILEpOyczIk), [Unsplash license](https://unsplash.com/license).

No athlete imagery or endorsement is implied. Existing authentic operational court/table graphics were preserved.
