'use client';

import { AlertCircle, Clock, RotateCcw } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DateInput } from '@/components/ui/date-input';
import { TimeInput } from '@/components/ui/time-input';
import type { AdmissionCycle } from '@/features/admission-cycles/types/admission-cycle.types';
import { notification } from '@/lib/notification';

interface ReopenCycleModalProps {
  cycle: Pick<AdmissionCycle, 'id' | 'name' | 'academicYear' | 'roundNumber'>;
  isLoading?: boolean;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (newApplicationEndAtIso: string) => void | Promise<void>;
}

function toLocalDateInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function addDays(d: Date, days: number): Date {
  const next = new Date(d);
  next.setDate(next.getDate() + days);
  return next;
}

const DATE_PRESETS = [
  { days: 3, label: '+3 ngày' },
  { days: 7, label: '+7 ngày' },
  { days: 14, label: '+14 ngày' },
  { days: 30, label: '+1 tháng' },
];

const TIME_PRESETS = [
  { time: '23:59', label: '23:59 (Cuối ngày)' },
  { time: '17:00', label: '17:00 (Hết giờ HC)' },
  { time: '12:00', label: '12:00 (Buổi trưa)' },
];

export function ReopenCycleModal({
  cycle,
  isLoading = false,
  isOpen,
  onClose,
  onConfirm,
}: ReopenCycleModalProps) {
  const [todayString] = useState(() => toLocalDateInputValue(new Date()));
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    toLocalDateInputValue(addDays(new Date(), 14)),
  );
  const [selectedTime, setSelectedTime] = useState<string>('23:59');

  const targetDateTime = useMemo(() => {
    if (!selectedDate || !selectedTime) {
      return null;
    }
    const dt = new Date(`${selectedDate}T${selectedTime}`);
    if (isNaN(dt.getTime())) {
      return null;
    }
    return dt;
  }, [selectedDate, selectedTime]);

  const isValid = Boolean(
    targetDateTime &&
    (selectedDate > todayString || (selectedDate === todayString && selectedTime >= '12:00')),
  );

  const previewInfo = useMemo(() => {
    if (!targetDateTime) {
      return null;
    }
    const formatted = targetDateTime.toLocaleString('vi-VN', {
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const diffDays = Math.round(
      (new Date(selectedDate).getTime() - new Date(todayString).getTime()) / (1000 * 60 * 60 * 24),
    );
    let remainingText = `còn ${diffDays} ngày`;
    if (diffDays <= 0) {
      remainingText = 'hết hạn trong hôm nay';
    } else if (diffDays === 1) {
      remainingText = 'còn 1 ngày';
    }

    return { formatted, remainingText };
  }, [targetDateTime, selectedDate, todayString]);

  const handleConfirm = () => {
    if (!targetDateTime || targetDateTime.getTime() <= Date.now()) {
      notification.error('Thời gian kết thúc nhận hồ sơ mới phải ở trong tương lai.');
      return;
    }
    void onConfirm(targetDateTime.toISOString());
  };

  return (
    <ConfirmationModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleConfirm}
      isLoading={isLoading}
      confirmDisabled={!isValid}
      icon={<RotateCcw className="size-5.5 stroke-[2.2]" />}
      title="Mở lại đợt xét tuyển"
      confirmText="Mở lại đợt"
      cancelText="Hủy"
    >
      <div className="space-y-4 pt-1 text-left">
        {/* Context meta: phẳng, gọn, tối giản */}
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-fg text-sm font-semibold">{cycle.name}</h3>
            <span className="border-line bg-surface-2 text-fg-muted rounded-md border px-2 py-0.5 text-[11px] font-medium">
              Đợt {cycle.roundNumber} • {cycle.academicYear}
            </span>
          </div>
          <p className="text-fg-subtle text-xs leading-relaxed">
            Đợt xét tuyển sẽ được kích hoạt lại. Sinh viên có thể tiếp tục nộp hồ sơ hoặc bổ sung
            minh chứng cho đến hạn mới.
          </p>
        </div>

        <div className="border-line border-t" />

        {/* Cấu hình thời hạn: DateInput + TimeInput (Native Picker) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-fg text-xs font-semibold">
              Thời hạn nhận hồ sơ mới <span className="text-danger">*</span>
            </label>
            <span className="text-fg-subtle text-[11px]">Giờ Việt Nam (GMT+7)</span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
            <div className="sm:col-span-3">
              <label
                htmlFor={`reopen-date-${cycle.id}`}
                className="text-fg-subtle mb-1 block text-[11px] font-medium"
              >
                Ngày hết hạn
              </label>
              <DateInput
                id={`reopen-date-${cycle.id}`}
                min={todayString}
                value={selectedDate}
                onChange={(val) => setSelectedDate(val)}
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor={`reopen-time-${cycle.id}`}
                className="text-fg-subtle mb-1 block text-[11px] font-medium"
              >
                Giờ kết thúc
              </label>
              <TimeInput
                id={`reopen-time-${cycle.id}`}
                value={selectedTime}
                onChange={(val) => setSelectedTime(val)}
              />
            </div>
          </div>

          {/* Quick presets dạng pills nhẹ nhàng */}
          <div className="space-y-1.5 pt-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-fg-subtle text-[11px]">Gia hạn nhanh:</span>
              {DATE_PRESETS.map(({ days, label }) => {
                const presetDate = toLocalDateInputValue(addDays(new Date(), days));
                const isSelected = selectedDate === presetDate;
                return (
                  <button
                    key={days}
                    type="button"
                    onClick={() => {
                      setSelectedDate(presetDate);
                      setSelectedTime('23:59');
                    }}
                    className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                      isSelected
                        ? 'border-accent bg-accent/10 text-accent font-semibold'
                        : 'border-line bg-surface text-fg-muted hover:text-fg hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-fg-subtle text-[11px]">Mốc giờ:</span>
              {TIME_PRESETS.map(({ time, label }) => {
                const isSelected = selectedTime === time;
                return (
                  <button
                    key={time}
                    type="button"
                    onClick={() => setSelectedTime(time)}
                    className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                      isSelected
                        ? 'border-accent bg-accent/10 text-accent font-semibold'
                        : 'border-line bg-surface text-fg-muted hover:text-fg hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Feedback preview: nhẹ nhàng, phẳng */}
        <div className="pt-1">
          {isValid && previewInfo ? (
            <div className="bg-surface-2/60 text-fg-muted flex items-center gap-2 rounded-xl px-3 py-2 text-xs">
              <Clock className="text-fg-subtle size-3.5 shrink-0" />
              <span>
                Hồ sơ nhận đến:{' '}
                <strong className="text-fg font-semibold">{previewInfo.formatted}</strong>{' '}
                <span className="opacity-75">({previewInfo.remainingText})</span>
              </span>
            </div>
          ) : (
            <div className="bg-danger-soft/70 text-danger flex items-center gap-2 rounded-xl px-3 py-2 text-xs">
              <AlertCircle className="size-3.5 shrink-0" />
              <span>Thời hạn kết thúc nhận hồ sơ mới phải ở trong tương lai.</span>
            </div>
          )}
        </div>
      </div>
    </ConfirmationModal>
  );
}
