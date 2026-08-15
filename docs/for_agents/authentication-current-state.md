# Current Authentication Reference

| Topic | Current fact | Source files |
|---|---|---|
| User source | MongoDB `users` collection via Mongoose. | `backend/src/auth/repositories/users.repository.ts` |
| Demo accounts | Four accounts are seeded idempotently when `AUTH_SEED_DEMO_USERS=true`; passwords are bcrypt hashes. | `auth-demo-users.seed.ts` |
| Session store | MongoDB `auth_sessions` collection stores a hash of the active refresh token and expires automatically with a TTL index. | `repositories/auth-sessions.repository.ts`, `schemas/auth-session.schema.ts` |
| Login | `POST /api/auth/login` accepts an institutional code or email and password. | `auth.controller.ts`, `dto/login.dto.ts` |
| Refresh | Every successful refresh rotates both tokens. Browser tabs coordinate through Web Locks, while the session repository treats reuse inside a 15-second concurrency grace window as a race. Reuse outside that window revokes the entire session. | `frontend/src/features/auth/api/auth.api.ts`, `auth.service.ts`, `repositories/auth-sessions.repository.ts` |
| Logout | `POST /api/auth/logout` revokes the MongoDB session and clears cookies. | `auth.service.ts` |
| Protected APIs | `AccessTokenGuard` is global and confirms that the JWT session remains active in MongoDB. | `app.module.ts`, `guards/access-token.guard.ts` |

The frontend response contract remains `{ user }`, with JWTs kept in `httpOnly` cookies. `proxy.ts` performs optimistic page-route checks from the access-token role, and client UI permissions use `user.roleCodes`; NestJS guards remain authoritative. The access JWT keeps its short cryptographic TTL, while its cookie is retained through the refresh-session lifetime so an expired access token does not prevent the client from mounting and refreshing. CSRF protection is not implemented yet.
