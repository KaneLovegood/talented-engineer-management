'use client';

import { CheckCircle2, Globe, Lock, ShieldCheck, UserCheck, Users, X } from 'lucide-react';
import React from 'react';

export interface ScoringRuleSetShareHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ScoringRuleSetShareHelpModal({
  isOpen,
  onClose,
}: ScoringRuleSetShareHelpModalProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-help-modal-title"
      className="backdrop-blur-2xs fixed inset-0 z-60 grid place-items-center overflow-y-auto bg-black/50 p-4"
    >
      <div className="animate-in fade-in-50 zoom-in-95 relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-full bg-blue-50 text-blue-600">
              <ShieldCheck className="size-5" />
            </div>
            <div>
              <h3 id="share-help-modal-title" className="text-base font-semibold text-slate-900">
                Tìm hiểu về quyền chia sẻ
              </h3>
              <p className="text-xs text-slate-500">
                Hướng dẫn phân quyền và chia sẻ liên kết bộ tiêu chí
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Content */}
        <div className="mt-4 space-y-4 text-xs leading-relaxed text-slate-600">
          {/* Section 1 */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <Users className="size-4 text-blue-600" />
              <span>Những người có quyền truy cập</span>
            </div>
            <ul className="mt-2 list-disc space-y-1.5 pl-6 text-slate-600">
              <li>
                <strong className="text-slate-800">Chủ sở hữu:</strong> Toàn quyền chỉnh sửa, cấu
                hình chia sẻ và phê duyệt các yêu cầu truy cập.
              </li>
              <li>
                <strong className="text-slate-800">Người chỉnh sửa:</strong> Được xem và chỉnh sửa
                nội dung tiêu chuẩn, tiêu chí đánh giá.
              </li>
              <li>
                <strong className="text-slate-800">Người nhận xét:</strong> Được xem chi tiết bộ
                tiêu chí và để lại góp ý, nhận xét.
              </li>
            </ul>
          </div>

          {/* Section 2 */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <Globe className="size-4 text-emerald-600" />
              <span>Quyền truy cập chung qua liên kết</span>
            </div>
            <div className="mt-2 space-y-2">
              <div className="flex items-start gap-2">
                <Lock className="mt-0.5 size-3.5 shrink-0 text-slate-500" />
                <div>
                  <strong className="text-slate-800">Hạn chế:</strong> Chỉ những người được thêm
                  trực tiếp vào danh sách ở trên mới có thể mở bằng đường liên kết.
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Globe className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                <div>
                  <strong className="text-slate-800">Bất kỳ ai có đường liên kết:</strong> Bất kỳ
                  cán bộ, giảng viên nào có liên kết đều có thể truy cập với quyền đã cấu hình
                  (Người xem / Người nhận xét / Người chỉnh sửa).
                </div>
              </div>
            </div>
          </div>

          {/* Section 3 */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <UserCheck className="size-4 text-amber-600" />
              <span>Yêu cầu cấp quyền truy cập</span>
            </div>
            <p className="mt-1.5 text-slate-600">
              Khi một giảng viên truy cập liên kết nhưng chưa có quyền tương tác, họ có thể gửi yêu
              cầu cấp quyền trực tiếp. Chủ sở hữu sẽ nhận được thông báo trong hệ thống và qua email
              để xét duyệt nhanh chóng.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-6 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-700"
          >
            <CheckCircle2 className="size-4" />
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
}
