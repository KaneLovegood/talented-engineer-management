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
