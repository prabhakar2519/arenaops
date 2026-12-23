# Business Overview layout corrections

UI-only follow-up to the compact refinement. Backend code, API contracts, financial calculations and business rules were not changed. The simplified application header remains unchanged.

## Changes

- KPI help uses the browser's top-layer popover with viewport-aware positioning, keyboard dismissal and pointer activation. Older WebViews without popover support receive a body-mounted fallback. Card overflow no longer controls the popup's bounds.
- Dashboard container queries measure content after sidebar and page padding: four operational widgets across at 1,080px content width; two across from 720px; one below that. Sidebar collapse automatically reflows the cards.
- The revenue chart's usable SVG area increases from 165px to 235px in compact density and 270px in comfortable density. All series, financial distinctions, comparison controls, exact-value tables and pointer mapping remain intact. Pulse padding is reduced.
- Six Live Arena facilities form a 3×2 grid. Larger floors retain the twelve-tile preview and View All access.
- Staff Activity and Business Insights use a 2:1 split from 900px content width; both span the available width below that threshold so staff columns remain readable.
- Operational controls and explanatory text use readable sizes; the layout improvement does not depend on shrinking text.

## Modified source files

- `src/app/command-centre/kpi-info.directive.ts`
- `src/app/command-centre/command-centre.component.ts`
- `src/app/command-centre/command-centre.component.html`
- `src/app/command-centre/command-centre.component.scss`
- `e2e/specs/business-overview-compact.spec.ts`
- `e2e/specs/owner-command-centre.spec.ts` (align the existing mobile header assertion with the already-approved black header)

## Verification

Rendered browser fixtures cover 1920, 1440, 1366, 1280, 1024, 820, 390 and 375px viewport widths, light/dark themes, six facilities and larger floors. Content-width measurements include the expanded sidebar; an explicit collapse/expand test verifies reflow at the same viewport width. Tooltip tests force overflow clipping on KPI ancestors, verify top-layer visibility and viewport bounds, and check keyboard/pointer activation.

Screenshots and measured geometry: `artifacts/business-overview/correction-*` and `tooltip-*`. These are actual application renders with isolated fictional API fixtures, not live academy records. No deployment or native packaging was performed.

### Results

- Angular production build: passed.
- UI regression suites: 310 tests passed.
- E2E TypeScript validation: passed.
- 106 distinct dashboard browser cases passed across the regression run and targeted reruns; the final focused set of 26 responsive, tooltip, customization and identity checks passed.
- At 1440px viewport width with the expanded sidebar, available dashboard content is 1160px: all four operational cards share a row, the SVG area is 235px tall, and staff/insights measure 770px/380px.
- At 820px viewport width, 780px of dashboard content produces two correctly paired operational rows and full-width staff content. Sidebar collapse at a fixed 1280px viewport automatically changes two columns to four.
- No page-level horizontal overflow at the eight tested viewport widths. Tooltip visibility and bounds pass even with clipping forced on card ancestors.

The older visual-identity assertions were updated to preserve the previously approved black mobile header in both identity modes; application-header code was not changed in this follow-up.
