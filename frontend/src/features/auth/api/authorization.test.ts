import { describe, expect, it } from "vitest";

import { canAccessDashboardPath } from "@/features/auth/authorization";

describe("dashboard page authorization", () => {
  it("allows only students to open the achievements page", () => {
    expect(canAccessDashboardPath(["STUDENT"], "/dashboard/achievements")).toBe(
      true,
    );
    expect(
      canAccessDashboardPath(["MAJOR_HEAD"], "/dashboard/achievements"),
    ).toBe(false);
  });

  it("protects program creation more narrowly than the program list", () => {
    expect(
      canAccessDashboardPath(["FACULTY_ADMINISTRATOR"], "/dashboard/programs"),
    ).toBe(true);
    expect(
      canAccessDashboardPath(
        ["FACULTY_ADMINISTRATOR"],
        "/dashboard/programs/new",
      ),
    ).toBe(false);
  });

  it("fails closed for an unregistered dashboard page", () => {
    expect(
      canAccessDashboardPath(
        ["SYSTEM_ADMINISTRATOR"],
        "/dashboard/unregistered",
      ),
    ).toBe(false);
  });
});
