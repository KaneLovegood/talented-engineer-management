'use client';

import { CheckCircle2, Eye, ShieldCheck, UserPlus, Users, X } from 'lucide-react';
import React, { useEffect } from 'react';

import { Button } from '@/components/ui/button';

export interface ScoringRuleSetShareHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ScoringRuleSetShareHelpModal({
  isOpen,
  onClose,
}: ScoringRuleSetShareHelpModalProps) {
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-help-modal-title"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
      className="backdrop-blur-2xs bg-overlay fixed inset-0 z-[140] grid place-items-center overflow-y-auto p-3 sm:p-4"
    >
      <div className="animate-in fade-in-50 zoom-in-95 border-line bg-surface text-fg relative w-full max-w-lg rounded-2xl border p-5 shadow-2xl duration-150 sm:p-6">
        <div className="border-line flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-2.5">
            <div className="bg-accent-soft text-accent grid size-9 shrink-0 place-items-center rounded-full">
              <ShieldCheck className="size-5" />
            </div>
            <div>
              <h3
                id="share-help-modal-title"
                className="font-heading text-fg text-base font-semibold"
              >
                Tìm hiểu về quyền chia sẻ
              </h3>
              <p className="text-fg-muted text-xs">
                Hướng dẫn phạm vi hiển thị và chia sẻ liên kết bộ tiêu chí
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            title="Đóng"
            className="text-fg-subtle hover:bg-surface-2 hover:text-fg grid size-8 shrink-0 place-items-center rounded-full transition-colors"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="text-fg-muted mt-4 space-y-3.5 text-xs leading-relaxed">
          <div className="border-line bg-surface-2 rounded-xl border p-3.5">
            <div className="text-fg flex items-center gap-2 font-semibold">
              <Eye className="text-accent size-4" />
              <span>Phạm vi nhìn thấy theo cấu hình bộ tiêu chí</span>
            </div>
            <p className="mt-1.5">
              Cấu hình <strong className="text-fg">Ngành</strong>,{' '}
              <strong className="text-fg">Khoa / Viện</strong> hoặc{' '}
              <strong className="text-fg">Toàn trường</strong> quy định nhóm người dùng có thể nhìn
              thấy bộ tiêu chí trong hệ thống.
            </p>
          </div>

          <div className="border-line bg-surface-2 rounded-xl border p-3.5">
            <div className="text-fg flex items-center gap-2 font-semibold">
              <UserPlus className="text-ok size-4" />
              <span>Chia sẻ đích danh Chủ nhiệm ngành &amp; Người phụ trách</span>
            </div>
            <p className="mt-1.5">
              Chủ sở hữu có thể thêm trực tiếp Chủ nhiệm ngành hoặc Người phụ trách qua email, tên
              hoặc mã với quyền <strong className="text-fg">Bình luận</strong> hoặc{' '}
              <strong className="text-fg">Chỉnh sửa</strong>. Nếu người được chia sẻ nằm ngoài phạm
              vi hiển thị, họ đồng thời được phép xem và tương tác với bộ tiêu chí này.
            </p>
          </div>

          <div className="border-line bg-surface-2 rounded-xl border p-3.5">
            <div className="text-fg flex items-center gap-2 font-semibold">
              <Users className="text-warn size-4" />
              <span>Quyền chung trong phạm vi</span>
            </div>
            <p className="mt-1.5">
              Mặc định khi tạo mới, mọi Chủ nhiệm ngành và Người phụ trách trong phạm vi được phép{' '}
              <strong className="text-fg">Bình luận</strong>. Các vai trò chỉ xem như Ban Giám hiệu,
              Phòng Đào tạo và Lãnh đạo/Giáo vụ Khoa luôn chỉ xem và không bị ảnh hưởng bởi tùy chọn
              này.
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <Button type="button" variant="drive-primary" shape="pill" size="pill" onClick={onClose}>
            <CheckCircle2 className="size-4" />
            Đã hiểu
          </Button>
        </div>
      </div>
    </div>
  );
}
