'use client';

import { LogOut, RefreshCw, ShieldAlert } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { SystemConfig } from '@/features/system-config/types/system-config.types';

interface StudentMaintenanceScreenProps {
  config: Pick<
    SystemConfig,
    'contactEmail' | 'contactPhone' | 'facultyName' | 'shortName' | 'systemName'
  >;
  isChecking?: boolean;
  isLoggingOut?: boolean;
  onLogout?: () => Promise<void> | void;
  onRecheck?: () => void;
}

/**
 * Full-screen maintenance barrier displayed to STUDENT accounts whenever system maintenance mode is enabled.
 */
export function StudentMaintenanceScreen({
  config,
  isChecking = false,
  isLoggingOut = false,
  onLogout,
  onRecheck,
}: StudentMaintenanceScreenProps) {
  const systemTitle = config.shortName?.trim() || config.systemName?.trim() || 'Hệ thống KSTN';
  const contactEmail = config.contactEmail?.trim();
  const contactPhone = config.contactPhone?.trim();

  return (
    <main className="bg-bg grid min-h-dvh place-items-center px-4 py-10">
      <section
        role="status"
        aria-live="polite"
        className="border-line w-full max-w-lg rounded-2xl border bg-white p-7 text-center shadow-sm sm:p-9"
      >
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-rose-50 text-rose-600 ring-8 ring-rose-50/60">
          <ShieldAlert className="size-7" aria-hidden="true" />
        </div>

        <p className="mt-5 text-xs font-semibold tracking-wider text-rose-600 uppercase">
          {systemTitle}
        </p>
        <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
          Hệ thống đang bảo trì
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          Hệ thống hiện đang tạm ngưng truy cập đối với sinh viên để bảo trì kỹ thuật hoặc chuẩn bị
          dữ liệu xét duyệt. Quản trị viên và cán bộ hội đồng vẫn đang làm việc bình thường. Vui
          lòng quay lại sau.
        </p>

        {(contactEmail || contactPhone) && (
          <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            Cần hỗ trợ khẩn cấp? Liên hệ:{' '}
            {contactEmail ? (
              <span className="font-semibold text-slate-800">{contactEmail}</span>
            ) : null}
            {contactEmail && contactPhone ? ' · ' : null}
            {contactPhone ? (
              <span className="font-semibold text-slate-800">{contactPhone}</span>
            ) : null}
          </div>
        )}

        <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
          {onRecheck ? (
            <Button
              type="button"
              disabled={isChecking || isLoggingOut}
              onClick={onRecheck}
              className="bg-accent-strong hover:bg-accent h-10 px-4 text-sm font-medium text-white"
            >
              <RefreshCw
                aria-hidden="true"
                className={`size-4 ${isChecking ? 'animate-spin' : ''}`}
              />
              {isChecking ? 'Đang kiểm tra...' : 'Kiểm tra lại trạng thái'}
            </Button>
          ) : null}

          {onLogout ? (
            <Button
              type="button"
              variant="outline"
              disabled={isLoggingOut}
              onClick={() => {
                void onLogout();
              }}
              className="h-10 px-4 text-sm font-medium"
            >
              <LogOut aria-hidden="true" className="size-4" />
              {isLoggingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}
            </Button>
          ) : null}
        </div>
      </section>
    </main>
  );
}
