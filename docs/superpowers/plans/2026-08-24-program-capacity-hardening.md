# Program Capacity Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep Program reads responsive for the agreed 300-user annual peak without campus-NAT throttling or MongoDB pool exhaustion.

**Architecture:** Authenticate before generating throttle keys, track authenticated traffic by user ID, retain IP/identifier protection for public auth, and make MongoDB pool bounds explicit. A user-run k6 scenario verifies the full stack.

**Tech Stack:** NestJS Throttler 6, Passport JWT, Mongoose/MongoDB, Jest, k6 external runtime.

**Spec:** `docs/superpowers/specs/2026-08-24-program-data-loading-design.md`

## Global Constraints

- Depends on Program Read Models and Program Frontend Pagination.
- Do not disable throttling on Program routes.
- Do not add Redis unless measured results miss the SLO and identify repeated reads as the bottleneck.
- Agents do not start runtime servers; the user executes capacity tests.
- Before each commit, stage only the exact paths listed in that Task's `Files` block.

---

### Task 1: Authenticated throttle tracker

**Files:**
- Create: `backend/src/auth/guards/authenticated-throttler.guard.ts`
- Test: `backend/src/auth/guards/authenticated-throttler.guard.spec.ts`
- Modify: `backend/src/app.module.ts`
- Modify: `backend/src/auth/auth-rate-limit.spec.ts`

**Interfaces:**
- Produces: tracker `user:<userId>` for authenticated requests and `ip:<address>` otherwise

- [ ] **Step 1: Write RED tracker and guard-order tests**

```ts
await expect(guard.tracker({ user: { id: 'staff-1' }, ip: '10.0.0.1' }))
  .resolves.toBe('user:staff-1');
await expect(guard.tracker({ ip: '10.0.0.1' })).resolves.toBe('ip:10.0.0.1');
```

Assert AccessTokenGuard is registered before the authenticated Throttler guard, while public login remains IP-tracked.

- [ ] **Step 2: Run and verify RED**

Run from `backend`: `pnpm test -- authenticated-throttler.guard.spec.ts auth-rate-limit.spec.ts --runInBand`

- [ ] **Step 3: Implement the custom guard**

Extend ThrottlerGuard and override `protected getTracker(req): Promise<string>`. Replace the generic ThrottlerGuard provider and order APP_GUARD registrations as AccessToken, authenticated throttler, then Roles.

- [ ] **Step 4: Run and verify GREEN**

Run the two focused Jest files.

- [ ] **Step 5: Commit**

`git commit -m "fix(auth): rate limit authenticated users independently"`

### Task 2: Explicit MongoDB pool configuration

**Files:**
- Modify: `backend/src/config/environment.ts`
- Modify: `backend/src/database/database.module.ts`
- Modify: `backend/.env.example`
- Test: `backend/src/config/environment.spec.ts`

**Interfaces:**
- Produces: validated `MONGODB_MAX_POOL_SIZE`, `MONGODB_MIN_POOL_SIZE`, `MONGODB_MAX_CONNECTING`

- [ ] **Step 1: Write RED environment tests**

Accept positive integers with `minPoolSize <= maxPoolSize`; reject zero, non-integers, and inverted bounds.

- [ ] **Step 2: Run and verify RED**

Run: `pnpm test -- environment.spec.ts --runInBand`

- [ ] **Step 3: Add validated configuration**

Use conservative defaults `maxPoolSize=100`, `minPoolSize=5`, `maxConnecting=10`; pass them directly to `MongooseModule.forRootAsync`. Capacity results may tune environment values without code changes.

- [ ] **Step 4: Run and verify GREEN**

Run: `pnpm test -- environment.spec.ts --runInBand`

- [ ] **Step 5: Commit**

`git commit -m "perf(database): make mongo pool bounds configurable"`

### Task 3: Peak-load scenario

**Files:**
- Create: `backend/test/load/programs-peak-load.js`
- Create: `docs/reference/programs-peak-load.md`

**Interfaces:**
- Consumes: `BASE_URL`, authenticated staff tokens for each role, and production-like seeded data

- [ ] **Step 1: Write the k6 scenario**

Configure a five-minute ramp to 300 virtual users and a fifteen-minute steady stage. Weight requests 90% across Management list, Overview list, search, page navigation, and detail; weight 10% across authorized create/status mutations against disposable load-test records.

- [ ] **Step 2: Encode thresholds**

```js
thresholds: {
  http_req_failed: ['rate<0.01'],
  http_req_duration: ['p(95)<500', 'p(99)<1000'],
}
```

Use separate authenticated tokens so the scenario exercises user-based throttling rather than one artificial account.

- [ ] **Step 3: Document the user-run command and evidence**

```powershell
$env:BASE_URL='https://production-like.example/api'
k6 run backend/test/load/programs-peak-load.js
```

Record k6 summary, application CPU/memory, MongoDB connection utilization, slow queries, and explain output. The run passes only when every SLO in the spec passes.

- [ ] **Step 4: Run required static verification**

Run from `backend`: `pnpm exec tsc --noEmit`

Run: `pnpm build`

- [ ] **Step 5: Commit**

`git commit -m "test(programs): add annual peak load scenario"`

### Task 4: Evidence-driven tuning gate

**Files:**
- Update: `docs/reference/programs-peak-load.md`

**Interfaces:**
- Produces: recorded PASS against 300-user SLO or a concrete measured blocker

- [ ] **Step 1: Review the user-provided run evidence**

Classify the result as PASS or as one measured blocker: throttle, application CPU, MongoDB pool, query plan, payload, or external infrastructure.

- [ ] **Step 2: Record the result**

Record the unchanged scenario, data volume, role mix, environment, observed percentiles, error rate, resource metrics, and PASS/FAIL decision. A failing run does not authorize a speculative code change; write a separate failure-specific plan naming the exact files and measured correction.

- [ ] **Step 3: Commit the evidence**

`git commit -m "perf(programs): record peak capacity verification"`
