<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Frontend design rules

`DESIGN.md` and `docs/google-drive-material3-ui-guide.md` are the normative design system and engineering playbook for this frontend, not optional reference material.

- Read `DESIGN.md` and `docs/google-drive-material3-ui-guide.md` before creating or changing any frontend UI.
- Follow its design tokens and implementation rules for colors, typography, spacing, radii, layout, elevation, responsive behavior, and component states.
- Reuse existing components and tokens where practical; do not introduce unexplained visual exceptions or duplicate design values.
- Treat accessibility, keyboard focus, readable contrast, and functional states as mandatory requirements.
- Verify UI changes at desktop, tablet, and mobile widths before considering the work complete.

## Component reuse rule (Mandatory)

Component reuse is mandatory.

Before creating any new component:

1. Searching for existing components that already solve the problem.
2. Reuse, compose, or extend existing components whenever possible.
3. Create a new component only if no existing component can reasonably be adapted.
4. Any new component must strictly follow `DESIGN.md` and match the project's existing component architecture, styling conventions, naming, accessibility, and behavior.
5. Never introduce a new visual pattern when an equivalent project pattern already exists.
