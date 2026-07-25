import { DashboardSession } from "@/features/auth/components/dashboard-session";

export default function DashboardPage() {
  return (
    <main className="min-h-dvh bg-[#f7f9fc] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1440px]">
        <DashboardSession />
      </div>
    </main>
  );
}
