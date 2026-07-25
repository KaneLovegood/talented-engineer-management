# Current Authentication Reference

| Topic | Current fact | Source files |
|---|---|---|
| User source | MongoDB `users` collection via Mongoose. | `backend/src/auth/repositories/users.repository.ts` |
| Demo accounts | Four accounts are seeded idempotently when `AUTH_SEED_DEMO_USERS=true`; passwords are bcrypt hashes. | `auth-demo-users.seed.ts` |
| Session store | MongoDB `auth_sessions` collection stores a hash of the active refresh token and expires automatically with a TTL index. | `repositories/auth-sessions.repository.ts`, `schemas/auth-session.schema.ts` |
| Login | `POST /api/auth/login` accepts an institutional code or email and password. | `auth.controller.ts`, `dto/login.dto.ts` |
| Refresh | Every successful refresh rotates both tokens. Reuse of a superseded refresh token revokes the entire session. | `auth.service.ts` |
| Logout | `POST /api/auth/logout` revokes the MongoDB session and clears cookies. | `auth.service.ts` |
| Protected APIs | `AccessTokenGuard` is global and confirms that the JWT session remains active in MongoDB. | `app.module.ts`, `guards/access-token.guard.ts` |

The frontend response contract remains `{ user }`, with JWTs kept in `httpOnly` cookies. RBAC and CSRF protection are not implemented yet.
