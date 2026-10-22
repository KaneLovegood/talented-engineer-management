'use client';

import { useMutation } from '@tanstack/react-query';
import { AlertCircle, Calendar, Mail, Send, User } from 'lucide-react';
import React, { useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import {
  admissionCycleErrorMessage,
  remindUnsubmittedApplications,
} from '@/features/admission-cycles/api/admission-cycles.api';
import type { AdmissionCycle } from '@/features/admission-cycles/types/admission-cycle.types';
import { notification } from '@/lib/notification';
import { formatDateTime } from '@/lib/utils';

export interface RemindUnsubmittedModalProps {
  cycle: AdmissionCycle | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  targetApp?: any | null;
  unsubmittedCount: number;
}

export function RemindUnsubmittedModal({
  cycle,
  isOpen,
  onClose,
  onSuccess,
  targetApp,
  unsubmittedCount,
}: RemindUnsubmittedModalProps) {
  const [customMessage, setCustomMessage] = useState('');

  const remindMutation = useMutation({
    mutationFn: () => {
      if (!cycle?.id) {
        throw new Error('Không tìm thấy thông tin đợt xét tuyển.');
      }
      return remindUnsubmittedApplications(cycle.id, {
        applicationIds: targetApp?.id ? [targetApp.id] : undefined,
        customMessage: customMessage.trim() || undefined,
      });
    },
    onError: (error) => {
      notification.error(admissionCycleErrorMessage(error));
    },
    onSuccess: (data) => {
      notification.success(data.message || 'Đã gửi email nhắc nhở thành công.');
      setCustomMessage('');
      onSuccess?.();
      onClose();
    },
  });

  const isSingle = Boolean(targetApp);
  const title = isSingle
    ? 'Nhắc nhở nộp hồ sơ'
    : `Gửi nhắc nhở tất cả (${unsubmittedCount} sinh viên)`;

  return (
    <ConfirmationModal
      isOpen={isOpen}
      onClose={() => {
        if (!remindMutation.isPending) {
          setCustomMessage('');
          onClose();
        }
      }}
      onConfirm={() => remindMutation.mutate()}
      isLoading={remindMutation.isPending}
      variant="info"
      icon={<Mail className="size-5.5 stroke-[2]" />}
      title={title}
      confirmText="Gửi email thông báo"
      cancelText="Hủy"
      maxWidth="md"
    >
      <div className="space-y-4 pt-1 text-xs">
        {/* Người nhận */}
        <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/40">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
            Người nhận thông báo
          </p>
          {isSingle ? (
            <div className="mt-2 space-y-1">
              <div className="flex items-center gap-2">
                <User className="size-4 text-slate-400" />
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {targetApp.studentName}
                </span>
                <span className="text-slate-500">({targetApp.studentCode})</span>
              </div>
              {targetApp.studentEmail && (
                <p className="pl-6 text-slate-600 dark:text-slate-400">
                  Email:{' '}
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {targetApp.studentEmail}
                  </span>
                </p>
              )}
            </div>
          ) : (
            <p className="mt-1 text-slate-700 dark:text-slate-300">
              Gửi email và thông báo in-app đến{' '}
              <strong className="text-accent font-semibold">{unsubmittedCount} sinh viên</strong>{' '}
              thuộc danh sách đợt nhưng chưa hoàn tất nộp hồ sơ.
            </p>
          )}
        </div>

        {/* Nội dung xem trước mẫu email */}
        <div className="space-y-2 rounded-xl border border-blue-100 bg-blue-50/50 p-3.5 dark:border-blue-900/40 dark:bg-blue-950/20">
          <div className="flex items-center gap-2 text-blue-900 dark:text-blue-200">
            <Send className="size-3.5 text-blue-600 dark:text-blue-400" />
            <span className="text-[11px] font-semibold tracking-wider uppercase">
              Nội dung thông báo mặc định
            </span>
          </div>
          <p className="text-slate-700 dark:text-slate-300">
            <strong>Tiêu đề:</strong> [KSTN] Nhắc nhở nộp hồ sơ: {cycle?.name}
          </p>
          {cycle?.applicationEndAt && (
            <p className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <Calendar className="size-3 text-slate-400" />
              <span>
                Hạn chót nộp hồ sơ:{' '}
                <strong className="text-amber-700 dark:text-amber-400">
                  {formatDateTime(cycle.applicationEndAt)}
                </strong>
              </span>
            </p>
          )}
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Hệ thống sẽ đính kèm đường link dẫn thẳng tới trang nộp hồ sơ trực tuyến KSTN của sinh
            viên.
          </p>
        </div>

        {/* Lời nhắn tùy chọn */}
        <div className="space-y-1.5">
          <label
            htmlFor="remind-custom-message"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Lời nhắn thêm cho sinh viên{' '}
            <span className="font-normal text-slate-400">(tùy chọn)</span>
          </label>
          <textarea
            id="remind-custom-message"
            rows={3}
            value={customMessage}
            onChange={(e) => setCustomMessage(e.target.value)}
            disabled={remindMutation.isPending}
            placeholder="Ví dụ: Đợt xét tuyển sắp đóng vào 17:00 ngày mai, các bạn nhanh chóng bổ sung minh chứng và bấm nộp hồ sơ..."
            className="focus:border-accent focus:ring-accent w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 placeholder-slate-400 transition-colors focus:ring-1 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-slate-400" />
          <span>
            Email sẽ được gửi từ địa chỉ chính thức của chương trình KSTN và lưu vết trong hệ thống
            thông báo.
          </span>
        </div>
      </div>
    </ConfirmationModal>
  );
}
