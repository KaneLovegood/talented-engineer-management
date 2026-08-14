<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Frontend design rules


`DESIGN.md` is the normative design system for this frontend, not optional reference material.

- Read `DESIGN.md` before creating or changing any frontend UI.
- Follow its design tokens and implementation rules for colors, typography, spacing, radii, layout, elevation, responsive behavior, and component states.
- Reuse existing components and tokens where practical; do not introduce unexplained visual exceptions or duplicate design values.
- Treat accessibility, keyboard focus, readable contrast, and functional states as mandatory requirements.
- Verify UI changes at desktop, tablet, and mobile widths before considering the work complete.

## Build verification rule

After completing any coding task, run the following commands from this directory before considering the task complete:

```bash
pnpm exec tsc --noEmit
pnpm build
```

Both commands must complete successfully with no errors. If either command fails, fix the issue and rerun both commands. Do not run unit tests, e2e tests, linting, or any other verification commands unless explicitly requested by the user.

## User-managed runtime and dependencies

- Do not start application or development servers; the user runs the application.

## Component reuse rule (Mandatory)

Component reuse is mandatory.

Before creating any new component:

1. Search the codebase for existing components that already solve the problem.
2. Reuse, compose, or extend existing components whenever possible.
3. Create a new component only if no existing component can reasonably be adapted.
4. Any new component must strictly follow `DESIGN.md` and match the project's existing component architecture, styling conventions, naming, accessibility, and behavior.
5. Never introduce a new visual pattern when an equivalent project pattern already exists.

