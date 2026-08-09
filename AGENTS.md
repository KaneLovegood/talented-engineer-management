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
<!-- CODEGRAPH_START -->
## CodeGraph

In repositories indexed by CodeGraph (a `.codegraph/` directory exists at the repo root), reach for it BEFORE grep/find or reading files when you need to understand or locate code:

- **MCP tool** (when available): `codegraph_explore` answers most code questions in one call — the relevant symbols' verbatim source plus the call paths between them, including dynamic-dispatch hops grep can't follow. Name a file or symbol in the query to read its current line-numbered source. If it's listed but deferred, load it by name via tool search.
- **Shell** (always works): `codegraph explore "<symbol names or question>"` prints the same output.

If there is no `.codegraph/` directory, skip CodeGraph entirely — indexing is the user's decision.
<!-- CODEGRAPH_END -->