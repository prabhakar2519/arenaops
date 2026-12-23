# Unified Action Centre

The single operational attention workspace is `/academy/actions`. The existing Dashboard sidebar destination now serves recreational, academy and mixed configurations; the mobile bottom navigation is unchanged and the destination remains available through More. The notification dropdown contains **View Action Centre**. Header/sidebar/contextual counts come from the same authorized projection, and zero sidebar counts are hidden. There is no separate global Actions button.

## Sources and authority

`ActionCentreSources` is a set of independently transactional read-through adapters, not another workflow or notification engine. The authenticated `AcademyAuthorization.Actor` derives the tenant. Capabilities use active sport **sessions/training flags** and existing `canOperateSport`, `operations`, discount approver, training assignment and membership permissions; sport names do not enable features. Sources are never fetched merely for client-side permission filtering.

- **Operations:** existing live snapshot, public-check-in staff queue, deadline policy and OperationalNotice sources. Check-in expiration removes pending records. Staff have masked mobile details and only their authorized operational scope.
- **Finance:** the existing FinanceQueries obligation projection (including allocations/credits) and recorded collection promises. A follow-up does not erase its balance. Currency remains source-specific; this queue never collects money.
- **Approvals:** existing session discount requests and finance adjustments. Requester, authority snapshot, original/proposed amounts, payments and recorded decisions are shown when authorized. Inline approve/reject calls the existing source APIs. Self-approval, current-state, balance, version, idempotency and row-lock checks remain authoritative. Approved adjustments remain pending execution; approval does not imply payment/refund execution.
- **Training / Staff & Coaches:** TrainingCommandService and OperationalIntelligence supply the existing detectors, source corrections, assigned coaches, follow-up state and history. Engagement uses existing eligible-finalized-session rules and configured thresholds. No duplicate attendance/engagement engine, offline-employee exception or athletic-quality score is introduced.
- **Memberships:** existing training-intelligence terms and source-owned recreational renewal candidates, using existing reminder policy. Expired terms remain Review, upcoming terms are Upcoming; initial activation is not mislabeled a renewal invoice.

Related source exceptions retain distinct identities. Training student conditions link to Student 360 where authorized; coaches use their existing scoped workspace. Attendance conditions link to Smart Attendance and batch responsibilities to the existing batch/coaching screen. Complex operational/financial workflows stay in their source workspaces.

## Lifecycle and priorities

Stable keys identify check-ins, source obligations, discounts, adjustments, training evidence and session/facility/deadline tuples. No generic action table or duplicate obligations are created. Pending conditions are refreshed from their source. History is limited to supported genuine check-in outcomes, recorded approval outcomes and existing training follow-up/source-correction records. Full financial/session history remains in the source workspace; missing actors/timestamps are not fabricated.

Deterministic priority: expiring check-ins and applicable session deadlines within seven minutes/conflicts are Urgent; debts, approvals and training exceptions are Review; supported future renewals/follow-ups are Upcoming. Overdue debts, expired memberships and offline staff are not automatically Urgent. Ties sort by deadline, creation time and stable identity. All, My Actions and Shared filters use actual existing assignments. Shared work does not require an individual assignee.

Individual read, explicit shared acknowledgement and business correction are independent. `PUT /api/academy/command-centre/notifications/{id}/read` changes individual read only. The existing seven-minute reminder now has an explicit `.../{id}/acknowledge` command, used by Live Floor and the notification dropdown. It records actor/time/audit evidence, suppresses the same reminder across recipients and preserves history; it does not stop play or clear the Action Centre's active deadline condition. Revised deadlines remain distinct. Include read can expose acknowledged reminder history. No notification/acknowledgement changes were made for the subsequent Business Overview layout refinement.

A completed student/investigation follow-up is presented separately from a still-active source condition. There is no generic Mark as Resolved for debts, check-ins or objective attendance responsibilities. Existing follow-up APIs and their optimistic versions are reused.

## Presentation and refresh

Desktop uses a compact priority/filter toolbar, paginated dense list and independently scrollable selected-action detail panel. Phones/tablets below 900 px use the shared drawer for the same detail/actions, with existing draft guards, focus behavior and safe-area conventions. Preferences are optional browser storage keyed by backend-derived tenant/user scope and revalidated against current categories. Urgent counts remain discoverable under restrictive filters.

Only an explicitly selected action loads details/history. Detail reads call only the relevant authorized source, not every adapter. Source errors are reported explicitly and pendingCount is unavailable when the projection is partial; neither the queue nor navigation claims a false successful zero. List search/filter/pagination runs server-side over the authorized projection. Foreground refresh is once per minute with focus/resume refresh throttling; background/inactive views stop polling. Navigation counts share the same root API service. There are no new sockets, notification providers, messaging sends or external dependencies.

Existing team-presence components appear for authorized managers in assigned-action details. Unknown/stale data is retained as unknown/stale, never inferred physical absence or misconduct. Coach-wide team presence is not newly authorized.

## Contracts and files

- GET `/api/academy/actions`: priority, category, ownership, lifecycle, search, page and size (maximum 100). Returns available categories, permission-scoped priorities, completeness/source states and a page of lightweight summaries.
- GET `/api/academy/actions/detail?id=...`: rechecks current source/tenant permissions and returns details, supported commands and recorded history.
- PUT existing command-centre notification `/{id}/acknowledge`: explicit team acknowledgement.
- Existing session discount, finance-adjustment decision and training-intelligence follow-up APIs perform mutations unchanged.

Core: `actions/ActionCentre{Contracts,Rules,Sources,Service,Controller}.java`, small source-owned projection additions in TrainingCommandService, FinanceQueries and PlayOperations, DashboardNotifications / OwnerDashboardController and the OpenAPI export context.

UI: `actions/*`, shared route/navigation/sidebar count, notification dropdown, contextual links from Business Overview/Live Floor/Training/Memberships/Finance/Student 360 (the standalone Business Overview link was removed by the subsequent refinement). Legacy training `?section=actions` routes into the unified workspace. Existing source editors/services are reused.

No new schema/migration, payment engine, notification engine, task assignment engine, subscription tier, AI integration, infrastructure change or dependency was introduced. Standard MVP remains governed by existing entitlements.

## Bounds and remaining limitations

The aggregation is bounded application-side projection rather than a new denormalized action index: financial obligations and discount requests cap at 5,000, check-in pending uses the existing 100-record source cap, and check-in history is a recent 200-record view. Truncation is explicit where detected and makes counts incomplete. Collection promises and adjustment history each cap at 1,000 records; a further record makes truncation explicit. This is not unlimited historical search or guaranteed real-time delivery. Closing a financial issue may remove it from pending; complete payment resolution evidence remains in Finance Centre rather than a reconstructed generic action history.

Student exceptions are separate reliable rule signals; automatic grouping of all related signals into one parent record is not implemented. Reassignment stays in existing authorized training workflows. No outbound reminders, WhatsApp messages or push-provider changes were made. Hardware/native and live authenticated browser verification remain separate operator steps; the approved authenticated session was previously deferred. Browser screenshots use isolated fictional fixtures and must not be represented as live academy data.
