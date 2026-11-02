'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, GraduationCap, Info, MapPin, Phone, Save } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { DateInput } from '@/components/ui/date-input';
import { Switch } from '@/components/ui/switch';
import { updateMyStudentProfile } from '@/features/programs/api/programs.api';
import { programQueryKeys } from '@/features/programs/hooks/programs.queries';
import type {
  StudentProfile,
  UpdateMyProfileInput,
} from '@/features/programs/types/programs.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';
import { cn } from '@/lib/utils';

export interface StudentContactInfoFormProps {
  initialProfile?: StudentProfile | null;
}

// Hàng bật/tắt hiển thị kiểu Material: nhãn rõ nghĩa, công tắc nằm cuối hàng.
function VisibilityToggle({
  checked,
  id,
  label,
  onCheckedChange,
}: {
  checked: boolean;
  id: string;
  label: string;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div
      role="group"
      aria-label={`Cài đặt hiển thị ${label}`}
      onClick={(e) => {
        if (!(e.target as HTMLElement).closest('[data-slot="switch"]')) {
          onCheckedChange(!checked);
        }
      }}
      className={cn(
        'flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-1.5 transition-colors select-none',
        checked
          ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100/70',
      )}
    >
      <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium">
        {checked ? (
          <Eye aria-hidden="true" className="size-3.5 shrink-0" />
        ) : (
          <EyeOff aria-hidden="true" className="size-3.5 shrink-0" />
        )}
        <span className="truncate">Hiển thị với bạn cùng lớp</span>
      </span>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-label={`Hiển thị ${label} cho bạn cùng lớp`}
      />
    </div>
  );
}

export function StudentContactInfoForm({ initialProfile }: StudentContactInfoFormProps) {
  const queryClient = useQueryClient();
  const published = new Set(initialProfile?.publishedFields ?? []);

  const [phone, setPhone] = useState(initialProfile?.phone ?? '');
  const [dateOfBirth, setDateOfBirth] = useState(initialProfile?.dateOfBirth ?? '');
  const [placeOfBirth, setPlaceOfBirth] = useState(initialProfile?.placeOfBirth ?? '');
  const [className, setClassName] = useState(initialProfile?.className ?? '');
  const [publishPhone, setPublishPhone] = useState(published.has('phone'));
  const [publishDob, setPublishDob] = useState(published.has('dateOfBirth'));
  const [publishPlaceOfBirth, setPublishPlaceOfBirth] = useState(published.has('placeOfBirth'));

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
      dateOfBirth: dateOfBirth ? dateOfBirth : undefined,
      phone: phone.trim() || undefined,
      placeOfBirth: placeOfBirth.trim() || undefined,
      publishedFields,
    });
  }

  return (
    <form onSubmit={handleSaveStudentProfile} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Lớp học phần: Không có toggle vì là thông tin công khai mặc định */}
        <div className="space-y-2">
          <label
            htmlFor="student-class-name"
            className="block text-xs font-semibold text-slate-700"
          >
            Lớp học phần
          </label>
          <div className="relative">
            <GraduationCap className="absolute top-2.5 left-3 size-4 text-slate-400" />
            <input
              id="student-class-name"
              type="text"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="Ví dụ: DHKTPM19A"
              className="focus:border-accent focus:ring-accent h-10 w-full rounded-lg border border-slate-300 pr-3 pl-9 text-xs text-slate-800 placeholder:text-slate-400 focus:ring-1 focus:outline-none"
            />
          </div>
        </div>

        {/* Số điện thoại */}
        <div className="space-y-2">
          <label htmlFor="student-phone" className="block text-xs font-semibold text-slate-700">
            Số điện thoại
          </label>
          <div className="relative">
            <Phone className="absolute top-2.5 left-3 size-4 text-slate-400" />
            <input
              id="student-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Ví dụ: 0912345678"
              className="focus:border-accent focus:ring-accent h-10 w-full rounded-lg border border-slate-300 pr-3 pl-9 text-xs text-slate-800 placeholder:text-slate-400 focus:ring-1 focus:outline-none"
            />
          </div>
          <VisibilityToggle
            checked={publishPhone}
            id="toggle-publish-phone"
            label="số điện thoại"
            onCheckedChange={setPublishPhone}
          />
        </div>

        {/* Ngày sinh */}
        <div className="space-y-2">
          <label htmlFor="student-dob" className="block text-xs font-semibold text-slate-700">
            Ngày sinh
          </label>
          <div className="relative">
            <DateInput
              id="student-dob"
              value={dateOfBirth}
              onChange={(val) => setDateOfBirth(val)}
              placeholder="dd/mm/yyyy"
              className="border-slate-300 text-xs text-slate-800"
            />
          </div>
          <VisibilityToggle
            checked={publishDob}
            id="toggle-publish-dob"
            label="ngày sinh"
            onCheckedChange={setPublishDob}
          />
        </div>

        {/* Nơi sinh */}
        <div className="space-y-2">
          <label htmlFor="student-pob" className="block text-xs font-semibold text-slate-700">
            Nơi sinh
          </label>
          <div className="relative">
            <MapPin className="absolute top-2.5 left-3 size-4 text-slate-400" />
            <input
              id="student-pob"
              type="text"
              value={placeOfBirth}
              onChange={(e) => setPlaceOfBirth(e.target.value)}
              placeholder="Ví dụ: TP. Hồ Chí Minh"
              className="focus:border-accent focus:ring-accent h-10 w-full rounded-lg border border-slate-300 pr-3 pl-9 text-xs text-slate-800 placeholder:text-slate-400 focus:ring-1 focus:outline-none"
            />
          </div>
          <VisibilityToggle
            checked={publishPlaceOfBirth}
            id="toggle-publish-pob"
            label="nơi sinh"
            onCheckedChange={setPublishPlaceOfBirth}
          />
        </div>
      </div>

      {/* Ghi chú */}
      <div className="flex items-start gap-2 pt-1 text-xs text-slate-500">
        <Info className="mt-0.5 size-3.5 shrink-0 text-slate-400" />
        <p>
          Bật công tắc để cho bạn cùng lớp thấy thông tin đó. Email trường và Lớp học phần luôn công
          khai.
        </p>
      </div>

      <div className="flex justify-end pt-2">
        <Button
          type="submit"
          disabled={updateProfileMutation.isPending}
          className="bg-accent hover:bg-accent-strong h-10 w-full justify-center text-xs font-semibold text-white sm:w-auto"
        >
          <Save className="mr-1.5 size-3.5" />
          {updateProfileMutation.isPending ? 'Đang lưu...' : 'Lưu cài đặt hồ sơ'}
        </Button>
      </div>
    </form>
  );
}
