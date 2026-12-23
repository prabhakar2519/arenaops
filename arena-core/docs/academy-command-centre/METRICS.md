# Metric definitions

- Attendance: confirmed Present + Late divided by confirmed Present + Late + Absent in eligible finalized registers. Cancelled/future occurrences, ineffective/replaced assignments, approved leave and incomplete registers are excluded. Aggregates use counts, not averages of student percentages.
- Incomplete data: expected participation lacking a finalized register or confirmed factual record. It is never an absence.
- Engagement: insufficient data first; then follow-up for low attendance/consecutive absences; then declining, improving, consistent, irregular. Defaults: minimum 5 finalized eligible sessions; consistent 85%; low below 50%; 15-point comparison change; 3 consecutive confirmed unexplained absences. Trends need sufficient data in both equal periods.
- Execution: historical occurrences whose scheduled end has passed. Cancellations reported separately. Non-cancelled eligible occurrences are the completion denominator. Recorded starts are the punctuality denominator; actual recorded end is required for completion. An occurrence with two coaches is counted once academy-wide.
- Execution duration: actual recorded end minus start; never substituted scheduled timestamps. Cross-midnight scheduled end belongs to the following academy-local date.
- Pending confirmation: recorded completion plus the existing configured deadline (default 30 minutes), not scheduled end alone. No automatic absence records.
- Enrollment utilization: effective occupied seats / applicable configured seats, independent of attendance. Missing/unlimited capacity is explicit. Absent students retain enrolled seats.
- Participation utilization: confirmed participation / summed recorded capacity snapshots of eligible finalized occurrences. Legacy missing snapshots make this unavailable.
- Capacity bands: under 40% underutilized; 40% to below 85% healthy; 85% to below 100% near capacity; 100% full; above 100% over capacity. Thresholds are configurable.
- Growth estimate: positive unused seats × exactly one unambiguous active sport-level one-calendar-month duration plan fee. Currency must be configured. Fixed 30-day plans are not silently treated as calendar-month plans. This is theoretical potential, never revenue, collection, profit or a confirmed projection.
- Renewal rate: unique eligible originating cycles due in the selected period whose observation window is complete; numerator is distinct linked active renewal cycles within that window. New sales are not renewals. Initial pending activation is not overdue renewal. Observation default is 7 days and upcoming window is 30 days; academy policy is configurable. A legacy active linked renewal without a reliable activation timestamp makes the rate unavailable, rather than treating its term start as a payment date. Session-pack due evidence uses the existing credit ledger plus independent validity.
- Current fees: existing source obligations less applied amounts, grouped by verified/explicitly unverified currency. Not selected-period collections. Initial activation and renewal source charges remain separate in Finance.
- Integrity: discrepancies are evidence for authorized investigation. Simulated events are labeled. Neither QR nor NFC proves continuous physical participation. Manual/bulk attendance is valid and is not fraud by default.

- Last recorded participation: maximum eligible finalized Present/Late occurrence date in authorized history through the operational date, not merely the comparison window. No recorded participation is not proof that external or pre-migration training never occurred.
- Current coaching roles: current lead-coach assignment identifies primary responsibility; other explicitly assigned coaches are supporting. Historical occurrence primary-role snapshots are unavailable. Academy-wide durations remain counted once.
- Current debt scope: includes inactive and unenrolled students when there is no roster filter; selected reporting dates do not erase outstanding debt. Explicit roster filters restrict the debt cohort.
- Context performance: initial permissions/selectors do not load detailed attendance, engagement or payment projections; the integration fixture enforces fewer than 20 prepared statements. Detailed sections remain separately requested and clearly report failures.

## Operational Overview correction

- Selected-day planned training combines persisted occurrences (including cancellations/reschedules) with effective active recurring schedules not yet materialized for the same batch/date/start. Holiday previews are cancelled. Recurring previews have no fabricated occurrence identity and do not modify historical denominators or source records.
- Attendance trend uses the same eligible finalized numerator/denominator, grouped by academy-local session date. Missing days have no invented values.
- Weighted capacity acceptance fixture: occupied 5 / configured 31 = 16.13%; available 26; three distinct underutilized batches. These values demonstrate arithmetic in disposable source data, not a reading of the user's live tenant.
- Growth candidate count in the operational Overview counts distinct underutilized batches or batches with an actual waiting list. It is not a count of open operational failures. Persisted Opportunity actions retain their separate lifecycle/history in Action Centre.
- Current coach responsibilities include applicable recurring-schedule coach overrides even before an occurrence exists. Actual completed training and historical punctuality continue to require recorded occurrence evidence.
