# Project instructions
Always use CodeGraph first to understand the codebase. 
If not have CodeGraph, skip CodeGraph. Do not try to use CodeGraph if not have it.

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
