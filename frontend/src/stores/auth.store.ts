"use client";

import { create } from "zustand";

import type { AuthUser } from "@/features/auth/types/auth.types";

export type AuthSessionSnapshot =
  | { status: "authenticated"; user: AuthUser }
  | { status: "unauthenticated"; user: null }
  | { status: "unknown"; user: null };

interface AuthSessionState {
  cachedAt: number;
  revision: number;
  status: AuthSessionSnapshot["status"];
  user: AuthUser | null;
  setAuthenticated: (user: AuthUser) => void;
  setUnauthenticated: () => void;
  setUnknown: () => void;
}

export const useAuthSessionStore = create<AuthSessionState>()((set) => ({
  cachedAt: 0,
  revision: 0,
  status: "unknown",
  user: null,
  setAuthenticated: (user) =>
    set((state) => ({
      cachedAt: Date.now(),
      revision: state.revision + 1,
      status: "authenticated",
      user,
    })),
  setUnauthenticated: () =>
    set((state) => ({
      cachedAt: Date.now(),
      revision: state.revision + 1,
      status: "unauthenticated",
      user: null,
    })),
  setUnknown: () =>
    set((state) => ({
      cachedAt: 0,
      revision: state.revision + 1,
      status: "unknown",
      user: null,
    })),
}));

export function getAuthSessionSnapshot(): AuthSessionSnapshot {
  const { status, user } = useAuthSessionStore.getState();

  if (status === "authenticated" && user) {
    return { status, user };
  }

  return status === "unauthenticated"
    ? { status, user: null }
    : { status: "unknown", user: null };
}

export function subscribeToAuthSession(
  listener: (snapshot: AuthSessionSnapshot) => void,
): () => void {
  return useAuthSessionStore.subscribe(() => {
    listener(getAuthSessionSnapshot());
  });
}
