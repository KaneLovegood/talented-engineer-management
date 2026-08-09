# Access Control & Data Isolation Guidelines (For AI Agents)

When generating or reviewing backend code (NestJS) for the KSTN system, you **MUST** strictly adhere to the following 3-layer authorization design.

---

## 1. Core Architecture (The 3-Layer Model)

Every incoming request must pass through three independent layers of access control:
1. **Layer 1 (Authentication):** Verifies the JWT. (Handled globally by `JwtAuthGuard`).
2. **Layer 2 (Roles - RBAC):** Checks if the user's role is allowed to access the endpoint. Returns `403 Forbidden` if denied.
3. **Layer 3 (Data Scope/Ownership - ABAC):** Verifies if the targeted record belongs to the user's assigned scope (faculty, major, program, or personal student record). Returns `404 Not Found` if denied.

---

## 2. Layer 2 Rules: Strict Use of `@Roles()` Decorator

- **NEVER** expose an endpoint in a `@Controller()` without attaching a `@Roles(...)` decorator unless the endpoint is explicitly public.
- For endpoints accessible by all authenticated users, pass all valid roles (`@Roles(...ROLE_CODES)`) or explicitly define the permitted roles.
- **EXCEPTION:** Use `@Public()` only for public guest endpoints (e.g., login, public configuration queries).

```typescript
// ❌ BAD: No roles defined, any authenticated user can call this endpoint
@Get('rule-sets')
listRuleSets() { ... }

// ✅ GOOD: Explicitly defines permitted roles
@Get('rule-sets')
@Roles('SYSTEM_ADMINISTRATOR', 'MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR')
listRuleSets(@CurrentUser() user: AuthUser) { ... }
```

### Special Write Restrictions for `SYSTEM_ADMINISTRATOR`

By business logic design: **System Administrators are not business managers and must not modify business data.**
- `SYSTEM_ADMINISTRATOR` **MAY** be included in `@Roles()` for `GET` (Read) endpoints to facilitate system-wide monitoring.
- `SYSTEM_ADMINISTRATOR` **MUST NOT** be included in `@Roles()` for write endpoints (`POST`, `PUT`, `PATCH`, `DELETE`) of business modules (such as criteria creation, scoring version publishing, application approval, and achievement modifications). 
- If a generated PR/code block allows Admin write operations on these modules, flag it as a violation and request the removal of `SYSTEM_ADMINISTRATOR` from the decorator.

---

## 3. Layer 3 Rules: Database-level Scoping & 404 Errors

### 3.1. DB-Level Queries (No In-Memory Scoping)

When fetching lists or individual records, you **MUST NOT** load all records into memory and filter them using JS array methods. The scope conditions must be injected directly into the database query (e.g., Prisma or Mongoose filters) using the user's JWT context (`facultyCodes`, `majorCodes`, `programCodes`, or `sub` for student ID).

```typescript
// ❌ BAD: Loading record first and validating scope in RAM
const application = await this.prisma.application.findUnique({ where: { id } });
if (!user.programCodes.includes(application.programCode)) {
    throw new NotFoundException();
}

// ✅ GOOD: Scoping is enforced directly in the Database query
const application = await this.prisma.application.findFirst({
    where: {
        id: id,
        programCode: { in: user.programCodes } // Scope filter enforced in DB query
    }
});
if (!application) {
    throw new NotFoundException('Application not found');
}
```

### 3.2. Mandatory `404 Not Found` for Scope Violations

- If a user tries to read, update, or delete a record that exists in the database but lies **outside their scope of authority** (e.g., a student trying to access another student's application, or a major head trying to access a profile from another department), you **MUST** throw `NotFoundException` (404) rather than `ForbiddenException` (403).
- Returning `404` prevents ID enumeration attacks and does not leak whether a resource exists or not.

---

## 4. Role Code Mapping Reference

When configuring `@Roles()`, use the string literals defined in `auth.types.ts`:
- `STUDENT`: The applicant.
- `KSTN_PROGRAM_COORDINATOR`: Program coordinator responsible for daily operations of KSTN programs.
- `MAJOR_HEAD`: Major head/department head with final business decision-making power.
- `FACULTY_ADMINISTRATOR` / `FACULTY_LEADERSHIP_REPRESENTATIVE`: Faculty level admins and leaders.
- `SYSTEM_ADMINISTRATOR`: IT System administrator.

Prefer using the scope array variables (`facultyCodes`, `majorCodes`, `programCodes`) attached directly to the `AuthUser` payload to build DB query clauses.
