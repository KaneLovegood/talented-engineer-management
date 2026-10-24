'use client';

import { House, ShieldAlert } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';

export interface AccessDeniedProps {
  title?: string;
  description?: string;
  message?: string;
  backHref?: string;
  backLabel?: string;
}

export function AccessDeniedView({
  title = 'Bạn không có quyền truy cập',
  description,
  message,
  backHref = '/dashboard',
  backLabel = 'Quay lại trang chủ',
}: AccessDeniedProps) {
  const effectiveDescription = description ?? message;

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
      <div className="mx-auto flex min-h-[70vh] max-w-[1440px] items-center justify-center px-4 pt-16 sm:px-6 lg:px-8">
        <div className="w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-red-100/80 bg-red-50 text-red-600">
            <ShieldAlert className="size-7" />
          </div>
          <h2 className="mt-5 text-xl font-bold tracking-tight text-slate-900">{title}</h2>
          {effectiveDescription ? (
            <p className="mt-2 text-sm leading-relaxed text-slate-500">{effectiveDescription}</p>
          ) : null}
          <div className="mt-6 flex justify-center">
            <Link href={backHref}>
              <Button className="bg-accent hover:bg-accent-strong h-10 gap-2 px-5 font-semibold text-white shadow-xs active:scale-[0.98]">
                <House className="size-4" />
                <span>{backLabel}</span>
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
