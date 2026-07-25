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

## User-managed runtime and dependencies

- Do not start application or development servers; the user runs the applications.
- Do not install, reinstall, update, or otherwise modify dependencies. If dependencies are missing or broken, tell the user so they can resolve them.
