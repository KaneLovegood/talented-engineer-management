import type { ReactNode } from "react";

import { AuthSessionProvider } from "@/features/auth/components/auth-session-provider";
import { DashboardPageShell } from "@/features/dashboard/components/page-shell";
import { DashboardProviders } from "@/features/dashboard/components/dashboard-providers";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardProviders>
      <AuthSessionProvider>
        <DashboardPageShell>{children}</DashboardPageShell>
      </AuthSessionProvider>
    </DashboardProviders>
  );
}
