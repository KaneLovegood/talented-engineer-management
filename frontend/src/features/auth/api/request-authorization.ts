import { AxiosError, type InternalAxiosRequestConfig } from "axios";

import {
  assertAuthUser,
  ROLE_CODES,
  type RoleCode,
} from "@/features/auth/types/auth.types";
import { getAuthSessionSnapshot } from "@/stores/auth.store";

type HttpMethod = "DELETE" | "GET" | "PATCH" | "POST" | "PUT";

interface RequestPolicy {
  methods: readonly HttpMethod[];
  path: RegExp;
  roles: readonly RoleCode[];
}

const ALL_ROLES: readonly RoleCode[] = ROLE_CODES;
const CRITERIA_MANAGERS = [
  "MAJOR_HEAD",
  "KSTN_PROGRAM_COORDINATOR",
  "SYSTEM_ADMINISTRATOR",
] as const satisfies readonly RoleCode[];

// This mirrors the backend @Roles contracts for endpoints currently used by the
// frontend. It is a preliminary UX/security gate only; the API remains authoritative.
const REQUEST_POLICIES: readonly RequestPolicy[] = [
  { methods: ["GET"], path: /^\/programs$/, roles: ALL_ROLES },
  {
    methods: ["GET"],
    path: /^\/programs\/creation-options$/,
    roles: ["MAJOR_HEAD", "FACULTY_ADMINISTRATOR", "SYSTEM_ADMINISTRATOR"],
  },
  {
    methods: ["GET"],
    path: /^\/programs\/criteria-profiles(?:\/[^/]+)?$/,
    roles: ALL_ROLES,
  },
  {
    methods: ["POST"],
    path: /^\/programs$/,
    roles: ["MAJOR_HEAD", "SYSTEM_ADMINISTRATOR"],
  },
  {
    methods: ["GET"],
    path: /^\/scoring\/criterion-catalog$/,
    roles: [
      "MAJOR_HEAD",
      "KSTN_PROGRAM_COORDINATOR",
      "FACULTY_ADMINISTRATOR",
      "SYSTEM_ADMINISTRATOR",
    ],
  },
  {
    methods: ["GET"],
    path: /^\/scoring\/(?:rule-sets|system-templates(?:\/[^/]+\/criteria)?|rule-sets\/[^/]+\/versions|versions\/[^/]+\/criteria)$/,
    roles: ALL_ROLES,
  },
  {
    methods: ["GET"],
    path: /^\/scoring\/system-templates\/manage$/,
    roles: ["SYSTEM_ADMINISTRATOR"],
  },
  {
    methods: ["POST"],
    path: /^\/scoring\/system-templates$/,
    roles: ["SYSTEM_ADMINISTRATOR"],
  },
  {
    methods: ["POST"],
    path: /^\/scoring\/(?:rule-sets|rule-sets\/[^/]+\/(?:activate|deactivate|versions)|versions\/[^/]+\/(?:criteria|criteria\/copy|publish))$/,
    roles: CRITERIA_MANAGERS,
  },
  {
    methods: ["PUT"],
    path: /^\/scoring\/criteria\/[^/]+$/,
    roles: CRITERIA_MANAGERS,
  },
  {
    methods: ["DELETE"],
    path: /^\/scoring\/criteria\/[^/]+$/,
    roles: CRITERIA_MANAGERS,
  },
  {
    methods: ["DELETE"],
    path: /^\/scoring\/versions\/[^/]+$/,
    roles: CRITERIA_MANAGERS,
  },
  {
    methods: ["DELETE"],
    path: /^\/scoring\/rule-sets\/[^/]+$/,
    roles: ["MAJOR_HEAD", "SYSTEM_ADMINISTRATOR"],
  },
  {
    methods: ["GET"],
    path: /^\/achievements\/(?:types|my)$/,
    roles: ["STUDENT"],
  },
  {
    methods: ["POST"],
    path: /^\/achievements\/(?:my|my\/[^/]+\/submit|upload-evidence)$/,
    roles: ["STUDENT"],
  },
  {
    methods: ["PUT", "DELETE"],
    path: /^\/achievements\/my\/[^/]+$/,
    roles: ["STUDENT"],
  },
  {
    methods: ["GET"],
    path: /^\/student\/(?:active-cycle|applications\/active)$/,
    roles: ["STUDENT"],
  },
  {
    methods: ["PUT"],
    path: /^\/student\/applications\/active\/draft$/,
    roles: ["STUDENT"],
  },
  {
    methods: ["POST"],
    path: /^\/student\/applications\/active\/submit$/,
    roles: ["STUDENT"],
  },
];

const SESSION_BOOTSTRAP_PATH = "/auth/me";
const PUBLIC_AUTH_PATHS = new Set([
  "/auth/login",
  "/auth/logout",
  "/auth/refresh-token",
  "/auth/register",
  "/auth/forgot-password",
  "/auth/resend-verification",
]);

function requestPath(config: InternalAxiosRequestConfig): string {
  const rawUrl = config.url ?? "";

  try {
    const url = new URL(rawUrl, "http://frontend.local");
    return url.pathname.replace(/^\/api(?=\/)/, "") || "/";
  } catch {
    return rawUrl.split(/[?#]/, 1)[0].replace(/^\/api(?=\/)/, "") || "/";
  }
}

function deny(config: InternalAxiosRequestConfig, message: string): never {
  throw new AxiosError(
    message,
    "FRONTEND_FORBIDDEN",
    config,
    undefined,
    {
      config,
      data: { code: "FRONTEND_FORBIDDEN", message },
      headers: {},
      status: 403,
      statusText: "Forbidden",
    },
  );
}

export function authorizeApiRequest(
  config: InternalAxiosRequestConfig,
): InternalAxiosRequestConfig {
  const path = requestPath(config);

  if (PUBLIC_AUTH_PATHS.has(path) || path === SESSION_BOOTSTRAP_PATH) {
    return config;
  }

  const session = getAuthSessionSnapshot();
  if (session.status !== "authenticated") {
    return deny(config, "An authenticated session is required for this request.");
  }

  try {
    assertAuthUser(session.user);
  } catch {
    return deny(config, "The authenticated identity or database role is invalid.");
  }

  const method = (config.method ?? "GET").toUpperCase() as HttpMethod;
  const policy = REQUEST_POLICIES.find(
    (candidate) => candidate.methods.includes(method) && candidate.path.test(path),
  );

  if (!policy) {
    return deny(config, `No frontend authorization policy permits ${method} ${path}.`);
  }

  const [databaseRole] = session.user.roleCodes;
  if (!policy.roles.includes(databaseRole)) {
    return deny(config, "Your database role does not permit this API operation.");
  }

  return config;
}

export function hasAnyRole(
  roleCodes: readonly RoleCode[],
  allowedRoles: readonly RoleCode[],
): boolean {
  return roleCodes.length === 1 && allowedRoles.includes(roleCodes[0]);
}
