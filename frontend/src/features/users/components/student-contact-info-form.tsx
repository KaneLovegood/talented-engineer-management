'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Calendar, Check, GraduationCap, Info, Loader2, MapPin, Phone, Save } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { DateInput } from '@/components/ui/date-input';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { updateMyStudentProfile } from '@/features/programs/api/programs.api';
import { programQueryKeys } from '@/features/programs/hooks/programs.queries';
import type {
  StudentProfile,
  UpdateMyProfileInput,
} from '@/features/programs/types/programs.types';
import { segmentedRowBaseClass } from '@/features/users/components/profile/segmented-list';
import {
  CONTACT_FIELD_ROW_IDS,
  type RequiredStudentContactField,
} from '@/features/users/lib/student-profile-highlight';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';
import { cn } from '@/lib/utils';

export interface StudentContactInfoFormProps {
  highlightedFields?: readonly RequiredStudentContactField[];
  initialProfile?: StudentProfile | null;
  onRemainingCountChange?: (count: number) => void;
}

const HIGHLIGHT_ROW_CLASS =
  'relative bg-surface shadow-[0_1px_3px_rgba(15,23,42,0.05)] ring-1 ring-inset ring-amber-500/20 dark:bg-neutral-900/90 dark:ring-amber-400/20';
const HIGHLIGHT_INPUT_CLASS =
  'border-amber-500/35 focus-visible:border-accent focus-visible:ring-accent/20 dark:border-amber-500/30';

function MissingAccentRail() {
  return (
    <span
      aria-hidden="true"
      data-slot="missing-accent-rail"
      className="absolute top-3 bottom-3 left-0 w-[3px] rounded-r-full bg-amber-500/85 dark:bg-amber-400/80"
    />
  );
}

function RequiredFieldHint({
  isHighlighted,
  isTarget,
}: {
  isHighlighted: boolean;
  isTarget: boolean;
}) {
  if (!isTarget) {
    return null;
  }
  if (isHighlighted) {
    return (
      <span className="text-[11.5px] font-medium text-amber-700 dark:text-amber-400">
        Cần bổ sung
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-emerald-600 dark:text-emerald-400">
      <Check className="size-3" aria-hidden="true" />
      Đã nhập
    </span>
  );
}

interface PrivacySwitchControlProps {
  checked: boolean;
  id: string;
  label: string;
  onCheckedChange: (checked: boolean) => void;
}

function PrivacySwitchControl({ checked, id, label, onCheckedChange }: PrivacySwitchControlProps) {
  return (
    <div className="flex items-center justify-between gap-2.5 sm:justify-end">
      <label
        htmlFor={id}
        className={cn(
          'cursor-pointer text-xs font-medium transition-colors select-none',
          checked ? 'text-fg' : 'text-fg-muted',
        )}
      >
        Công khai
      </label>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-label={`Công khai ${label} với bạn cùng lớp`}
      />
    </div>
  );
}

export function StudentContactInfoForm({
  highlightedFields,
  initialProfile,
  onRemainingCountChange,
}: StudentContactInfoFormProps) {
  const queryClient = useQueryClient();
  const published = new Set(initialProfile?.publishedFields ?? []);
  const highlightedSet = new Set(highlightedFields ?? []);

  const [phone, setPhone] = useState(initialProfile?.phone ?? '');
  const [dateOfBirth, setDateOfBirth] = useState(initialProfile?.dateOfBirth ?? '');
  const [placeOfBirth, setPlaceOfBirth] = useState(initialProfile?.placeOfBirth ?? '');
  const [className, setClassName] = useState(initialProfile?.className ?? '');
  const [publishPhone, setPublishPhone] = useState(published.has('phone'));
  const [publishDob, setPublishDob] = useState(published.has('dateOfBirth'));
  const [publishPlaceOfBirth, setPublishPlaceOfBirth] = useState(published.has('placeOfBirth'));

  const isClassHighlighted = highlightedSet.has('className') && !className.trim();
  const isPhoneHighlighted = highlightedSet.has('phone') && !phone.trim();
  const isDobHighlighted = highlightedSet.has('dateOfBirth') && !dateOfBirth.trim();

  function notifyRemainingCount(next: { className: string; dateOfBirth: string; phone: string }) {
    if (!onRemainingCountChange) {
      return;
    }
    let count = 0;
    if (highlightedSet.has('className') && !next.className.trim()) {
      count += 1;
    }
    if (highlightedSet.has('phone') && !next.phone.trim()) {
      count += 1;
    }
    if (highlightedSet.has('dateOfBirth') && !next.dateOfBirth.trim()) {
      count += 1;
    }
    onRemainingCountChange(count);
  }

  const updateProfileMutation = useMutation({
    mutationFn: (input: UpdateMyProfileInput) => updateMyStudentProfile(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.myProfile() });
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.myClassMembers() });
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.myClass() });
      notification.success('Đã lưu thông tin hồ sơ và cài đặt quyền riêng tư thành công.');
    },
    onError: (error) => {
      notification.error(
        getApiErrorMessage(error, { fallback: 'Không thể cập nhật thông tin hồ sơ.' }),
      );
    },
  });

  function handleSaveStudentProfile(e: React.FormEvent) {
    e.preventDefault();
    const publishedFields: string[] = ['institutionalEmail'];
    if (publishPhone) {
      publishedFields.push('phone');
    }
    if (publishDob) {
      publishedFields.push('dateOfBirth');
    }
    if (publishPlaceOfBirth) {
      publishedFields.push('placeOfBirth');
    }

    updateProfileMutation.mutate({
      className: className.trim() || undefined,
      dateOfBirth: dateOfBirth || undefined,
      phone: phone.trim() || undefined,
      placeOfBirth: placeOfBirth.trim() || undefined,
      publishedFields,
    });
  }

  return (
    <form onSubmit={handleSaveStudentProfile} className="space-y-4">
      <div className="flex flex-col gap-[2px]">
        {/* Row 1: Lớp học phần */}
        <div
          id={CONTACT_FIELD_ROW_IDS.className}
          data-highlighted={isClassHighlighted ? 'true' : undefined}
          className={cn(
            segmentedRowBaseClass,
            'flex scroll-mt-28 flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6',
            isClassHighlighted && HIGHLIGHT_ROW_CLASS,
          )}
        >
          {isClassHighlighted ? <MissingAccentRail /> : null}
          <div className="flex min-w-0 flex-1 items-start gap-4 sm:items-center">
            <GraduationCap
              className={cn(
                'mt-1 size-5 shrink-0 sm:mt-0',
                isClassHighlighted ? 'text-amber-600/90 dark:text-amber-400' : 'text-fg-muted',
              )}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="student-class-name"
                  className="text-fg-muted block text-xs font-medium"
                >
                  Lớp học phần
                </label>
                <RequiredFieldHint
                  isHighlighted={isClassHighlighted}
                  isTarget={highlightedSet.has('className')}
                />
              </div>
              <Input
                id="student-class-name"
                type="text"
                value={className}
                onChange={(e) => {
                  const val = e.target.value;
                  setClassName(val);
                  notifyRemainingCount({ className: val, dateOfBirth, phone });
                }}
                placeholder="Ví dụ: DHKTPM19A"
                className={cn(
                  'h-9 max-w-md rounded-xl text-sm',
                  isClassHighlighted && HIGHLIGHT_INPUT_CLASS,
                )}
              />
            </div>
          </div>
          <span className="text-fg-subtle shrink-0 pl-9 text-xs font-medium sm:pl-0">
            Luôn công khai
          </span>
        </div>

        {/* Row 2: Số điện thoại */}
        <div
          id={CONTACT_FIELD_ROW_IDS.phone}
          data-highlighted={isPhoneHighlighted ? 'true' : undefined}
          className={cn(
            segmentedRowBaseClass,
            'flex scroll-mt-28 flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6',
            isPhoneHighlighted && HIGHLIGHT_ROW_CLASS,
          )}
        >
          {isPhoneHighlighted ? <MissingAccentRail /> : null}
          <div className="flex min-w-0 flex-1 items-start gap-4 sm:items-center">
            <Phone
              className={cn(
                'mt-1 size-5 shrink-0 sm:mt-0',
                isPhoneHighlighted ? 'text-amber-600/90 dark:text-amber-400' : 'text-fg-muted',
              )}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="student-phone" className="text-fg-muted block text-xs font-medium">
                  Số điện thoại
                </label>
                <RequiredFieldHint
                  isHighlighted={isPhoneHighlighted}
                  isTarget={highlightedSet.has('phone')}
                />
              </div>
              <Input
                id="student-phone"
                type="tel"
                value={phone}
                onChange={(e) => {
                  const val = e.target.value;
                  setPhone(val);
                  notifyRemainingCount({ className, dateOfBirth, phone: val });
                }}
                placeholder="Ví dụ: 0912345678"
                className={cn(
                  'h-9 max-w-md rounded-xl text-sm',
                  isPhoneHighlighted && HIGHLIGHT_INPUT_CLASS,
                )}
              />
            </div>
          </div>
          <div className="shrink-0 pl-9 sm:pl-0">
            <PrivacySwitchControl
              id="toggle-publish-phone"
              label="số điện thoại"
              checked={publishPhone}
              onCheckedChange={setPublishPhone}
            />
          </div>
        </div>

        {/* Row 3: Ngày sinh */}
        <div
          id={CONTACT_FIELD_ROW_IDS.dateOfBirth}
          data-highlighted={isDobHighlighted ? 'true' : undefined}
          className={cn(
            segmentedRowBaseClass,
            'flex scroll-mt-28 flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6',
            isDobHighlighted && HIGHLIGHT_ROW_CLASS,
          )}
        >
          {isDobHighlighted ? <MissingAccentRail /> : null}
          <div className="flex min-w-0 flex-1 items-start gap-4 sm:items-center">
            <Calendar
              className={cn(
                'mt-1 size-5 shrink-0 sm:mt-0',
                isDobHighlighted ? 'text-amber-600/90 dark:text-amber-400' : 'text-fg-muted',
              )}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="student-dob" className="text-fg-muted block text-xs font-medium">
                  Ngày sinh
                </label>
                <RequiredFieldHint
                  isHighlighted={isDobHighlighted}
                  isTarget={highlightedSet.has('dateOfBirth')}
                />
              </div>
              <DateInput
                id="student-dob"
                value={dateOfBirth}
                onChange={(val) => {
                  setDateOfBirth(val);
                  notifyRemainingCount({ className, dateOfBirth: val, phone });
                }}
                placeholder="dd/mm/yyyy"
                containerClassName="max-w-md"
                className={cn('h-9 rounded-xl text-sm', isDobHighlighted && HIGHLIGHT_INPUT_CLASS)}
              />
            </div>
          </div>
          <div className="shrink-0 pl-9 sm:pl-0">
            <PrivacySwitchControl
              id="toggle-publish-dob"
              label="ngày sinh"
              checked={publishDob}
              onCheckedChange={setPublishDob}
            />
          </div>
        </div>

        {/* Row 4: Nơi sinh */}
        <div
          className={cn(
            segmentedRowBaseClass,
            'flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6',
          )}
        >
          <div className="flex min-w-0 flex-1 items-start gap-4 sm:items-center">
            <MapPin className="text-fg-muted mt-1 size-5 shrink-0 sm:mt-0" aria-hidden="true" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <label htmlFor="student-pob" className="text-fg-muted block text-xs font-medium">
                Nơi sinh
              </label>
              <Input
                id="student-pob"
                type="text"
                value={placeOfBirth}
                onChange={(e) => setPlaceOfBirth(e.target.value)}
                placeholder="Ví dụ: TP. Hồ Chí Minh"
                className="h-9 max-w-md rounded-xl text-sm"
              />
            </div>
          </div>
          <div className="shrink-0 pl-9 sm:pl-0">
            <PrivacySwitchControl
              id="toggle-publish-pob"
              label="nơi sinh"
              checked={publishPlaceOfBirth}
              onCheckedChange={setPublishPlaceOfBirth}
            />
          </div>
        </div>
      </div>

      {/* Footer note & save CTA */}
      <div className="flex flex-col gap-3 px-1 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-fg-muted flex items-start gap-2 text-xs">
          <Info className="text-accent mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <p>
            Bật <span className="text-fg font-medium">Công khai</span> bên phải để cho bạn cùng lớp
            thấy thông tin đó. Email trường và Lớp học phần luôn công khai.
          </p>
        </div>

        <Button
          type="submit"
          variant="drive-primary"
          shape="pill"
          size="pill"
          disabled={updateProfileMutation.isPending}
          className="w-full shrink-0 sm:w-auto"
        >
          {updateProfileMutation.isPending ? (
            <>
              <Loader2 className="mr-1.5 size-4 animate-spin" />
              Đang lưu...
            </>
          ) : (
            <>
              <Save className="mr-1.5 size-4" />
              Lưu thay đổi
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
