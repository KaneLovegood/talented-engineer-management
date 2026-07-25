"use client";

import { LoaderCircle, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

import { getApiErrorMessage, getCurrentUser, logout } from "../auth-api";
import type { AuthUser } from "../auth.types";

export function DashboardSession() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    let isActive = true;

    getCurrentUser()
      .then((currentUser) => {
        if (isActive) {
          setUser(currentUser);
        }
      })
      .catch((requestError: unknown) => {
        if (!isActive) {
          return;
        }

        setError(getApiErrorMessage(requestError));
        router.replace("/?redirect=/dashboard");
      });

    return () => {
      isActive = false;
    };
  }, [router]);

  async function handleLogout() {
    setIsLoggingOut(true);
    setError(null);

    try {
      await logout();
      router.replace("/");
      router.refresh();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
      setIsLoggingOut(false);
    }
  }

  if (!user) {
    return (
      <div
        role="status"
        className="flex min-h-[240px] items-center justify-center gap-2 text-sm text-[#434651]"
      >
        <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
        {error ?? "Đang kiểm tra phiên đăng nhập"}
      </div>
    );
  }

  return (
    <section
      aria-labelledby="welcome-title"
      className="rounded-xl border border-[#c4c6d2] bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.05)] sm:p-8"
    >
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[#395ca5]">
            Phiên xác thực Mock API đang hoạt động
          </p>
          <h1
            id="welcome-title"
            className="mt-2 font-[family-name:var(--font-hanken)] text-2xl font-semibold leading-8 tracking-[-0.02em] text-[#002b6b]"
          >
            Xin chào, {user.name}
          </h1>
          <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-semibold text-[#434651]">Mã số</dt>
              <dd className="mt-1 text-[#191c1e]">{user.institutionalCode}</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#434651]">Email</dt>
              <dd className="mt-1 break-all text-[#191c1e]">{user.email}</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#434651]">Vai trò tạm thời</dt>
              <dd className="mt-1 text-[#191c1e]">
                {user.roleCodes.join(", ")}
              </dd>
            </div>
          </dl>
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={isLoggingOut}
          onClick={handleLogout}
          className="h-10 border-[#1a428a] px-4 text-[#1a428a] hover:bg-[#d9e2ff]"
        >
          {isLoggingOut ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          ) : (
            <LogOut aria-hidden="true" />
          )}
          Đăng xuất
        </Button>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-6 rounded bg-[#ffdad6] px-3 py-2 text-[13px] leading-[18px] text-[#93000a]"
        >
          {error}
        </p>
      ) : null}
    </section>
  );
}
