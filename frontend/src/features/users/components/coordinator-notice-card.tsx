'use client';

import { ExternalLink, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export interface CoordinatorNoticeCardProps {
  className?: string;
  /** Hành động tuỳ chọn hiển thị dưới liên kết cuối thẻ (VD: tạo kèm đợt xét duyệt). */
  footerAction?: ReactNode;
  targetType: 'program' | 'criteria';
}

export function CoordinatorNoticeCard({
  className,
  footerAction,
  targetType,
}: CoordinatorNoticeCardProps) {
  const isProgram = targetType === 'program';

  return (
    <div
      className={cn(
        'flex flex-1 flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6',
        className,
      )}
    >
      <div>
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="text-accent flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-50">
              <ShieldCheck className="size-4.5" />
            </div>
            <div>
              <h3 className="text-xs font-bold tracking-wider text-slate-800 uppercase sm:text-[13px]">
                Phân quyền Người phụ trách
              </h3>
              <p className="text-[11px] text-slate-500">Quản lý tập trung tại trang riêng</p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-slate-600 uppercase">
            Hệ thống
          </span>
        </div>

        <div className="mt-3.5 space-y-3">
          <p className="text-xs leading-relaxed text-slate-600">
            {isProgram
              ? 'Việc chỉ định và phân quyền Giảng viên / Cán bộ phụ trách chương trình hiện được thực hiện tập trung sau khi hoàn tất tạo chương trình.'
              : 'Việc chỉ định và phân quyền Người phụ trách quản lý hoặc chấm điểm bộ tiêu chí hiện được thực hiện tập trung sau khi hoàn tất tạo bộ tiêu chí.'}
          </p>

          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Quy trình thiết lập:
            </p>
            <ul className="mt-2 space-y-2 text-xs text-slate-600">
              <li className="flex items-start gap-2">
                <span className="text-accent mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold">
                  1
                </span>
                <span>
                  {isProgram
                    ? 'Khai báo thông tin chung và danh sách lớp học'
                    : 'Thiết lập thông tin chung và cấu hình áp dụng ban đầu'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-accent mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold">
                  2
                </span>
                <span>
                  Phân quyền Người phụ trách tại trang{' '}
                  <strong className="font-semibold text-slate-800">Người phụ trách</strong>
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-accent mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold">
                  3
                </span>
                <span>
                  {isProgram
                    ? 'Mở đợt xét tuyển và áp dụng bộ tiêu chí đánh giá'
                    : 'Cấu hình chi tiết danh mục tiêu chí, thang điểm & công thức'}
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-3 border-t border-slate-100 pt-3">
        <Link
          href="/dashboard/coordinators"
          target="_blank"
          rel="noopener noreferrer"
          className="group text-accent hover:text-accent-strong inline-flex items-center gap-1.5 text-xs font-semibold transition-colors"
        >
          <span>Xem trang Quản lý Người phụ trách</span>
          <ExternalLink className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
        {footerAction}
      </div>
    </div>
  );
}
