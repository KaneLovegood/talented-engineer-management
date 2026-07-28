# Rate limiting and authentication sessions

## Effective policy

The backend uses `@nestjs/throttler` 6.5.0 and keeps one globally registered
`ThrottlerGuard`. The installed guard tracks `req.ip` and generates a hash from:

```text
controller class + route handler + throttler name + tracker
```

The current controllers use one handler per HTTP route, so their counters are
separated by endpoint. The default generator does not add the HTTP method as a
separate dimension.

| Endpoint or scope | Tracker | Limit | Window | Notes |
| --- | --- | ---: | ---: | --- |
| All API handlers | trusted `req.ip` | 100 | 60 seconds | Global default |
| `POST /api/auth/login` | trusted `req.ip` | 20 | 60 seconds | Allows legitimate users behind campus NAT |
| Failed login identifier | HMAC of normalized identifier | 5 failures | 5 minutes | Temporary in-process cooldown; successful login clears it |
| `POST /api/auth/refresh-token` | trusted `req.ip` | 10 | 60 seconds | Separate from login |
| `GET /api/auth/me` | trusted `req.ip` | 100 | 60 seconds | Global default only |
| `POST /api/auth/logout` | trusted `req.ip` | 100 | 60 seconds | Global default only |
| Disabled registration endpoint | trusted `req.ip` | 100 | 60 seconds | Still returns 410 |

Forgot-password, resend-verification, OTP and reset-code endpoints do not exist
in the current implementation. They must receive separate policies when added.

The login policy is layered. The endpoint counter reduces credential spraying
from one client IP, while failed attempts against one normalized identifier are
tracked independently. Raw email addresses and student IDs are not stored in
the failure-counter keys.

## Proxy trust

Development defaults to `TRUST_PROXY=loopback` because the browser reaches the
API through the local Next.js rewrite. Only forwarding data received from a
loopback peer is authoritative.

Production defaults to `TRUST_PROXY=false`. Do not change it until the exact
production proxy boundary is known and direct client access to NestJS is
prevented. The application intentionally rejects unrestricted `true` and
unknown values. If production uses a proxy outside loopback, extend the
validated configuration with its exact address range or hop topology before
enabling forwarded client IPs.

## Storage and deployment topology

Both `@nestjs/throttler` and the failed-identifier tracker currently use
in-memory storage. This matches the repository's documented local and
single-process startup flow:

- counters reset when the NestJS process restarts;
- limits are enforced per backend instance;
- the current implementation must not be described as a global limit across
  multiple backend replicas.

Before running more than one backend instance, provide a shared
`ThrottlerStorage` backed by the deployment's existing Redis service and move
the failed-identifier buckets to the same shared infrastructure. Namespace
keys by application and environment and define explicit fail-open/fail-closed
behavior for Redis outages.

## Frontend session behavior

`AuthSessionProvider` is mounted once in the dashboard layout. It provides the
session to all dashboard pages and uses these rules:

- concurrent `/auth/me` calls share one in-flight promise;
- a successful session lookup is reused for five minutes;
- login and token refresh update the cache;
- logout and invalid refresh sessions invalidate it;
- a revision prevents an older `/auth/me` response from restoring a logged-out
  session;
- concurrent 401 responses in one tab share one refresh promise;
- browser tabs coordinate rotating refresh tokens with a short-lived
  local-storage lease and exchange state through `BroadcastChannel`, with
  storage events as a fallback;
- no access or refresh token is stored in browser storage;
- HTTP 429 is not refreshed, retried, or treated as logout, and `Retry-After`
  is shown when available.

