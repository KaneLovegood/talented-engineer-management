'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Calendar, GraduationCap, Info, MapPin, Phone, Save } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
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
        <div>
          <label
            htmlFor="student-class-name"
            className="mb-1 block text-xs font-semibold text-slate-700"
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
        <div>
          <label
            htmlFor="student-phone"
            className="mb-1 block text-xs font-semibold text-slate-700"
          >
            Số điện thoại
          </label>
          <div className="flex flex-col gap-2 min-[420px]:flex-row min-[420px]:items-center">
            <div className="relative min-w-0 flex-1">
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
            <div
              role="group"
              aria-label="Cài đặt hiển thị số điện thoại"
              onClick={(e) => {
                if (!(e.target as HTMLElement).closest('[data-slot="switch"]')) {
                  setPublishPhone(!publishPhone);
                }
              }}
              className={cn(
                'flex h-10 cursor-pointer items-center justify-between gap-2.5 rounded-lg border px-3 transition-colors select-none',
                'w-full min-[420px]:w-auto min-[420px]:shrink-0 min-[420px]:justify-start',
                publishPhone
                  ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100/70',
              )}
            >
              <span className="min-w-[3.5rem] text-xs font-medium">
                {publishPhone ? 'Hiển thị' : 'Đang ẩn'}
              </span>
              <Switch
                id="toggle-publish-phone"
                checked={publishPhone}
                onCheckedChange={setPublishPhone}
                aria-label="Hiển thị Số điện thoại cho bạn cùng lớp"
              />
            </div>
          </div>
        </div>

        {/* Ngày sinh */}
        <div>
          <label htmlFor="student-dob" className="mb-1 block text-xs font-semibold text-slate-700">
            Ngày sinh
          </label>
          <div className="flex flex-col gap-2 min-[420px]:flex-row min-[420px]:items-center">
            <div className="relative min-w-0 flex-1">
              <Calendar className="absolute top-2.5 left-3 size-4 text-slate-400" />
              <input
                id="student-dob"
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="focus:border-accent focus:ring-accent h-10 w-full rounded-lg border border-slate-300 pr-3 pl-9 text-xs text-slate-800 focus:ring-1 focus:outline-none"
              />
            </div>
            <div
              role="group"
              aria-label="Cài đặt hiển thị ngày sinh"
              onClick={(e) => {
                if (!(e.target as HTMLElement).closest('[data-slot="switch"]')) {
                  setPublishDob(!publishDob);
                }
              }}
              className={cn(
                'flex h-10 cursor-pointer items-center justify-between gap-2.5 rounded-lg border px-3 transition-colors select-none',
                'w-full min-[420px]:w-auto min-[420px]:shrink-0 min-[420px]:justify-start',
                publishDob
                  ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100/70',
              )}
            >
              <span className="min-w-[3.5rem] text-xs font-medium">
                {publishDob ? 'Hiển thị' : 'Đang ẩn'}
              </span>
              <Switch
                id="toggle-publish-dob"
                checked={publishDob}
                onCheckedChange={setPublishDob}
                aria-label="Hiển thị Ngày sinh cho bạn cùng lớp"
              />
            </div>
          </div>
        </div>

        {/* Nơi sinh */}
        <div>
          <label htmlFor="student-pob" className="mb-1 block text-xs font-semibold text-slate-700">
            Nơi sinh
          </label>
          <div className="flex flex-col gap-2 min-[420px]:flex-row min-[420px]:items-center">
            <div className="relative min-w-0 flex-1">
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
            <div
              role="group"
              aria-label="Cài đặt hiển thị nơi sinh"
              onClick={(e) => {
                if (!(e.target as HTMLElement).closest('[data-slot="switch"]')) {
                  setPublishPlaceOfBirth(!publishPlaceOfBirth);
                }
              }}
              className={cn(
                'flex h-10 cursor-pointer items-center justify-between gap-2.5 rounded-lg border px-3 transition-colors select-none',
                'w-full min-[420px]:w-auto min-[420px]:shrink-0 min-[420px]:justify-start',
                publishPlaceOfBirth
                  ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100/70',
              )}
            >
              <span className="min-w-[3.5rem] text-xs font-medium">
                {publishPlaceOfBirth ? 'Hiển thị' : 'Đang ẩn'}
              </span>
              <Switch
                id="toggle-publish-pob"
                checked={publishPlaceOfBirth}
                onCheckedChange={setPublishPlaceOfBirth}
                aria-label="Hiển thị Nơi sinh cho bạn cùng lớp"
              />
            </div>
          </div>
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
          className="bg-accent hover:bg-accent-strong text-xs font-semibold text-white"
        >
          <Save className="mr-1.5 size-3.5" />
          {updateProfileMutation.isPending ? 'Đang lưu...' : 'Lưu cài đặt hồ sơ'}
        </Button>
      </div>
    </form>
  );
}
