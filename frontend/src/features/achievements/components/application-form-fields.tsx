'use client';

import { Award, BookOpen, Building2, CheckSquare, FileText, Info, Phone, Sparkles, User } from 'lucide-react';
import React from 'react';

import type { ApplicationFormPrefillResponse } from '@/features/achievements/types/achievement.types';

export interface ApplicationFormData {
  academicAchievements?: string;
  academicResult: string;
  className: string;
  cohortCode: string;
  commitmentAccepted: boolean;
  conductResult: string;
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
}

function SourceBadge({ source }: { source?: 'USER' | 'ACHIEVEMENT' | 'PROGRAM' | null }) {
  if (!source) return null;
  const labels: Record<'USER' | 'ACHIEVEMENT' | 'PROGRAM', { bg: string; text: string }> = {
    ACHIEVEMENT: { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', text: 'Tự động lấy từ thành tích' },
    PROGRAM: { bg: 'bg-blue-50 text-blue-700 border-blue-200', text: 'Thông tin theo chương trình' },
    USER: { bg: 'bg-indigo-50 text-indigo-700 border-indigo-200', text: 'Tài khoản sinh viên' },
  };
  const config = labels[source];
  if (!config) return null;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${config.bg}`}
    >
      <Sparkles className="size-2.5" /> {config.text}
    </span>
  );
}

export function ApplicationFormFields({
  formData,
  onChange,
  prefill,
  readOnly = false,
}: ApplicationFormFieldsProps) {
  return (
    <div className="space-y-6">
      {/* Intro banner */}
      <div className="rounded-xl border border-blue-200/80 bg-blue-50/60 p-4 text-xs leading-relaxed text-blue-900">
        <div className="flex items-start gap-2.5">
          <Info className="size-4 shrink-0 mt-0.5 text-[#002b6b]" />
          <div>
            <p className="font-bold text-[#002b6b]">Đơn xin xét tuyển chương trình Kỹ sư tài năng (PHỤ LỤC 1)</p>
            <p className="mt-1 text-slate-600">
              Hệ thống đã tự động điền sẵn các thông tin từ tài khoản và các thành tích học tập, rèn luyện bạn đã khai báo. Bạn có thể kiểm tra và chỉnh sửa lại các trường thông tin trước khi nộp.
            </p>
          </div>
        </div>
      </div>

      {/* Section 1: Thông tin nhân thân & Đào tạo */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#002b6b] border-b pb-2 flex items-center gap-2">
          <User className="size-4" /> 1. Thông tin sinh viên
        </h3>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                Tôi tên là <span className="text-rose-600">*</span>
              </label>
              <SourceBadge source={prefill?.fullName?.source} />
            </div>
            <input
              type="text"
              required
              disabled={readOnly}
              value={formData.fullName ?? ''}
              onChange={(e) => onChange('fullName', e.target.value)}
              placeholder="Nguyễn Văn A"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#002b6b] focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                Ngày sinh <span className="text-rose-600">*</span>
              </label>
              <SourceBadge source={prefill?.dateOfBirth?.source} />
            </div>
            <input
              type="date"
              required
              disabled={readOnly}
              value={formData.dateOfBirth ?? ''}
              onChange={(e) => onChange('dateOfBirth', e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#002b6b] focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                Nơi sinh <span className="text-rose-600">*</span>
              </label>
              <SourceBadge source={prefill?.placeOfBirth?.source} />
            </div>
            <input
              type="text"
              required
              disabled={readOnly}
              value={formData.placeOfBirth ?? ''}
              onChange={(e) => onChange('placeOfBirth', e.target.value)}
              placeholder="TP. Hồ Chí Minh"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#002b6b] focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                Mã số sinh viên (MSSV) <span className="text-rose-600">*</span>
              </label>
              <SourceBadge source={prefill?.studentCode?.source} />
            </div>
            <input
              type="text"
              required
              disabled={readOnly}
              value={formData.studentCode ?? ''}
              onChange={(e) => onChange('studentCode', e.target.value)}
              placeholder="20012345"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm font-semibold focus:border-[#002b6b] focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                Lớp <span className="text-rose-600">*</span>
              </label>
              <SourceBadge source={prefill?.className?.source} />
            </div>
            <input
              type="text"
              required
              disabled={readOnly}
              value={formData.className ?? ''}
              onChange={(e) => onChange('className', e.target.value)}
              placeholder="DHKTPM19A"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#002b6b] focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                Khóa học <span className="text-rose-600">*</span>
              </label>
              <SourceBadge source={prefill?.cohortCode?.source} />
            </div>
            <input
              type="text"
              required
              disabled={readOnly}
              value={formData.cohortCode ?? ''}
              onChange={(e) => onChange('cohortCode', e.target.value)}
              placeholder="K19"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#002b6b] focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                Ngành <span className="text-rose-600">*</span>
              </label>
              <SourceBadge source={prefill?.majorName?.source} />
            </div>
            <input
              type="text"
              required
              disabled={readOnly}
              value={formData.majorName ?? ''}
              onChange={(e) => onChange('majorName', e.target.value)}
              placeholder="Kỹ thuật phần mềm"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#002b6b] focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                Chuyên ngành
              </label>
              <SourceBadge source={prefill?.specialization?.source} />
            </div>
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
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                Số điện thoại liên lạc <span className="text-rose-600">*</span>
              </label>
              <SourceBadge source={prefill?.phone?.source} />
            </div>
            <input
              type="tel"
              required
              disabled={readOnly}
              value={formData.phone ?? ''}
              onChange={(e) => onChange('phone', e.target.value)}
              placeholder="0912345678"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#002b6b] focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                Khoa / Viện quản trị đào tạo <span className="text-rose-600">*</span>
              </label>
              <SourceBadge source={prefill?.facultyName?.source} />
            </div>
            <input
              type="text"
              required
              disabled={readOnly}
              value={formData.facultyName ?? ''}
              onChange={(e) => onChange('facultyName', e.target.value)}
              placeholder="Khoa Công nghệ Thông tin"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#002b6b] focus:outline-none disabled:bg-slate-50"
            />
          </div>
        </div>
      </div>

      {/* Section 2: Kết quả học tập & Rèn luyện */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#002b6b] border-b pb-2 flex items-center gap-2">
          <BookOpen className="size-4" /> 2. Kết quả học tập và rèn luyện
        </h3>

        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                Kết quả học tập <span className="text-rose-600">*</span>
              </label>
              <SourceBadge source={prefill?.academicResult?.source} />
            </div>
            <input
              type="text"
              required
              disabled={readOnly}
              value={formData.academicResult ?? ''}
              onChange={(e) => onChange('academicResult', e.target.value)}
              placeholder="VD: Điểm trung bình tích lũy: 3.65 (Xuất sắc) - Số tín chỉ tích lũy: 45"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#002b6b] focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                Kết quả rèn luyện <span className="text-rose-600">*</span>
              </label>
              <SourceBadge source={prefill?.conductResult?.source} />
            </div>
            <input
              type="text"
              required
              disabled={readOnly}
              value={formData.conductResult ?? ''}
              onChange={(e) => onChange('conductResult', e.target.value)}
              placeholder="VD: 92 điểm - Loại Xuất sắc"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#002b6b] focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                Chứng chỉ ngoại ngữ (Nếu có)
              </label>
              <SourceBadge source={prefill?.languageCertificate?.source} />
            </div>
            <input
              type="text"
              disabled={readOnly}
              value={formData.languageCertificate ?? ''}
              onChange={(e) => onChange('languageCertificate', e.target.value)}
              placeholder="VD: IELTS 7.0 / TOEIC 850 / VSTEP B2"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#002b6b] focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                Thành tích học thuật, nghiên cứu khoa học, khen thưởng (Nếu có)
              </label>
              <SourceBadge source={prefill?.academicAchievements?.source} />
            </div>
            <textarea
              disabled={readOnly}
              rows={3}
              value={formData.academicAchievements ?? ''}
              onChange={(e) => onChange('academicAchievements', e.target.value)}
              placeholder="Nêu các giải thưởng NCKH, Olympic tin học/toán học, bài báo hoặc khen thưởng cấp trường..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm focus:border-[#002b6b] focus:outline-none disabled:bg-slate-50"
            />
          </div>
        </div>
      </div>

      {/* Section 3: Cam kết */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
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
            <strong className="text-slate-900 font-bold">Cam kết tính trung thực: </strong>
            Tôi xin cam đoan những lời khai trên là hoàn toàn đúng sự thật. Nếu có bất kỳ sự gian lận hay sai lệch nào về thành tích và kết quả học tập, tôi xin hoàn toàn chịu trách nhiệm trước Hội đồng xét tuyển và Nhà trường.
          </span>
        </label>
      </div>
    </div>
  );
}

