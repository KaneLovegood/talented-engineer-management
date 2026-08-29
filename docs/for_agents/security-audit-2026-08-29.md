# Security & Critical-Bug Audit — Agent Handoff

- Date: 2026-08-29
- Branch: `fix/debugging` @ `7d3810b`
- Scope: `backend/` (NestJS), `frontend/` (Next.js), `worker/` (Python)
- Method: static source review only. No dynamic exploitation performed. Findings marked
  `NEEDS-DYNAMIC-CHECK` where runtime confirmation is recommended before/after fixing.

This file is machine-oriented: exact locations, root cause, blast radius, remediation, and
a verification step per finding. Fix in the priority order in §3.

---

## 1. Findings

### F1 — `PermissionsGuard` is implemented but never registered (HIGH, broken authz layer)

- Root cause:
  - `backend/src/auth/guards/permissions.guard.ts` defines `PermissionsGuard` (checks
    `RolePermission.permissionCode` + `scope` ALL/FACULTY/MAJOR/OWN).
  - `backend/src/app.module.ts:51-65` registers only `ThrottlerGuard`, `AccessTokenGuard`,
    `RolesGuard` as `APP_GUARD`. `PermissionsGuard` is absent.
  - `grep -rn "PermissionsGuard" backend/src` → only the definition file. No
    `@UseGuards(PermissionsGuard)` anywhere; not exported/registered by any module.
- Consequence:
  - `@RequirePermission(...)` on `backend/src/users/users.controller.ts` and
    `backend/src/achievements/achievements.controller.ts` are silent no-ops.
  - DB-configured per-role permission matrix (`role_permissions` collection) is not enforced
    on any request path. Scope constraints (`scopeRequired`) are never evaluated.
  - `database/talented-engineer-management/role_permissions.bson` is 0 bytes — collection
    is empty in the seed dump, so even after wiring the guard, non-admin permission-gated
    routes would 403 until seeded.
- Mitigation already present: global `RolesGuard` still enforces coarse `@Roles`; services
  carry their own role asserts (`assertStudent`, `assertSystemAdministrator`,
  `assertCriteriaManager`, `ownerMajorHeadId` checks in `scoring.service.ts`). This is NOT
  an immediate cross-role privilege escalation, but the entire permission+scope tier is
  inert.
- Remediation:
  1. Register `PermissionsGuard` as `APP_GUARD` in `app.module.ts` AFTER `AccessTokenGuard`
     (needs `request.user`) and after `RolesGuard`. It already injects
     `RolePermissionModel`, so `AuthModule` must export that model or the guard must be
     provided where the model is available (it is `MongooseModule.forFeature`'d in
     `AuthModule` — export it or move guard registration into `AuthModule`).
  2. Note `PermissionsGuard` never reads `scopeField` from body/param — decide and
     implement resource-scope resolution, or drop `scopeRequired` from decorators.
  3. Add a migration seeding `role_permissions` for every role in `ROLE_CODES`.
- Verify: e2e — authenticate as a role whose `role_permissions` lacks `ACHIEVEMENT_DELETE`,
  call `DELETE /api/achievements/my/:id` → expect 403. Before fix it returns 2xx/404.

### F2 — No CSRF protection; production cookies are `SameSite=None` (HIGH)

- Root cause:
  - `backend/src/auth/auth.service.ts:314-322` — `sameSite: isProduction ? 'none' : 'lax'`,
    auth is cookie-only (`access_token`, httpOnly).
  - `backend/src/auth/guards/access-token.guard.ts:36` reads the cookie from the `Cookie`
    header. No CSRF token, no `Origin`/`Referer` check, no custom-header requirement.
  - `grep -rniE "csrf|csurf" backend/src` → nothing.
  - `backend/src/main.ts` does not disable body parsing → NestJS parses
    `application/x-www-form-urlencoded` and `text/plain` (CORS "simple" content types, no
    preflight).
- Consequence (production only): attacker page auto-submits a cross-site form; browser
  attaches `access_token` (SameSite=None) → authenticated state change executes. CORS does
  not block the request from being sent for simple requests, only blocks response reads.
  Exploitable surface: POST endpoints needing no JSON body or accepting form/text bodies,
  e.g. `POST /api/achievements/my/:id/submit`, `POST /api/auth/logout`, `POST /api/auth/login`
  (login CSRF). DELETE/PUT are preflighted and blocked by CORS (ACAO = single origin).
- Remediation (pick one, prefer earlier):
  1. Double-submit CSRF token, or require a custom header (e.g. `X-Requested-With`) on all
     non-GET routes enforced in a global guard; frontend `apiClient` already funnels all
     calls through axios so adding a header is a one-liner in `frontend/src/features/auth/api/auth.api.ts`.
  2. Same-site deployment + `SameSite=Lax`.
  3. Global `Origin` allowlist check (`=== FRONTEND_URL`) for non-GET/HEAD.
  4. `NestFactory.create(AppModule, { bodyParser: false })` then enable only `json()`.
- Verify: from a different origin, `fetch('/api/auth/logout', {method:'POST', credentials:'include'})`
  with `Content-Type: text/plain` → after fix should 403.

### F3 — Dead endpoints: missing `@Roles` → `RolesGuard` hard-403 (MEDIUM, functional regression)

- Root cause: `backend/src/auth/guards/roles.guard.ts:32-34` throws
  `ForbiddenException('API này chưa khai báo chính sách vai trò.')` for any non-`@Public`
  route without `@Roles`. These routes have only `@RequirePermission` (also inert per F1):
  - `backend/src/users/users.controller.ts`
    - `GET /api/users/creation-options` (line ~44, no decorator at all)
    - `GET /api/users/coordinators` (line ~49)
    - `POST /api/users/coordinators` (line ~55)
    - `PUT /api/users/coordinators/:id/delegation` (line ~61)
    - `DELETE /api/users/coordinators/:id/delegation` (line ~71)
  - `backend/src/achievements/achievement-evidence.controller.ts` — entire controller
    (`GET /api/achievement-evidence/:fileId/download`, `DELETE /api/achievement-evidence/:fileId`).
- This is fail-closed (not a vuln) but breaks evidence download/delete and coordinator
  management. `AchievementsService.getEvidenceDownload` (`achievements.service.ts:1012-1062`)
  has correct authorization logic that is currently unreachable.
- Remediation: add appropriate `@Roles(...)` per route. Suggested:
  - `achievement-evidence.*`: `STUDENT, MAJOR_HEAD, KSTN_PROGRAM_COORDINATOR, SYSTEM_ADMINISTRATOR`
    (service already differentiates access).
  - `users/coordinators*`: `MAJOR_HEAD` (+ `SYSTEM_ADMINISTRATOR` if intended).
  - `users/creation-options`: `SYSTEM_ADMINISTRATOR`.
- Verify: smoke test hitting each route with a valid role → expect non-403.

### F4 — Static, guessable worker API secret; no length validation (MEDIUM)

- Locations:
  - `worker/src/adapters/http_gateway.py:33` —
    `os.getenv("EXTRACTION_WORKER_SECRET", "dev-worker-secret")` (in-code default).
  - `worker/.env.example` ships `EXTRACTION_WORKER_SECRET=dev-worker-secret` (real value,
    not a placeholder — contrast with `backend/.env.example` which uses a placeholder).
  - `backend/src/config/environment.ts:79` — no min-length check (JWT secrets get `>= 32`
    via `jwtSecret()`, this one does not).
  - `backend/src/extraction/extraction-worker.controller.ts:28-30` — `@Public()`, only the
    `X-Extraction-Worker-Key` header (constant-time compared in
    `guards/extraction-worker.guard.ts`).
- Consequence: `/api/internal/extraction-worker/*` can acquire jobs, **download original
  student evidence documents (PII)** via `POST :jobId/source`, and write arbitrary
  extraction/classification results. Backend fails closed if the secret is unset (good),
  but an operator matching the worker example yields a guessable secret. Lease is properly
  enforced for `source`/`heartbeat`/`complete`/`fail` (workerId + leaseToken + PROCESSING +
  `leasedUntil > now`), so the only real weakness is the secret value/default.
- Remediation:
  1. Remove the `"dev-worker-secret"` default in `http_gateway.py` (fail hard on missing env).
  2. Replace the value in `worker/.env.example` with a placeholder.
  3. Enforce `length >= 32` in `environment.ts` even though optional.
  4. Infra: restrict `internal/*` to private network / mTLS.
- Verify: start backend without `EXTRACTION_WORKER_SECRET` → worker calls 401; with a
  <32-char value → boot should fail after fix.

### F5 — Swagger UI exposed in all environments (LOW-MEDIUM, info disclosure)

- `backend/src/main.ts:37-61` — `SwaggerModule.setup('api/docs', ...)` called
  unconditionally; mounted on Express, bypasses Nest guards. `GET /api/docs` + OpenAPI JSON
  are unauthenticated in production, disclosing full API surface incl. internal worker
  endpoints and DTO shapes.
- Remediation: guard with `if (configService.get('NODE_ENV') !== 'production')`, or put
  behind basic-auth / IP allowlist.
- Verify: `curl -s $BASE/api/docs-json` in production build → after fix 404.

### F6 — CSP disabled globally; no `nosniff` on file downloads (LOW)

- `backend/src/main.ts:19-23` — `helmet({ contentSecurityPolicy: false })`.
- `backend/src/achievements/attachments.controller.ts:69-74` and
  `achievement-evidence.controller.ts:24-29` set only `Content-Type` +
  `Content-Disposition` (attachments use `inline`); no `X-Content-Type-Options: nosniff`.
- Upload type is constrained by magic-byte sniffing (PDF/PNG/JPEG only,
  `achievements.service.ts:1509-1531`), so stored-XSS risk is low; treat as defense-in-depth.
- Remediation: enable a minimal CSP (`default-src 'none'` for API; separate policy for the
  docs route if kept), add `nosniff`, prefer `Content-Disposition: attachment`.

### F7 — In-memory rate limiting/lockout; `TRUST_PROXY` default `false` (LOW)

- `backend/src/app.module.ts:34-39` (ThrottlerModule, default in-memory store),
  `backend/src/auth/login-attempts.service.ts:15` (in-process `Map`),
  `backend/src/config/environment.ts:45-49` (`TRUST_PROXY` defaults to `false` outside dev).
- Behind a reverse proxy without `trust proxy`, `req.ip` = proxy IP → all clients share one
  throttle bucket (`loginIp` 20/min, global 100/min) → single-IP global DoS / login lockout.
  Multi-instance: per-pod throttle + lockout state.
- Per-identifier lockout (HMAC-keyed) is unaffected.
- Remediation: shared Redis store for throttler + login-attempts; document/validate
  `TRUST_PROXY=loopback` when fronted by a loopback reverse proxy.

### F8 — Hardcoded `'FIT'` faculty fallback (LOW, authz consistency)

- `backend/src/programs/programs.service.ts` — `getCreationOptions` and `createProgram`:
  `!isSystemAdministrator && (!user.facultyCodes || length === 0) ? ['FIT'] : user.facultyCodes`
  (same pattern for `majorCodes`).
- A misconfigured non-admin (empty `facultyCodes`) is silently scoped to faculty `FIT`
  instead of denied. `buildScopeFilter` (list read path) correctly uses a `'__NONE__'`
  sentinel — inconsistent.
- Remediation: remove the `'FIT'` fallback; deny when scope arrays are empty.

### F9 — `.gitignore` bare `database` entry also ignores `backend/src/database/` (LOW, footgun)

- Last lines of `.gitignore` contain `database` (no slash) → matches any path component
  named `database`. Already-tracked files under `backend/src/database/` stay tracked, but
  new files there (e.g. a new migration) are silently ignored.
- Remediation: change to `/database/`.

### F10 — Unconditional `dns.setServers([...])` (LOW, reliability/privacy)

- `backend/src/main.ts:10` — `dns.setServers(['8.8.8.8', '1.1.1.1'])` forces all Node DNS
  through public resolvers; breaks internal DNS (MongoDB SRV, service mesh) and leaks
  internal hostnames externally.
- Remediation: remove, or gate behind an optional env var.

---

## 2. Verified-OK (do not "fix")

- JWT: `aud`/`iss`/`authVersion`/`jwtid`, `sessionId` bound + per-request session-active
  check (`auth.service.ts:199-231`, `authenticateAccessToken`).
- Refresh rotation with reuse / concurrent-refresh detection
  (`auth-sessions.repository.ts` `rotate()`, `ConcurrentRefreshException`).
- Login user-enumeration defense via `DUMMY_PASSWORD_HASH` constant-time compare
  (`auth.service.ts:55-66`).
- bcrypt cost 12 (`demo-users.data.ts:4`).
- File type via magic bytes, client `mimetype` ignored (`achievements.service.ts:1509`).
- Storage keys are `uuidv7()` + `basename(originalname)` → no path traversal
  (`achievements.service.ts:288-336`).
- Ownership scoping in services: attachments (`uploadedByUserId: user.id`), extraction jobs
  (`extraction-jobs.service.ts:186` `{ _id, ownerId }`), AI intake store
  (`mongoose-ai-intake.store.ts` `{ _id, ownerId }`), evidence download
  (`achievements.service.ts:1024-1049`).
- Scoring authorization is thorough: `canManageRuleSet` / `isRuleSetManageableByUser` /
  `resolveAccessScope` / `requireOwnedRuleSet` (`scoring.service.ts:2067-2171`), covered by
  `*.program-authorization.spec.ts`.
- Global `ValidationPipe`: `whitelist` + `forbidNonWhitelisted` + `transform`
  (`main.ts:28-34`).
- Worker secret compared with `timingSafeEqual` after length check
  (`guards/extraction-worker.guard.ts`).
- User-search regex is escaped before `new RegExp` (`users.service.ts:78`).
- `LoginDto` enforces `IsString` → no NoSQL operator injection via `identifier`
  (`auth/dto/login.dto.ts`); `findByIdentifier` normalizes to string
  (`users.repository.ts:20-33`).
- Frontend: no `dangerouslySetInnerHTML` / `eval` / `innerHTML` in `frontend/src`.
- `.env` files are gitignored and untracked; only `*.env.example` is tracked.
- DB dump under `database/` is gitignored and untracked.

---

## 3. Fix priority

1. F2 (CSRF) + F1 (PermissionsGuard) — block any production deploy.
2. F3 — restore dead endpoints (immediate functional breakage).
3. F4, F5 — pre-production.
4. F6–F10 — cleanup, next sprint.

---

## 4. Repro/inspection commands

```bash
# F1
grep -rn "PermissionsGuard" backend/src            # only the definition file
grep -rn "APP_GUARD" backend/src/app.module.ts

# F2
grep -rniE "csrf|csurf|x-requested-with" backend/src

# F3
grep -rnE "@Roles\(|@Public\(\)|@RequirePermission|@Controller\(" backend/src --include="*.controller.ts"

# F4
grep -n "EXTRACTION_WORKER_SECRET" worker/src/adapters/http_gateway.py worker/.env.example backend/src/config/environment.ts

# F9
git check-ignore -v backend/src/database/  ;  tail -5 .gitignore
```
