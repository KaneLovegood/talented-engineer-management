# Project instructions
## Verification rules

After completing a frontend implementation, verify it before considering the task complete.

Run these commands from the `frontend` directory:

```bash
pnpm exec tsc --noEmit
pnpm build
```

After completing a backend implementation, verify it before considering the task complete.

Run these commands from the `backend` directory:

```bash
pnpm exec tsc --noEmit
pnpm build
```

For either application, both commands must complete successfully with no errors. If either command fails, fix the issue and rerun both commands. Do not run unit tests, e2e tests, linting, or any other verification commands unless explicitly requested by the user.

## User-managed runtime

- Do not start application or development servers; the user runs the applications.

## Frontend data-loading rules

- Show a layout-matched skeleton while UI data is loading; do not leave an empty content area or only a generic spinner.
- On long pages with several independently loaded sections or many API calls, defer each non-critical section's request until it approaches the viewport (for example, with `IntersectionObserver`). Load above-the-fold and user-requested data immediately.
- Do not add viewport-based lazy loading to short pages or simple views where it provides no material reduction in initial API traffic. Avoid duplicate requests and retain already loaded section data while the user scrolls.


## fix-bug
1. Search error/symbol
2. Trace caller/dependency
3. Read minimal relevant code
4. Identify root cause
5. Make smallest safe fix
6. Run relevant tests/typecheck

## Agent skills

### Issue tracker

GitHub issues on `KaneLovegood/Talented-Engineer-Management`. See `docs/agents/issue-tracker.md`.

### Triage labels

Standard triage label mapping (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout shared by frontend, backend, and worker. See `docs/agents/domain.md`.

## Handoff documents

- When creating handoff files for other agents, always save them in `docs/handoffs/` with format `handoff-<topic>-YYYYMMDD.md` (e.g. `docs/handoffs/handoff-student-profile-review-20260908.md`).
