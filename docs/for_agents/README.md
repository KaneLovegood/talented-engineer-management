# Documentation for agents

Start with the [KSTN Agent Specification index](KSTN_Agent_Spec_EN.md). It links to
the specification parts by bounded context and defines the required reading order.

When a task depends on a business decision, consult the corresponding confirmed
document in [../for_humans/](../for_humans/README.md). A confirmed human requirement
overrides an older conflicting agent-spec statement. Supporting technical material
is available in [../reference/](../reference/README.md).

Other agent-facing documents in this folder include the database setup guide and
the current authentication state.

- [Criteria scoring business specification](KSTN_Criteria_Scoring_Agent_EN.md):
  implementation-facing scoring rules refined from the supervisor-provided
  criteria sources in `../for_humans/criteria/`.
- [Criteria deletion and archive UI guide](criteria-deletion-and-archive-ui-guide.md):
  frontend and API contract for permanently deleting unused draft criteria sets
  and reviewing archived sets.
- [Criteria deletion and archive backend guide](criteria-deletion-and-archive-backend-guide.md):
  transactional server-side contract, reference checks, API errors, audit, and
  concurrency requirements for the criteria-set lifecycle.
