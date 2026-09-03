'use client';

import { Info, User } from 'lucide-react';
import React from 'react';

import { DateInput } from '@/components/ui/date-input';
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

export function ApplicationFormFields({
  formData,
  onChange,
  prefill,
  readOnly = false,
  showValidationErrors = false,
}: ApplicationFormFieldsProps) {
  void prefill;

  const isMissing = (val: unknown) =>
    showValidationErrors && (!val || (typeof val === 'string' && !val.trim()));

  const inputClass = (fieldVal: unknown, extra = '') =>
    `mt-1.5 h-10 w-full rounded-lg border px-3 text-sm transition focus:outline-none disabled:bg-slate-50 ${
      isMissing(fieldVal)
        ? 'border-rose-400 bg-rose-50/30 focus:border-rose-500 focus:ring-2 focus:ring-rose-200'
        : 'border-slate-300 focus:border-[#002b6b] focus:ring-2 focus:ring-[#002b6b]/20'
    } ${extra}`;

  return (
    <div className="space-y-6">
      {/* Intro banner */}
      <div className="rounded-xl border border-blue-200/80 bg-blue-50/60 p-4 text-xs leading-relaxed text-blue-900">
        <div className="flex items-start gap-2.5">
          <Info className="size-4 shrink-0 mt-0.5 text-[#002b6b]" />
          <div>
            <p className="font-bold text-[#002b6b]">Đơn xin xét tuyển chương trình Kỹ sư tài năng (PHỤ LỤC 1)</p>
            <p className="mt-1 text-slate-600">
              Vui lòng điền đầy đủ tất cả các trường thông tin bắt buộc <span className="text-rose-600 font-bold">(*)</span> và xác nhận cam kết trước khi chuyển sang bước tiếp theo.
            </p>
          </div>
        </div>
      </div>

      {showValidationErrors && (
        <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs text-rose-800 animate-in fade-in">
          ⚠️ <strong>Chưa đủ thông tin:</strong> Vui lòng điền đầy đủ tất cả các trường có dấu sao (*) màu đỏ và tích xác nhận cam kết tính trung thực.
        </div>
      )}

      {/* Section 1: Thông tin sinh viên */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#002b6b] border-b pb-2 flex items-center gap-2">
          <User className="size-4" /> Thông tin sinh viên
        </h3>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Tôi tên là <span className="text-rose-600 font-bold">*</span>
            </label>
            <input
              type="text"
              required
              disabled={readOnly}
              value={formData.fullName ?? ''}
              onChange={(e) => onChange('fullName', e.target.value)}
              placeholder="Nguyễn Văn A"
              className={inputClass(formData.fullName)}
            />
            {isMissing(formData.fullName) && (
              <span className="mt-1 block text-[11px] font-medium text-rose-600">Vui lòng nhập họ và tên</span>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Ngày sinh <span className="text-rose-600 font-bold">*</span>
            </label>
            <DateInput
              disabled={readOnly}
              value={formData.dateOfBirth ? formData.dateOfBirth.slice(0, 10) : ''}
              onChange={(val) => onChange('dateOfBirth', val)}
              error={isMissing(formData.dateOfBirth)}
            />
            {isMissing(formData.dateOfBirth) && (
              <span className="mt-1 block text-[11px] font-medium text-rose-600">Vui lòng chọn ngày sinh</span>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Nơi sinh
            </label>
            <input
              type="text"
              disabled={readOnly}
              value={formData.placeOfBirth ?? ''}
              onChange={(e) => onChange('placeOfBirth', e.target.value)}
              placeholder="TP. Hồ Chí Minh"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#002b6b] focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Mã số sinh viên (MSSV) <span className="text-rose-600 font-bold">*</span>
            </label>
            <input
              type="text"
              required
              disabled={readOnly}
              value={formData.studentCode ?? ''}
              onChange={(e) => onChange('studentCode', e.target.value)}
              placeholder="20012345"
              className={inputClass(formData.studentCode, 'font-mono font-semibold')}
            />
            {isMissing(formData.studentCode) && (
              <span className="mt-1 block text-[11px] font-medium text-rose-600">Vui lòng nhập MSSV</span>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Lớp <span className="text-rose-600 font-bold">*</span>
            </label>
            <input
              type="text"
              required
              disabled={readOnly}
              value={formData.className ?? ''}
              onChange={(e) => onChange('className', e.target.value)}
              placeholder="DHKTPM19A"
              className={inputClass(formData.className)}
            />
            {isMissing(formData.className) && (
              <span className="mt-1 block text-[11px] font-medium text-rose-600">Vui lòng nhập lớp</span>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Khóa học <span className="text-rose-600 font-bold">*</span>
            </label>
            <input
              type="text"
              required
              disabled={readOnly}
              value={formData.cohortCode ?? ''}
              onChange={(e) => onChange('cohortCode', e.target.value)}
              placeholder="K19"
              className={inputClass(formData.cohortCode)}
            />
            {isMissing(formData.cohortCode) && (
              <span className="mt-1 block text-[11px] font-medium text-rose-600">Vui lòng nhập khóa học</span>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Ngành <span className="text-rose-600 font-bold">*</span>
            </label>
            <input
              type="text"
              required
              disabled={readOnly}
              value={formData.majorName ?? ''}
              onChange={(e) => onChange('majorName', e.target.value)}
              placeholder="Kỹ thuật phần mềm"
              className={inputClass(formData.majorName)}
            />
            {isMissing(formData.majorName) && (
              <span className="mt-1 block text-[11px] font-medium text-rose-600">Vui lòng nhập ngành học</span>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Chuyên ngành
            </label>
            <input
              type="text"
              disabled={readOnly}
              value={formData.specialization ?? ''}
              onChange={(e) => onChange('specialization', e.target.value)}
              placeholder="Phát triển phần mềm"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#002b6b] focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Số điện thoại liên lạc
            </label>
            <input
              type="tel"
              disabled={readOnly}
              value={formData.phone ?? ''}
              onChange={(e) => onChange('phone', e.target.value)}
              placeholder="0912345678"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#002b6b] focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-700">
              Khoa / Viện quản trị đào tạo <span className="text-rose-600 font-bold">*</span>
            </label>
            <input
              type="text"
              required
              disabled={readOnly}
              value={formData.facultyName ?? ''}
              onChange={(e) => onChange('facultyName', e.target.value)}
              placeholder="Khoa Công nghệ Thông tin"
              className={inputClass(formData.facultyName)}
            />
            {isMissing(formData.facultyName) && (
              <span className="mt-1 block text-[11px] font-medium text-rose-600">Vui lòng nhập Khoa / Viện</span>
            )}
          </div>
        </div>
      </div>

      {/* Section 2: Cam kết */}
      <div
        className={`rounded-xl border p-4 transition ${
          showValidationErrors && !formData.commitmentAccepted
            ? 'border-rose-300 bg-rose-50/60 ring-1 ring-rose-200'
            : 'border-slate-200 bg-slate-50/70'
        }`}
      >
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            required
            disabled={readOnly}
            checked={Boolean(formData.commitmentAccepted)}
            onChange={(e) => onChange('commitmentAccepted', e.target.checked)}
            className="size-4 mt-0.5 rounded text-[#002b6b] focus:ring-[#002b6b]"
          />
          <span className="text-xs leading-relaxed text-slate-700">
            <strong className="text-slate-900 font-bold">Cam kết tính trung thực <span className="text-rose-600">*</span>: </strong>
            Tôi xin cam đoan những lời khai trên là hoàn toàn đúng sự thật. Nếu có bất kỳ sự gian lận hay sai lệch nào về thành tích và kết quả học tập, tôi xin hoàn toàn chịu trách nhiệm trước Hội đồng xét tuyển và Nhà trường.
          </span>
        </label>
        {showValidationErrors && !formData.commitmentAccepted && (
          <span className="mt-2 block pl-7 text-[11px] font-semibold text-rose-700">
            ⚠️ Bạn phải tích chọn cam kết tính trung thực trước khi chuyển bước.
          </span>
        )}
      </div>
    </div>
  );
}

