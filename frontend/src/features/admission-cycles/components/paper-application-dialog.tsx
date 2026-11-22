'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, FileUp, LoaderCircle, UploadCloud, UserPlus, X } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { DateInput } from '@/components/ui/date-input';
import { uploadAchievementAttachment } from '@/features/achievements/api/achievements.api';
import {
  admissionCycleErrorMessage,
  recordPaperApplication,
} from '@/features/admission-cycles/api/admission-cycles.api';
import { admissionCycleQueryKeys } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import type {
  ApplicationFormFields,
  RecordPaperApplicationInput,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { notification } from '@/lib/notification';

interface PaperApplicationDialogProps {
  cycleId: string;
  cycleName: string;
  isOpen: boolean;
  onClose: () => void;
  initialStudentCode?: string;
}

export function PaperApplicationDialog({
  cycleId,
  cycleName,
  isOpen,
  onClose,
  initialStudentCode = '',
}: PaperApplicationDialogProps) {
  const queryClient = useQueryClient();

  const [studentCode, setStudentCode] = useState(initialStudentCode);

  React.useEffect(() => {
    if (initialStudentCode) {
      setStudentCode(initialStudentCode);
    }
  }, [initialStudentCode]);
  const [fullName, setFullName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [placeOfBirth, setPlaceOfBirth] = useState('');
  const [className, setClassName] = useState('');
  const [cohortCode, setCohortCode] = useState('K19');
  const [majorName, setMajorName] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [facultyName, setFacultyName] = useState('');
  const [phone, setPhone] = useState('');
  const [academicResult, setAcademicResult] = useState('');
  const [languageCertificate, setLanguageCertificate] = useState('');
  const [conductResult, setConductResult] = useState('');
  const [academicAchievements, setAcademicAchievements] = useState('');
  const [commitmentAccepted, setCommitmentAccepted] = useState(true);

  const [scanFile, setScanFile] = useState<File | null>(null);
  const [uploadedAttachmentId, setUploadedAttachmentId] = useState<string | null>(null);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [note, setNote] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const recordMutation = useMutation({
    mutationFn: (input: RecordPaperApplicationInput) => recordPaperApplication(cycleId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications', cycleId] });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      notification.success('Đã tiếp nhận và ghi nhận hồ sơ giấy thành công.');
      onClose();
    },
    onError: (error) => {
      const msg = admissionCycleErrorMessage(error);
      setErrorMessage(msg);
      notification.error(msg);
    },
  });

  if (!isOpen) {
    return null;
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    setScanFile(file);
    setIsUploadingFile(true);
    setErrorMessage(null);
    try {
      const res = await uploadAchievementAttachment(file);
      setUploadedAttachmentId(res.id);
      notification.success('Đã tải lên bản scan đơn giấy.');
    } catch {
      setErrorMessage('Không thể tải tệp lên máy chủ. Vui lòng thử lại.');
    } finally {
      setIsUploadingFile(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    if (!studentCode.trim()) {
      setErrorMessage('Vui lòng nhập Mã số sinh viên (MSSV).');
      return;
    }
    if (
      !fullName.trim() ||
      !dateOfBirth ||
      !placeOfBirth.trim() ||
      !className.trim() ||
      !majorName.trim() ||
      !facultyName.trim() ||
      !phone.trim()
    ) {
      setErrorMessage('Vui lòng điền đầy đủ các thông tin cá nhân bắt buộc trong đơn.');
      return;
    }
    if (!academicResult.trim() || !conductResult.trim()) {
      setErrorMessage('Vui lòng nhập kết quả học tập và kết quả rèn luyện.');
      return;
    }
    if (!commitmentAccepted) {
      setErrorMessage('Đơn xin xét tuyển phải có cam kết được chấp thuận.');
      return;
    }

    const applicationForm: ApplicationFormFields = {
      academicAchievements: academicAchievements.trim() || undefined,
      academicResult: academicResult.trim(),
      className: className.trim(),
      cohortCode: cohortCode.trim(),
      commitmentAccepted,
      conductResult: conductResult.trim(),
      dateOfBirth,
      facultyName: facultyName.trim(),
      fullName: fullName.trim(),
      languageCertificate: languageCertificate.trim() || undefined,
      majorName: majorName.trim(),
      phone: phone.trim(),
      placeOfBirth: placeOfBirth.trim(),
      specialization: specialization.trim() || undefined,
      studentCode: studentCode.trim().toLowerCase(),
    };

    recordMutation.mutate({
      applicationForm,
      note: note.trim() || undefined,
      paperFormAttachmentId: uploadedAttachmentId ?? undefined,
      studentCode: studentCode.trim(),
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="paper-dialog-title"
      className="animate-in fade-in bg-fg/50 fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <section
        onClick={(e) => e.stopPropagation()}
        className="animate-in zoom-in-95 flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="border-line flex items-center justify-between border-b bg-slate-50/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="bg-accent-soft text-accent grid size-10 place-items-center rounded-xl">
              <UserPlus className="size-5" />
            </span>
            <div>
              <h2 id="paper-dialog-title" className="text-fg text-lg font-bold">
                Tiếp nhận hồ sơ giấy (Nhập hộ)
              </h2>
              <p className="text-fg-muted text-xs">
                Dành cho Cán bộ tiếp nhận hồ sơ trực tiếp tại Văn phòng Khoa:{' '}
                <span className="font-semibold text-slate-800">{cycleName}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700"
            aria-label="Đóng"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Body Form */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto p-6">
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Student code lookup */}
          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4">
            <label className="text-accent block text-xs font-bold">
              MÃ SỐ SINH VIÊN (MSSV) <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              value={studentCode}
              onChange={(e) => {
                setStudentCode(e.target.value);
              }}
              placeholder="VD: 20012345"
              className="border-line-strong focus:border-accent mt-1.5 h-10 w-full rounded-lg border bg-white px-3 font-mono text-sm font-semibold focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-600">
              Hệ thống sẽ kiểm tra tài khoản sinh viên và điều kiện dự tuyển của sinh viên này đối
              với đợt xét tuyển.
            </p>
          </div>

          {/* PHỤ LỤC 1 Section */}
          <div className="space-y-4 rounded-xl border border-slate-200 p-4">
            <h3 className="border-b pb-2 text-xs font-bold tracking-wider text-slate-700 uppercase">
              Thông tin Đơn xin xét tuyển (PHỤ LỤC 1)
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Họ và tên <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nguyễn Văn A"
                  className="focus:border-accent mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Ngày sinh <span className="text-rose-600">*</span>
                </label>
                <DateInput
                  value={dateOfBirth}
                  onChange={(val) => setDateOfBirth(val)}
                  placeholder="dd/mm/yyyy"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Nơi sinh <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={placeOfBirth}
                  onChange={(e) => setPlaceOfBirth(e.target.value)}
                  placeholder="TP. Hồ Chí Minh"
                  className="focus:border-accent mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Lớp <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="DHKTPM19A"
                  className="focus:border-accent mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Khóa học <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={cohortCode}
                  onChange={(e) => setCohortCode(e.target.value)}
                  placeholder="K19"
                  className="focus:border-accent mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Số điện thoại <span className="text-rose-600">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0912345678"
                  className="focus:border-accent mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Ngành <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={majorName}
                  onChange={(e) => setMajorName(e.target.value)}
                  placeholder="Kỹ thuật phần mềm"
                  className="focus:border-accent mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Chuyên ngành</label>
                <input
                  type="text"
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  placeholder="Phát triển phần mềm"
                  className="focus:border-accent mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700">
                  Khoa / Viện <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={facultyName}
                  onChange={(e) => setFacultyName(e.target.value)}
                  placeholder="Khoa Công nghệ Thông tin"
                  className="focus:border-accent mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Kết quả học tập <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={academicResult}
                  onChange={(e) => setAcademicResult(e.target.value)}
                  placeholder="VD: Điểm trung bình tích lũy: 3.65 (Xuất sắc)"
                  className="focus:border-accent mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Kết quả rèn luyện <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={conductResult}
                  onChange={(e) => setConductResult(e.target.value)}
                  placeholder="VD: Điểm rèn luyện: 92 (Xuất sắc)"
                  className="focus:border-accent mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Chứng chỉ ngoại ngữ
                </label>
                <input
                  type="text"
                  value={languageCertificate}
                  onChange={(e) => setLanguageCertificate(e.target.value)}
                  placeholder="VD: IELTS 7.0 / TOEIC 850"
                  className="focus:border-accent mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Thành tích học thuật, nghiên cứu khoa học
                </label>
                <textarea
                  value={academicAchievements}
                  onChange={(e) => setAcademicAchievements(e.target.value)}
                  rows={2}
                  placeholder="Các giải thưởng sinh viên nghiên cứu khoa học, Olympic, chứng chỉ..."
                  className="focus:border-accent mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="commitment"
                  checked={commitmentAccepted}
                  onChange={(e) => setCommitmentAccepted(e.target.checked)}
                  className="text-accent size-4 rounded"
                />
                <label htmlFor="commitment" className="cursor-pointer text-xs text-slate-700">
                  Sinh viên đã ký cam kết tính trung thực của các thông tin trong đơn
                </label>
              </div>
            </div>
          </div>

          {/* Paper scan upload & Note */}
          <div className="space-y-3 rounded-xl border border-slate-200 p-4">
            <h3 className="text-xs font-bold tracking-wider text-slate-700 uppercase">
              Tệp scan Đơn xin xét tuyển đã ký
            </h3>

            <div className="flex items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <UploadCloud className="text-accent size-4" />
                <span>{scanFile ? scanFile.name : 'Chọn tệp scan đơn (PDF / Hình ảnh)'}</span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              {isUploadingFile && <LoaderCircle className="text-accent size-4 animate-spin" />}
              {uploadedAttachmentId && (
                <span className="text-xs font-semibold text-emerald-700">✓ Đã tải tệp lên</span>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Ghi chú tiếp nhận</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ghi chú thêm của cán bộ tiếp nhận (nếu có)..."
                className="focus:border-accent mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={recordMutation.isPending || isUploadingFile}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={recordMutation.isPending || isUploadingFile || !studentCode.trim()}
              className="bg-accent hover:bg-accent-strong text-white"
            >
              {recordMutation.isPending ? (
                <>
                  <LoaderCircle className="mr-2 size-4 animate-spin" /> Đang ghi nhận...
                </>
              ) : (
                <>
                  <FileUp className="mr-1.5 size-4" /> Tiếp nhận & Nộp hồ sơ giấy
                </>
              )}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
