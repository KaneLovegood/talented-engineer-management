import type { ReactNode } from "react";
import { Toaster } from "sonner";

import { DashboardPageShell } from "@/components/dashboard/page-shell";
import { DashboardProviders } from "@/components/providers/dashboard-providers";
import { AuthSessionProvider } from "@/features/auth/components/auth-session-provider";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardProviders>
      <AuthSessionProvider>
        <DashboardPageShell>{children}</DashboardPageShell>
        <Toaster richColors position="top-right" />
      </AuthSessionProvider>
    </DashboardProviders>
  );
}
