'use client';

import Link from 'next/link';
import React from 'react';

import type { ApplicationFormPrefillResponse } from '@/features/achievements/types/achievement.types';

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

  return (
    <div className="space-y-6">
      {(hasMissingProfile || hasMissingCommitment) && (
        <div className="animate-in fade-in rounded-xl border border-rose-200 bg-rose-50/90 p-4 text-xs leading-relaxed text-rose-800">
          <p className="font-bold text-rose-900">⚠️ Vui lòng kiểm tra lại:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-rose-700">
            {hasMissingProfile && (
              <li>
                Hồ sơ sinh viên chưa đầy đủ các mục bắt buộc ({missingProfileFields.join(', ')}).
                Vui lòng cập nhật tại{' '}
                <Link
                  href="/dashboard/profile"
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
        </div>
      )}

      {/* Thông tin sinh viên dạng văn bản có đường chấm dotted */}
      <div className="space-y-4 py-1 text-sm text-slate-800">
        {/* Tôi tên là */}
        <div className="flex items-baseline gap-1.5">
          <span className="shrink-0 font-medium text-slate-600">Tôi tên là:</span>
          {formData.fullName ? (
            <strong className="font-semibold text-slate-900">{formData.fullName}</strong>
          ) : (
            <span className="font-normal text-rose-600 italic">Chưa có thông tin</span>
          )}
          <span className="min-w-[40px] flex-1 border-b border-dotted border-slate-300" />
        </div>

        {/* Ngày sinh & Nơi sinh */}
        <div className="grid grid-cols-1 items-baseline gap-3.5 sm:grid-cols-12">
          <div className="flex items-baseline gap-1.5 sm:col-span-6">
            <span className="shrink-0 font-medium text-slate-600">Ngày sinh:</span>
            {formData.dateOfBirth ? (
              <strong className="font-semibold text-slate-900">
                {formatDate(formData.dateOfBirth)}
              </strong>
            ) : (
              <span className="font-normal text-rose-600 italic">Chưa có thông tin</span>
            )}
            <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-300" />
          </div>
          <div className="flex items-baseline gap-1.5 sm:col-span-6">
            <span className="shrink-0 font-medium text-slate-600">Nơi sinh:</span>
            {formData.placeOfBirth ? (
              <strong className="font-semibold text-slate-900">{formData.placeOfBirth}</strong>
            ) : (
              <span className="font-normal text-slate-400 italic">Chưa cập nhật</span>
            )}
            <span className="min-w-[30px] flex-1 border-b border-dotted border-slate-300" />
          </div>
        </div>

        {/* MSSV, Lớp, Khóa học */}
        <div className="grid grid-cols-1 items-baseline gap-3.5 sm:grid-cols-12">
          <div className="flex items-baseline gap-1.5 sm:col-span-5">
            <span className="shrink-0 font-medium text-slate-600">Mã số sinh viên (MSSV):</span>
            {formData.studentCode ? (
              <strong className="font-mono font-semibold text-slate-900">
                {formData.studentCode}
              </strong>
            ) : (
              <span className="font-normal text-rose-600 italic">Chưa có thông tin</span>
            )}
            <span className="min-w-[15px] flex-1 border-b border-dotted border-slate-300" />
          </div>
          <div className="flex items-baseline gap-1.5 sm:col-span-4">
            <span className="shrink-0 font-medium text-slate-600">Lớp:</span>
            {formData.className ? (
              <strong className="font-semibold text-slate-900">{formData.className}</strong>
            ) : (
              <span className="font-normal text-rose-600 italic">Chưa có thông tin</span>
            )}
            <span className="min-w-[15px] flex-1 border-b border-dotted border-slate-300" />
          </div>
          <div className="flex items-baseline gap-1.5 sm:col-span-3">
            <span className="shrink-0 font-medium text-slate-600">Khóa học:</span>
            {formData.cohortCode ? (
              <strong className="font-semibold text-slate-900">{formData.cohortCode}</strong>
            ) : (
              <span className="font-normal text-rose-600 italic">Chưa có thông tin</span>
            )}
            <span className="min-w-[15px] flex-1 border-b border-dotted border-slate-300" />
          </div>
        </div>

        {/* Ngành đào tạo & Chuyên ngành */}
        <div className="grid grid-cols-1 items-baseline gap-3.5 sm:grid-cols-12">
          <div className="flex items-baseline gap-1.5 sm:col-span-6">
            <span className="shrink-0 font-medium text-slate-600">Ngành:</span>
            {formData.majorName ? (
              <strong className="font-semibold text-slate-900">{formData.majorName}</strong>
            ) : (
              <span className="font-normal text-rose-600 italic">Chưa có thông tin</span>
            )}
            <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-300" />
          </div>
          <div className="flex items-baseline gap-1.5 sm:col-span-6">
            <span className="shrink-0 font-medium text-slate-600">Chuyên ngành:</span>
            {formData.specialization ? (
              <strong className="font-semibold text-slate-900">{formData.specialization}</strong>
            ) : formData.majorName ? (
              <strong className="font-semibold text-slate-900">{formData.majorName}</strong>
            ) : (
              <span className="font-normal text-slate-400 italic">Chưa cập nhật</span>
            )}
            <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-300" />
          </div>
        </div>

        {/* Khoa / Viện */}
        <div className="flex items-baseline gap-1.5">
          <span className="shrink-0 font-medium text-slate-600">Khoa / Viện quản trị đào tạo:</span>
          {formData.facultyName ? (
            <strong className="font-semibold text-slate-900">{formData.facultyName}</strong>
          ) : (
            <span className="font-normal text-rose-600 italic">Chưa có thông tin</span>
          )}
          <span className="min-w-[40px] flex-1 border-b border-dotted border-slate-300" />
        </div>

        {/* Số điện thoại */}
        <div className="flex items-baseline gap-1.5">
          <span className="shrink-0 font-medium text-slate-600">Số điện thoại liên lạc:</span>
          {formData.phone ? (
            <strong className="font-semibold text-slate-900">{formData.phone}</strong>
          ) : (
            <span className="font-normal text-slate-400 italic">Chưa cập nhật</span>
          )}
          <span className="min-w-[40px] flex-1 border-b border-dotted border-slate-300" />
        </div>
      </div>

      <p className="text-xs text-slate-500">
        * Thông tin trên được đồng bộ trực tiếp từ hồ sơ sinh viên tại trường và không thể sửa trên
        đơn này. Nếu thông tin chưa chính xác, vui lòng cập nhật tại{' '}
        <Link
          href="/dashboard/profile"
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
            className="text-accent focus:ring-accent mt-0.5 size-4 rounded"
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
          <span className="mt-2 block pl-7 text-[11px] font-semibold text-rose-700">
            ⚠️ Bạn phải tích chọn cam kết tính trung thực trước khi chuyển bước.
          </span>
        )}
      </div>
    </div>
  );
}
