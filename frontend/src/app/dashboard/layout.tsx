import type { ReactNode } from "react";

import { AuthSessionProvider } from "@/features/auth/components/auth-session-provider";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <AuthSessionProvider>{children}</AuthSessionProvider>;
}
