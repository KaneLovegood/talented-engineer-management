"use client";

import type { ReactNode } from "react";

import { DashboardSession } from "@/features/auth/components/dashboard-session";

import { DashboardHeader } from "./header";
import { DashboardSidebar } from "./sidebar";

type DashboardPageShellProps = {
  children: ReactNode;
};

export function DashboardPageShell({ children }: DashboardPageShellProps) {
  return (
    <DashboardSession>
      {({ user, isLoggingOut, logout }) => (
        <div className="dashboard-page-shell">
          <DashboardHeader userName={user.name} />
          <DashboardSidebar isLoggingOut={isLoggingOut} onLogout={logout} />
          {children}
        </div>
      )}
    </DashboardSession>
  );
}
