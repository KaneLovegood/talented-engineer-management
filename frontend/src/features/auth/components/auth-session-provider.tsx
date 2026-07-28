"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";

import type { AuthUser } from "../auth.types";
import {
  type AuthSessionSnapshot,
  getApiErrorMessage,
  getAuthSessionSnapshot,
  getCurrentUser,
  subscribeToAuthSession,
} from "../auth-api";

interface AuthSessionContextValue {
  user: AuthUser;
}

const AuthSessionContext = createContext<AuthSessionContextValue | null>(null);

export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<AuthSessionSnapshot>(
    getAuthSessionSnapshot,
  );
  const [initializationError, setInitializationError] = useState<string | null>(
    null,
  );

  useEffect(
    () =>
      subscribeToAuthSession((nextSnapshot) => {
        setSnapshot(nextSnapshot);

        if (nextSnapshot.status === "authenticated") {
          setInitializationError(null);
        }
      }),
    [],
  );

  useEffect(() => {
    if (snapshot.status === "authenticated") {
      return;
    }

    if (snapshot.status === "unauthenticated") {
      router.replace("/?redirect=/dashboard");
      return;
    }

    let isActive = true;

    getCurrentUser().catch((error: unknown) => {
      if (!isActive) {
        return;
      }

      if (getAuthSessionSnapshot().status === "unauthenticated") {
        router.replace("/?redirect=/dashboard");
      } else {
        setInitializationError(getApiErrorMessage(error));
      }
    });

    return () => {
      isActive = false;
    };
  }, [router, snapshot.status]);

  if (snapshot.status !== "authenticated") {
    return (
      <div
        role="status"
        className="flex min-h-dvh items-center justify-center gap-2 bg-[#f7f9fc] text-sm text-[#434651]"
      >
        <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
        {initializationError ?? "Đang kiểm tra phiên đăng nhập"}
      </div>
    );
  }

  return (
    <AuthSessionContext.Provider value={{ user: snapshot.user }}>
      {children}
    </AuthSessionContext.Provider>
  );
}

export function useAuthSession(): AuthSessionContextValue {
  const context = useContext(AuthSessionContext);

  if (!context) {
    throw new Error("useAuthSession must be used inside AuthSessionProvider.");
  }

  return context;
}
