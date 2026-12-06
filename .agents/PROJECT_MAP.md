# KSTN Project Map

This file is a compact orientation and navigation index for agents. It is not a substitute for current source code, tests, or scoped `AGENTS.md` rules. Read it at session start; follow only the paths relevant to the task.

## Purpose and shape

KSTN (Kỹ sư Tài năng) manages the university's talented-engineer program: student achievements and applications, admission cycles, review and scoring, program/class assignment, enrollment, and notifications.

- `frontend/`: Next.js student, reviewer, coordinator, and administration interfaces; default local URL `http://localhost:4000`.
- `backend/`: NestJS REST API; global route prefix `/api`, default local URL `http://localhost:3000`.
- Persistence and external integrations are configured by environment variables. Check the relevant module and config before assuming deployment details.

## Where to start

| Task area                             | Frontend starting points                                                        | Backend starting points                                                             |
| ------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| App routing and shared UI             | `frontend/src/app/`, `frontend/src/features/`                                   | `backend/src/main.ts`, `backend/src/app.module.ts`                                  |
| Student achievements and applications | `frontend/src/features/achievements/`, `frontend/src/features/applications/`    | `backend/src/achievements/`                                                         |
| Admission cycles                      | `frontend/src/features/admission-cycles/`                                       | `backend/src/cycles/`                                                               |
| Programs, classes, enrollment         | `frontend/src/features/programs/`                                               | `backend/src/programs/`, `backend/src/program-classes/`, `backend/src/enrollments/` |
| Review and scoring                    | `frontend/src/features/scoring/`, `frontend/src/features/reviewer-assignments/` | `backend/src/scoring/`                                                              |
| Identity and access                   | `frontend/src/features/auth/`, `frontend/src/features/roles/`                   | `backend/src/auth/`, `backend/src/roles/`, `backend/src/users/`                     |
| Notifications and system settings     | `frontend/src/features/notifications/`, `frontend/src/features/system-config/`  | `backend/src/notifications/`, `backend/src/system-config/`                          |
| Companion panel: calendar, notes, tasks, contacts | `frontend/src/features/companion-panel/`                                       | `backend/src/user-workspace/`                                                       |

These are search starting points, not guaranteed one-to-one module boundaries. Search routes, API clients, DTOs, and call sites before changing a flow.

## Cross-cutting constraints

- Backend modules are wired in `backend/src/app.module.ts`. Global guards are registered there: throttling, access token, CSRF, roles, and permissions. Check route metadata and guard behavior before changing access control.
- `backend/src/main.ts` sets `/api`, Helmet, credentialed CORS from `FRONTEND_URL`, global validation (`whitelist` and `forbidNonWhitelisted`), and the domain exception filter. Keep client DTOs and backend validation contracts aligned.
- Application, cycle, scoring, reviewer, and enrollment behavior has domain state transitions and permissions. Trace the existing service, persistence model, and tests before editing a transition or adding a parallel helper.
- Frontend rules, design requirements, and engineering lessons are scoped in `frontend/AGENTS.md`, `frontend/DESIGN.md`, and `docs/google-drive-material3-ui-guide.md`; read those before frontend work. Look for existing shared components, hooks, API clients, policy helpers, and types before introducing replacements.
- Do not infer business rules from labels alone. Confirm them in current services, DTOs, tests, and scoped instructions. If sources disagree, report the conflict and identify the source of truth before changing behavior.

## Efficient task workflow

1. Read applicable `AGENTS.md` files and this map before reasoning about code changes.
2. Search for the task's domain terms, route/API, types, and UI labels with `rg`. Trace only the relevant UI → API → service → persistence path.
3. Find existing helpers, components, endpoints, types, call sites, and tests before creating or duplicating functionality.
4. Read only the directly relevant files and their contracts. Update this map only for stable project-wide discoveries that improve navigation.
5. Preserve pre-existing worktree changes and do not commit unless asked. Do not run tests, checks (lint/typecheck/format), or builds after coding unless explicitly requested by the user (CI/CD triggers automatically on commit/push).

## Achievement warehouse and criterion declarations

- `backend/src/achievements/achievement-warehouse.controller.ts`: student warehouse listing, quota summary, membership changes; `services/achievement-warehouse.service.ts` serializes the 20-item limit using the shared student transaction lock.
- `backend/src/achievements/criterion-declarations.controller.ts`: current cycle criterion form, read-only compatibility and isolated declaration creation. `services/criterion-declaration.service.ts` authorizes cycle/source/file ownership; `lib/criterion-achievement-compatibility.ts` owns field projection and shape validation.
- `inWarehouse` defaults to true for legacy records; `declarationCycleId`, `declarationCriterionCode` and `declarationInputSchema` preserve declaration context. Warehouse removal does not destroy submitted references. Frontend API contracts and revision handling: `docs/handoffs/2026-10-29-achievement-warehouse-frontend.md`.

## Verification entry points

- Chat: `backend/src/chat/` owns participant-only history, idempotent sends, enrollment/coordinator scope and SSE; `frontend/src/features/chat/` integrates the header and companion drawer. Contract and local integration checks: `docs/handoffs/2026-11-17-realtime-chat.md`.

- Personal workspace: `/api/user-workspace` is available to every authenticated role; each personal resource is scoped to the current user. Calendar merges cycle milestones and personal events; contacts merges an allowlisted staff directory and personal contacts. Source contracts and frontend handoff: `docs/handoffs/2026-11-16-companion-panel-backend.md`. Personal tasks, notes, events, and contacts are embedded per user in `user_workspaces` with atomic array-length quota enforcement.

- Shared Drive UI: `frontend/src/components/ui/README.md` documents Button variants, surfaces, metadata tiles, breadcrumb, copy and view-mode controls; `frontend/src/stories/DriveComponents.stories.tsx` provides interactive examples. Color values live in `frontend/src/app/globals.css`.

- CI commands and working directories: `.github/workflows/ci-cd.yaml`.
- Data backup/restore (MongoDB, MinIO, uploads, deploy `.env`): `deploy/backup/` (`kstn-backup` image, `backup`/`backup-restore` compose services, pre-deploy backup step in CI). Design and runbook: `deploy/backup/README.md`.
- Backend tests: colocated `*.spec.ts`; run the backend workflow gates from `backend/`.
- Frontend tests: locate relevant `*.test.ts`/`*.test.tsx`; run the frontend workflow gates from `frontend/`.
- Root setup and local run instructions: `README.md`.
