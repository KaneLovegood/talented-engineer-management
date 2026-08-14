import { AxiosHeaders } from "axios";
import type { AxiosError, InternalAxiosRequestConfig } from "axios";
import { afterEach, describe, expect, it } from "vitest";

import { authorizeApiRequest } from "@/features/auth/api/request-authorization";
import type { AuthUser, RoleCode } from "@/features/auth/types/auth.types";
import { useAuthSessionStore } from "@/stores/auth.store";

function user(role: RoleCode): AuthUser {
  return {
    createdAt: null,
    email: "user@iuh.edu.vn",
    facultyCodes: [],
    id: "database-user-id",
    institutionalCode: "database-user",
    majorCodes: [],
    name: "Database User",
    programCodes: [],
    roleCodes: [role],
  };
}

function request(method: string, url: string): InternalAxiosRequestConfig {
  return {
    headers: new AxiosHeaders(),
    method,
    url,
  };
}

afterEach(() => {
  useAuthSessionStore.getState().setUnknown();
});

describe("frontend API authorization", () => {
  it("blocks a student from calling a program-head mutation", () => {
    useAuthSessionStore.getState().setAuthenticated(user("STUDENT"));

    expect(() => authorizeApiRequest(request("POST", "/programs"))).toThrowError(
      expect.objectContaining<Partial<AxiosError>>({
        code: "FRONTEND_FORBIDDEN",
        response: expect.objectContaining({ status: 403 }),
      }),
    );
  });

  it("allows a student to call an own-achievement endpoint", () => {
    useAuthSessionStore.getState().setAuthenticated(user("STUDENT"));
    const config = request("POST", "/achievements/my/student-achievement/submit");

    expect(authorizeApiRequest(config)).toBe(config);
  });

  it("fails closed for an unregistered protected endpoint", () => {
    useAuthSessionStore.getState().setAuthenticated(user("SYSTEM_ADMINISTRATOR"));

    expect(() => authorizeApiRequest(request("GET", "/unregistered"))).toThrow(
      "No frontend authorization policy permits GET /unregistered.",
    );
  });
});
