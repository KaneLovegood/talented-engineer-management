# Shared program UI implementation plan

**Goal:** Preserve the approved create/detail appearance while centralizing reusable UI and colors.

**Architecture:** Extend the existing Base UI Button. Compose small shared primitives in `frontend/src/components/ui`; keep program data, permissions, mutations and routing destinations in the feature.

**Frontend**

- [x] Add Drive button variants and pill shape without changing existing defaults.
- [x] Extract surfaces, attribute cards, icon tiles, breadcrumb navigation and clipboard control; migrate create/detail and edit compositions. Consolidate the three repeated grid/list switches.
- [x] Reuse existing `drive-*` global colors and add tonal hover and on-blue colors for both themes. Remove inline hex colors from the affected views.
- [x] Document component APIs and usage in the shared UI guide, with Storybook examples.
- [x] Run `pnpm install --frozen-lockfile`, `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, and `NEXT_PUBLIC_APP_URL=https://kstn.fit.iuh.edu.vn pnpm build` in `frontend`, matching CI. Inspect desktop/tablet/mobile rendering if the local app is available.

**Backend:** No changes.

**Review focus:** Existing button defaults remain stable; locked fields and permissions remain intact; clipboard failures do not show success; icon controls have accessible names; responsive sizing remains caller-controlled. Preserve the user's dirty worktree; no commits. Pure presentation extraction uses static checks and visual inspection rather than implementation-mirroring tests.

**Verification record:** First full CI gate run passed after fixing import sorting and adding missing braces in the already-dirty create hook/utils (no behavior changes). Lint has existing warnings. Independent review found dark-theme contrast risks; restored white attribute-card surfaces with explicit foreground and added paired primary/tonal theme tokens. Playwright rendered create/detail/shared examples at 390, 768 and 1280px without horizontal overflow; checked grid/list selection, clipboard success/failure and keyboard focus. Final workflow gates are rerun after the contrast fixes.

**Final result:** Format check, lint, typecheck and production build all exited 0 after the final fixes. Lint reports 1978 warnings and zero errors. Browser interaction checks passed. Verification covers Storybook compositions and local production compilation; no live authenticated API workflow or deployment was performed.
