'use client';

import { AlertCircle } from 'lucide-react';
import Link from 'next/link';
import React from 'react';

import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import type { ApplicationFormPrefillResponse } from '@/features/achievements/types/achievement.types';
import {
  buildStudentProfileUpdateHref,
  type RequiredStudentContactField,
} from '@/features/users/lib/student-profile-highlight';

export interface ApplicationFormData {
  academicAchievements?: string;
  academicResult?: string;
  className: string;
  cohortCode: string;
  commitmentAccepted: boolean;
  conductResult?: string;
  dateOfBirth: string;
  facultyName: string;
  fullName: string;
  languageCertificate?: string;
  majorName: string;
  phone: string;
  placeOfBirth: string;
  specialization?: string;
  studentCode: string;
}

interface ApplicationFormFieldsProps {
  formData: Partial<ApplicationFormData>;
  onChange: <K extends keyof ApplicationFormData>(field: K, value: ApplicationFormData[K]) => void;
  prefill?: ApplicationFormPrefillResponse | null;
  readOnly?: boolean;
  showValidationErrors?: boolean;
}

function formatDate(dateStr?: string) {
  if (!dateStr) {
    return '';
  }
  const clean = dateStr.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return clean;
}

type MissingTone = 'optional' | 'required';

interface ProfileField {
  label: string;
  missing: MissingTone;
  mono?: boolean;
  /** Đường chấm dẫn tới lề phải, chỉ hiện ở khổ giấy md+. */
  rule: string;
  /** Số cột chiếm trong lưới 12 cột ở khổ giấy md+. */
  span: string;
  value?: string;
}

const MISSING_TEXT: Record<MissingTone, string> = {
  optional: 'Chưa cập nhật',
  required: 'Chưa có thông tin',
};

// Điện thoại: nhãn nằm trên giá trị trong lưới 2 cột, bỏ đường chấm vì không còn chỗ.
// md+: giữ nguyên dạng đơn giấy — nhãn, giá trị và đường chấm trên cùng một dòng.
function ProfileFieldRow({ field }: { field: ProfileField }) {
  const value = field.value?.trim();

  return (
    <div
      className={`flex flex-col gap-0.5 py-2 md:flex-row md:items-baseline md:gap-1.5 md:py-0 ${field.span}`}
    >
      <dt className="text-xs font-medium text-slate-500 md:shrink-0 md:text-sm md:text-slate-600">
        {field.label}
      </dt>
      <dd className="flex min-w-0 items-baseline gap-1.5 md:flex-1">
        {value ? (
          <strong
            className={`min-w-0 text-[15px] leading-6 font-semibold break-words text-slate-900 md:text-sm md:leading-5 ${
              field.mono ? 'font-mono' : ''
            }`}
          >
            {value}
          </strong>
        ) : (
          <span
            className={`text-[15px] leading-6 italic md:text-sm md:leading-5 ${
              field.missing === 'required' ? 'font-medium text-rose-600' : 'text-slate-500'
            }`}
          >
            {MISSING_TEXT[field.missing]}
          </span>
        )}
        <span
          aria-hidden="true"
          className={`hidden flex-1 border-b border-dotted border-slate-300 md:block ${field.rule}`}
        />
      </dd>
    </div>
  );
}

export function ApplicationFormFields({
  formData,
  onChange,
  prefill,
  readOnly = false,
  showValidationErrors = false,
}: ApplicationFormFieldsProps) {
  void prefill;

  const missingProfileFields: string[] = [];
  if (!formData.fullName?.trim()) {
    missingProfileFields.push('Tôi tên là');
  }
  if (!formData.dateOfBirth?.trim()) {
    missingProfileFields.push('Ngày sinh');
  }
  if (!formData.studentCode?.trim()) {
    missingProfileFields.push('MSSV');
  }
  if (!formData.className?.trim()) {
    missingProfileFields.push('Lớp');
  }
  if (!formData.cohortCode?.trim()) {
    missingProfileFields.push('Khóa học');
  }
  if (!formData.majorName?.trim()) {
    missingProfileFields.push('Ngành');
  }
  if (!formData.facultyName?.trim()) {
    missingProfileFields.push('Khoa / Viện');
  }

  const hasMissingProfile = showValidationErrors && missingProfileFields.length > 0;
  const hasMissingCommitment = showValidationErrors && !formData.commitmentAccepted;
  const editableMissingFields: RequiredStudentContactField[] = [
    !formData.className?.trim() && 'className',
    !formData.phone?.trim() && 'phone',
    !formData.dateOfBirth?.trim() && 'dateOfBirth',
  ].filter((field): field is RequiredStudentContactField => Boolean(field));
  const profileUpdateHref = buildStudentProfileUpdateHref(editableMissingFields);

  const profileFields: ProfileField[] = [
    {
      label: 'Tôi tên là:',
      missing: 'required',
      rule: 'md:min-w-[40px]',
      span: 'col-span-2 md:col-span-12',
      value: formData.fullName,
    },
    {
      label: 'Ngày sinh:',
      missing: 'required',
      rule: 'md:min-w-[20px]',
      span: 'md:col-span-6',
      value: formatDate(formData.dateOfBirth),
    },
    {
      label: 'Nơi sinh:',
      missing: 'optional',
      rule: 'md:min-w-[30px]',
      span: 'md:col-span-6',
      value: formData.placeOfBirth,
    },
    {
      label: 'Mã số sinh viên (MSSV):',
      missing: 'required',
      mono: true,
      rule: 'md:min-w-[15px]',
      span: 'md:col-span-5',
      value: formData.studentCode,
    },
    {
      label: 'Lớp:',
      missing: 'required',
      rule: 'md:min-w-[15px]',
      span: 'md:col-span-4',
      value: formData.className,
    },
    {
      label: 'Khóa học:',
      missing: 'required',
      rule: 'md:min-w-[15px]',
      span: 'md:col-span-3',
      value: formData.cohortCode,
    },
    {
      label: 'Ngành:',
      missing: 'required',
      rule: 'md:min-w-[20px]',
      span: 'md:col-span-6',
      value: formData.majorName,
    },
    {
      label: 'Chuyên ngành:',
      missing: 'optional',
      rule: 'md:min-w-[20px]',
      span: 'col-span-2 md:col-span-6',
      value: formData.specialization?.trim() ? formData.specialization : formData.majorName,
    },
    {
      label: 'Khoa / Viện quản trị đào tạo:',
      missing: 'required',
      rule: 'md:min-w-[40px]',
      span: 'col-span-2 md:col-span-12',
      value: formData.facultyName,
    },
    {
      label: 'Số điện thoại liên lạc:',
      missing: 'optional',
      rule: 'md:min-w-[40px]',
      span: 'col-span-2 md:col-span-12',
      value: formData.phone,
    },
  ];

  return (
    <div className="space-y-6">
      {(hasMissingProfile || hasMissingCommitment) && (
        <DismissibleNotice
          role="alert"
          className="animate-in fade-in rounded-xl border border-rose-200 bg-rose-50/90 p-4 text-xs leading-relaxed text-rose-800"
        >
          <p className="flex items-center gap-1.5 font-bold text-rose-900">
            <AlertCircle aria-hidden="true" className="size-4 shrink-0 text-rose-600" />
            Vui lòng kiểm tra lại:
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-rose-700">
            {hasMissingProfile && (
              <li>
                Hồ sơ sinh viên chưa đầy đủ các mục bắt buộc ({missingProfileFields.join(', ')}).
                Vui lòng cập nhật tại{' '}
                <Link
                  href={profileUpdateHref}
                  className="font-semibold text-rose-900 underline underline-offset-2"
                >
                  Cài đặt hồ sơ cá nhân
                </Link>
                .
              </li>
            )}
            {hasMissingCommitment && (
              <li>Bạn phải tích chọn cam kết tính trung thực trước khi chuyển bước.</li>
            )}
          </ul>
        </DismissibleNotice>
      )}

      {/* Thông tin sinh viên: lưới 2 cột nhãn-trên/giá-trị-dưới trên điện thoại,
          đơn giấy có đường chấm từ md+ */}
      <dl className="grid grid-cols-2 gap-x-3 text-sm text-slate-800 md:grid-cols-12 md:gap-x-3.5 md:gap-y-4">
        {profileFields.map((field) => (
          <ProfileFieldRow key={field.label} field={field} />
        ))}
      </dl>

      <p className="text-xs text-slate-500">
        * Thông tin trên được đồng bộ trực tiếp từ hồ sơ sinh viên tại trường và không thể sửa trên
        đơn này. Nếu thông tin chưa chính xác, vui lòng cập nhật tại{' '}
        <Link
          href={profileUpdateHref}
          className="text-accent hover:text-accent-strong font-semibold underline underline-offset-2"
        >
          Cài đặt hồ sơ cá nhân
        </Link>
        .
      </p>

      {/* Cam kết tính trung thực */}
      <div
        className={`rounded-xl border p-4 transition ${
          hasMissingCommitment
            ? 'border-rose-300 bg-rose-50/60 ring-1 ring-rose-200'
            : 'border-slate-200 bg-slate-50/70'
        }`}
      >
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            required
            disabled={readOnly}
            checked={Boolean(formData.commitmentAccepted)}
            onChange={(e) => onChange('commitmentAccepted', e.target.checked)}
            className="text-accent focus:ring-accent mt-0.5 size-4 shrink-0 rounded"
          />
          <span className="text-xs leading-relaxed text-slate-700">
            <strong className="font-bold text-slate-900">
              Cam kết tính trung thực <span className="text-rose-600">*</span>:{' '}
            </strong>
            Tôi xin cam đoan những lời khai trên là hoàn toàn đúng sự thật. Nếu có bất kỳ sự gian
            lận hay sai lệch nào về thành tích và kết quả học tập, tôi xin hoàn toàn chịu trách
            nhiệm trước Hội đồng xét tuyển và Nhà trường.
          </span>
        </label>
        {hasMissingCommitment && (
          <span className="mt-2 flex items-start gap-1.5 pl-7 text-[11px] font-semibold text-rose-700">
            <AlertCircle aria-hidden="true" className="mt-px size-3.5 shrink-0" />
            Bạn phải tích chọn cam kết tính trung thực trước khi chuyển bước.
          </span>
        )}
      </div>
    </div>
  );
}
