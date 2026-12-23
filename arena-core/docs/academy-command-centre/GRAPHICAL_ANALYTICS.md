# Training Dashboard graphical analytics

The existing `/academy/training` workspace now renders API-driven SVG charts across all eight sections. The existing reusable `ao-analytics-chart` component has been extended with donuts, utilization gauges, grouped bars and lines. Its legacy Business Overview input/template is preserved, including negative financial values. No chart dependencies, schema changes, native packaging or deployment were introduced.

## Charts and source definitions

| Section | Charts |
| --- | --- |
| Overview | Finalized Present/Late/Absent donut; weighted enrollment utilization gauge; recorded execution trend; overlapping operational exceptions; batch enrolled/configured capacity; active new/renewal term trend; upcoming expirations; mature-cycle renewal-rate trend; expired/exhausted unrenewed distribution; recorded enrollment starts |
| Training Execution | Scheduled/completed totals; actual execution status donut; scheduled/recorded hours; historical execution trend; exceptions by rule |
| Students | Weighted attendance trend; deterministic engagement distribution; finalized participation by batch and sport |
| Coaches | Scheduled/completed sessions; scheduled/recorded workload hours; on-time recorded start rate; completed-register confirmation rate |
| Capacity & Growth | Enrolled/configured capacity by batch; available seats; weighted enrollment gauge; enrollment versus participation utilization; actual waiting-list distribution |
| Attendance Intelligence | Finalized attendance donut; daily/weekly/monthly weighted rates; batch/sport comparison; finalized versus unconfirmed expected records; arrival evidence outcomes; finalized capture methods |
| Membership Retention | Active new versus linked renewal term starts; upcoming validity-end timeline; eligible mature-cycle renewal rate; expired/exhausted unrenewed cycles by sport |
| Action Centre | Current priority/category/status; persisted first detection/latest recorded resolution dates |

Charts use the same authorized source snapshot and metric rules as operational tables, before table pagination. Filters refresh charts and tables together. Where source IDs exist, selecting a chart point scopes the appropriate coach, sport or batch analysis. Other points and chart review buttons open the authorized analysis section. Hidden widgets and backend capabilities suppress restricted charts; coach scope does not gain capacity, membership or finance access.

Attendance is weighted from underlying finalized eligible records. Leave and unconfirmed records are excluded from finalized rates; missing registers never become absences. Weekly buckets begin Monday and monthly buckets begin on the first. Only observed dates are plotted; one observation produces a visible point. Missing values break lines and remain unavailable in tooltips/data tables. Zero counts remain zero. No synthetic history is generated.

A gauge can display enrollment above 100% in its numeric value while bounding the ring to a full circle. Unknown or unlimited capacity is excluded from the configured-seat denominator. Historical participation capacity requires actual occurrence snapshots; missing legacy snapshots remain unavailable. Enrollment starts include transfers and are labeled as starts, not unique new students or net growth. Membership trends group active terms by validity-start month, not sales date, invoicing or revenue. Renewal rates retain existing mature-cycle/activation rules. Alert history uses retained first-detection and latest-resolution dates, not a fabricated complete transition history.

All charts retain containers with a meaningful unavailable state, native SVG titles and keyboard-selectable points, exact-value tables, readable labels/legends, theme tokens and horizontal panning inside dense plots. Cards stack at phone widths. Chart definitions expose denominators and evidence limitations.

## Investigation of previously missing data

The earlier implementation primarily rendered numbers, text and progress indicators. It did not supply these graphical projections across the eight sections. The current source API already returns `occupiedConfiguredSeats`, `configuredSeats`, `growthPreview`, finalized daily attendance trend and `studentSummary`; therefore those facts are not inherently unavailable merely because historical samples are sparse. New projections add daily/weekly/monthly and section-specific graph contracts, with root `analyticsVersion: 3` to identify the updated response.

An authenticated session for the user's running academy was not available during verification. Its actual response/build version and the specific reason its fields were absent remain unverified; a stale backend cannot be claimed as a confirmed diagnosis. For older responses without `charts`, the UI immediately plots existing aggregate attendance, utilization and responsibility counts when supplied, while missing chart contracts have explicit unavailable containers. It never copies the values from the user's screenshot. Legitimately absent occurrence capacity snapshots, activation evidence or observed history remain unavailable.

## Verification

The [screenshot index](../../../arena-ui/artifacts/academy-command-centre/graphs/README.md) links every captured chart and complete section in desktop/tablet and phone layouts in both themes. Browser regressions cover all eight sections, sparse points, exact donut totals, keyboard drill-down, filter refresh, widget preferences, permission boundaries, empty/unavailable responses, canonical memberships/training actions and shared form controls. The existing Business Overview shared-chart consumer is also checked. The older-API fallback caches immutable chart projections per response/tab to preserve component identity across change detection; preferences and permissions are applied on every access.

The final Angular production build passed in **103.866 seconds**. There are **208 rendered PNGs**, including 43 chart positions at four layout/theme combinations plus complete section and Overview viewport captures. Final-build browser checks passed **54 regression cases** plus **2 compatibility cases** after correcting their QA-only response envelope. The initial compatibility fixture omitted attendance totals and mandatory response metadata; these test failures required no production change. Logs retain both the initial result and successful focused rerun. Earlier complete browser passes (44 main cases and 12 shared-chart/screenshot cases) also passed.

The focused disposable PostgreSQL suite passed **37 tests**, including a single observed 66.67% attendance day at daily/weekly/monthly granularity, three capacity chart rows with a one-row table page, tenant/permission isolation and source-history rules. UI regression checks passed **284 tests** and browser TypeScript checking passed.

Complete Core verification ran **669 tests: 612 passed, 3 failed, 54 skipped, no errors**. The three known failures remain the two unrelated `RunningSessionServiceTest` assertions (partial collection 40 expected / 80 actual; pause duration 23 expected / 0 actual) and the OpenAPI source-review manifest check. No broad source changes were silently approved through manifest hash replacement. The generated API export and verification logs are retained in the screenshot index's verification folder. Full backend verification is **not green**. Browser fixtures are explicitly QA-only and isolated from production. PostgreSQL behavior checks use disposable databases; no artificial data was inserted into the user's academy. Screenshots verify the actual built Angular application with isolated API responses, not a claim of authenticated live-tenant verification.

## Modified files

- `arena-core/src/main/java/com/arena/core/intelligence/TrainingIntelligenceCharts.java`
- `arena-core/src/main/java/com/arena/core/intelligence/TrainingCommandService.java`
- `arena-core/src/main/java/com/arena/core/intelligence/TrainingIntelligenceQueries.java`
- `arena-core/src/test/java/com/arena/core/play/SmartAttendanceIntegrationTest.java`
- `arena-ui/src/app/command-centre/analytics-chart.component.ts`
- `arena-ui/src/app/training/academy-management.component.ts`
- `arena-ui/src/app/training/academy-management.component.html`
- `arena-ui/src/app/training/academy-management.component.scss`
- `arena-ui/src/app/training/training-command.service.ts`
- `arena-ui/e2e/specs/training-command-centre.spec.ts`
- This report and graphical verification artifacts.

Existing source limitations and deferred Pro capabilities in [ASSESSMENT.md](ASSESSMENT.md) remain unchanged. Financial calculations, attendance workflows, original membership validity, entitlement and tenant rules were preserved.
