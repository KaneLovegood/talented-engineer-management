# Backend instructions

## Build verification rule

After completing any backend implementation, run the following commands from this directory before considering the task complete:

```bash
pnpm exec tsc --noEmit
pnpm build
```

Both commands must complete successfully with no errors. If either command fails, fix the issue and rerun both commands. Do not run unit tests, e2e tests, linting, or any other verification commands unless explicitly requested by the user.

## User-managed runtime and dependencies

- Do not start application or development servers; the user runs the application.
- Do not install, reinstall, update, or otherwise modify dependencies. If dependencies are missing or broken, tell the user so they can resolve them.
