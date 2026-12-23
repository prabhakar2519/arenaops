# Business Overview compact refinement

Presentation-only refinement. No Business Overview business calculations, API contracts, database models, notification acknowledgement rules or backend functionality changed.

## Changes

- Removed the global Actions button and the standalone overview shortcut. Sidebar Action Centre stays available, hides zero counts and shares the notification dropdown's **View Action Centre** destination. The bell and genuine source-driven contextual alerts remain.
- Compact navy identity banner; six KPI cards retain their original values, period/live distinctions and financial drill-downs. Labels follow the approved wording. Keyboard-accessible information disclosures contain the longer calculation explanations.
- Revenue Trend keeps interval/cumulative, collections, comparison, pointer/keyboard inspection and exact values. An opt-in responsive chart sizing input changes only geometry, preserving the full plotting width and pointer mapping.
- Live Arena sizes to content, previews twelve facilities and retains View All, quick views, source status colours and Live Floor navigation.
- Lower widgets retain tabs and drill-downs. Desktop gives Staff Activity three grid columns and Business Insights one; smaller screens stack appropriately. Financial Details stays collapsible; saved customization and density preferences remain supported.

## Modified files

- `src/app/command-centre/command-centre.component.html`
- `src/app/command-centre/command-centre.component.scss`
- `src/app/command-centre/revenue-trend.component.ts`
- `src/app/header/header.component.html`, `.ts` and `.scss`; `src/_design-tokens.scss` (shared black mobile-header token)
- `src/app/actions/action-entry.component.ts`
- `src/app/command-centre/notification-centre.component.ts`
- `e2e/specs/business-overview-compact.spec.ts`, `owner-command-centre.spec.ts`
- `scripts/test-owner-trend.mjs`

## Verification method

Matched before/after captures use the same isolated fictional API fixtures with fifty facilities. Browser verification covers 1920×1080, 1440×900, 1366×768, 820×1180, 390×844 and 375×812, in light and dark themes. Screenshots are rendered application captures, not mockups or live academy data. An authenticated live academy session remains deferred by the operator.

Before screenshots and measured geometry are in `artifacts/business-overview/refinement-before-*`; final after captures use `refinement-after-*`. Mobile maintains readable controls and stacks content, so desktop height targets do not impose rigid mobile heights. Staff tables keep their existing contained scrolling where all columns cannot fit.

No deployment, APK build or native sync was performed.

## Measured before and after

| Viewport | Banner | KPI cards | Trend section | Full page |
|---|---:|---:|---:|---:|
| 1920 px | 92 → 54 px | 148–148 → 98–98 px | 375 → 268 px | 1780 → 1445 px |
| 1440 px | 92 → 54 px | 148–148 → 98–98 px | 295 → 269 px | 1700 → 1508 px |
| 1366 px | 92 → 54 px | 162–162 → 98–98 px | 283 → 268 px | 1760 → 1590 px |
| 390 px | 160 → 114 px | 75–143 → 100–105 px | 319 → 325 px | 3327 → 3093 px |

All six viewport sizes pass no-page-overflow checks in light and dark themes. At desktop widths Staff Activity and Business Insights share their top edge. Final compiled application: 20 targeted browser checks passed, including 16 layout/navigation/keyboard checks and four approval drawer/error checks. The broader 110-case run passed 107 initially; all three failures were corrected and passed targeted reruns. Existing dashboard interaction coverage also passed in the broader browser run. Angular production build, UI regression suites (310 tests) and E2E typecheck passed.
