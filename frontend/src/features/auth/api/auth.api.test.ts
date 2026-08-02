import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AuthUser } from "@/features/auth/types/auth.types";

const user: AuthUser = {
  createdAt: null,
  email: "student.demo@iuh.edu.vn",
  facultyCodes: [],
  id: "student-demo",
  institutionalCode: "student.demo",
  majorCodes: [],
  name: "Student Demo",
  programCodes: [],
  roleCodes: ["STUDENT"],
};

function response(
  config: AxiosResponse["config"],
  data: unknown,
): AxiosResponse {
  return {
    config,
    data,
    headers: {},
    status: 200,
    statusText: "OK",
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
});

describe("auth session requests", () => {
  it("deduplicates concurrent current-user requests and reuses fresh data", async () => {
    const auth = await import("./auth.api");
    let requests = 0;
    auth.apiClient.defaults.adapter = async (config) => {
      requests += 1;
      return response(config, user);
    };

    const [first, second] = await Promise.all([
      auth.getCurrentUser(),
      auth.getCurrentUser(),
    ]);
    const third = await auth.getCurrentUser();

    expect(first).toEqual(user);
    expect(second).toEqual(user);
    expect(third).toEqual(user);
    expect(requests).toBe(1);
  });

  it("does not permanently cache a rejected current-user request", async () => {
    const auth = await import("./auth.api");
    let requests = 0;
    auth.apiClient.defaults.adapter = async (config) => {
      requests += 1;

      if (requests === 1) {
        throw new AxiosError("Network unavailable", AxiosError.ERR_NETWORK, config);
      }

      return response(config, user);
    };

    await expect(auth.getCurrentUser()).rejects.toBeInstanceOf(AxiosError);
    await expect(auth.getCurrentUser()).resolves.toEqual(user);
    expect(requests).toBe(2);
  });

  it("does not let a stale current-user response restore state after logout", async () => {
    const auth = await import("./auth.api");
    let resolveCurrentUser: ((value: AxiosResponse) => void) | undefined;
    auth.apiClient.defaults.adapter = (config) => {
      if (config.url === "/auth/logout") {
        return Promise.resolve(response(config, null));
      }

      return new Promise((resolve) => {
        resolveCurrentUser = resolve;
      });
    };

    const pendingCurrentUser = auth.getCurrentUser();
    await auth.logout();
    resolveCurrentUser?.(
      response(
        {
          headers: new AxiosHeaders(),
        },
        user,
      ),
    );
    await pendingCurrentUser;

    expect(auth.getAuthSessionSnapshot().status).toBe("unauthenticated");
  });

  it("does not retry or refresh an HTTP 429 response", async () => {
    const auth = await import("./auth.api");
    let requests = 0;
    auth.apiClient.defaults.adapter = async (config) => {
      requests += 1;
      throw new AxiosError(
        "Too Many Requests",
        "ERR_BAD_REQUEST",
        config,
        undefined,
        {
          config,
          data: { message: "Too Many Requests" },
          headers: { "retry-after": "30" },
          status: 429,
          statusText: "Too Many Requests",
        },
      );
    };

    await expect(auth.getCurrentUser()).rejects.toBeInstanceOf(AxiosError);
    expect(requests).toBe(1);
    expect(auth.getAuthSessionSnapshot().status).toBe("unknown");
  });
});

describe("parseRetryAfterSeconds", () => {
  it("parses seconds and HTTP dates", async () => {
    const { parseRetryAfterSeconds } = await import("./auth.api");
    const now = new Date("2026-07-28T00:00:00.000Z").getTime();

    expect(parseRetryAfterSeconds("15", now)).toBe(15);
    expect(
      parseRetryAfterSeconds("Tue, 28 Jul 2026 00:00:20 GMT", now),
    ).toBe(20);
    expect(parseRetryAfterSeconds("invalid", now)).toBeNull();
  });
});
