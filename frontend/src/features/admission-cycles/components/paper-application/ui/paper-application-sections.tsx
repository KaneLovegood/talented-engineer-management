'use client';

import {
  CheckCircle2,
  FileText,
  LoaderCircle,
  RefreshCw,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useId } from 'react';

import { DateInput } from '@/components/ui/date-input';
import { DriveSurface } from '@/components/ui/drive-surface';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  formatAttachmentSize,
  type PaperApplicationFormVM,
} from '@/features/admission-cycles/components/paper-application/hooks/use-paper-application-form';
import { cn } from '@/lib/utils';

interface PaperApplicationSectionsProps {
  vm: PaperApplicationFormVM;
}

export function PaperApplicationSections({ vm }: PaperApplicationSectionsProps) {
  const idPrefix = useId();
  const {
    fieldErrors,
    handleFileChange,
    handleRemoveFile,
    isSubmitting,
    isUploadingFile,
    scanFile,
    setField,
    uploadedAttachmentId,
    values,
  } = vm;

  const fieldId = (name: string) => `${idPrefix}-${name}`;

  return (
    <div className="space-y-4">
      {/* 1. Định danh sinh viên */}
      <DriveSurface
        as="section"
        aria-labelledby={fieldId('heading-identity')}
        className="border-drive-blue/25 bg-drive-blue-container/25 dark:border-drive-blue/30 dark:bg-drive-blue-container/20 p-4 sm:p-5"
      >
        <h3
          id={fieldId('heading-identity')}
          className="text-fg mb-3 text-sm font-semibold tracking-[-0.01em]"
        >
          Định danh sinh viên
        </h3>

        <FormField
          htmlFor={fieldId('studentCode')}
          label="Mã số sinh viên (MSSV)"
          required
          error={fieldErrors.studentCode}
          helper="Hệ thống đối chiếu tài khoản sinh viên và điều kiện dự tuyển với đợt này khi tiếp nhận."
        >
          <Input
            id={fieldId('studentCode')}
            type="text"
            autoComplete="off"
            disabled={isSubmitting}
            error={Boolean(fieldErrors.studentCode)}
            value={values.studentCode}
            onChange={(e) => setField('studentCode', e.target.value)}
            placeholder="VD: 22680915"
            className="font-mono font-semibold tracking-wide"
          />
        </FormField>
      </DriveSurface>

      {/* 2. Thông tin đơn xin xét tuyển (Phụ lục 1) */}
      <DriveSurface
        as="section"
        aria-labelledby={fieldId('heading-appendix')}
        className="bg-surface-2/55 dark:bg-surface-2/40 border-line/70 p-4 sm:p-5"
      >
        <h3
          id={fieldId('heading-appendix')}
          className="text-fg border-line/70 mb-4 border-b pb-2.5 text-sm font-semibold tracking-[-0.01em]"
        >
          Thông tin đơn xin xét tuyển (Phụ lục 1)
        </h3>

        <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 sm:grid-cols-12">
          <FormField
            htmlFor={fieldId('fullName')}
            label="Họ và tên"
            required
            error={fieldErrors.fullName}
            className="sm:col-span-7"
          >
            <Input
              id={fieldId('fullName')}
              type="text"
              disabled={isSubmitting}
              error={Boolean(fieldErrors.fullName)}
              value={values.fullName}
              onChange={(e) => setField('fullName', e.target.value)}
              placeholder="Nguyễn Văn A"
            />
          </FormField>

          <FormField
            htmlFor={fieldId('dateOfBirth')}
            label="Ngày sinh"
            required
            error={fieldErrors.dateOfBirth}
            className="sm:col-span-5"
          >
            <DateInput
              id={fieldId('dateOfBirth')}
              disabled={isSubmitting}
              error={Boolean(fieldErrors.dateOfBirth)}
              value={values.dateOfBirth}
              onChange={(val) => setField('dateOfBirth', val)}
              placeholder="dd/mm/yyyy"
            />
          </FormField>

          <FormField
            htmlFor={fieldId('placeOfBirth')}
            label="Nơi sinh"
            required
            error={fieldErrors.placeOfBirth}
            className="sm:col-span-7"
          >
            <Input
              id={fieldId('placeOfBirth')}
              type="text"
              disabled={isSubmitting}
              error={Boolean(fieldErrors.placeOfBirth)}
              value={values.placeOfBirth}
              onChange={(e) => setField('placeOfBirth', e.target.value)}
              placeholder="TP. Hồ Chí Minh"
            />
          </FormField>

          <FormField
            htmlFor={fieldId('phone')}
            label="Số điện thoại"
            required
            error={fieldErrors.phone}
            className="sm:col-span-5"
          >
            <Input
              id={fieldId('phone')}
              type="tel"
              disabled={isSubmitting}
              error={Boolean(fieldErrors.phone)}
              value={values.phone}
              onChange={(e) => setField('phone', e.target.value)}
              placeholder="0912345678"
              className="tabular-nums"
            />
          </FormField>

          <FormField
            htmlFor={fieldId('className')}
            label="Lớp"
            required
            error={fieldErrors.className}
            className="sm:col-span-4"
          >
            <Input
              id={fieldId('className')}
              type="text"
              disabled={isSubmitting}
              error={Boolean(fieldErrors.className)}
              value={values.className}
              onChange={(e) => setField('className', e.target.value)}
              placeholder="DHKTPM21A"
            />
          </FormField>

          <FormField
            htmlFor={fieldId('cohortCode')}
            label="Khóa học"
            required
            error={fieldErrors.cohortCode}
            className="sm:col-span-3"
          >
            <Input
              id={fieldId('cohortCode')}
              type="text"
              disabled={isSubmitting}
              error={Boolean(fieldErrors.cohortCode)}
              value={values.cohortCode}
              onChange={(e) => setField('cohortCode', e.target.value)}
              placeholder="K21"
              className="font-mono uppercase"
            />
          </FormField>

          <FormField
            htmlFor={fieldId('majorName')}
            label="Ngành"
            required
            error={fieldErrors.majorName}
            className="sm:col-span-5"
          >
            <Input
              id={fieldId('majorName')}
              type="text"
              disabled={isSubmitting}
              error={Boolean(fieldErrors.majorName)}
              value={values.majorName}
              onChange={(e) => setField('majorName', e.target.value)}
              placeholder="Kỹ thuật phần mềm"
            />
          </FormField>

          <FormField
            htmlFor={fieldId('specialization')}
            label="Chuyên ngành"
            error={fieldErrors.specialization}
            className="sm:col-span-6"
          >
            <Input
              id={fieldId('specialization')}
              type="text"
              disabled={isSubmitting}
              value={values.specialization}
              onChange={(e) => setField('specialization', e.target.value)}
              placeholder="Phát triển phần mềm (nếu có)"
            />
          </FormField>

          <FormField
            htmlFor={fieldId('facultyName')}
            label="Khoa / Viện"
            required
            error={fieldErrors.facultyName}
            className="sm:col-span-6"
          >
            <Input
              id={fieldId('facultyName')}
              type="text"
              disabled={isSubmitting}
              error={Boolean(fieldErrors.facultyName)}
              value={values.facultyName}
              onChange={(e) => setField('facultyName', e.target.value)}
              placeholder="Khoa Công nghệ Thông tin"
            />
          </FormField>
        </div>
      </DriveSurface>

      {/* 3. Kết quả học tập, rèn luyện & thành tích */}
      <DriveSurface
        as="section"
        aria-labelledby={fieldId('heading-results')}
        className="bg-surface-2/55 dark:bg-surface-2/40 border-line/70 p-4 sm:p-5"
      >
        <h3
          id={fieldId('heading-results')}
          className="text-fg border-line/70 mb-4 border-b pb-2.5 text-sm font-semibold tracking-[-0.01em]"
        >
          Kết quả học tập &amp; Thành tích
        </h3>

        <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 sm:grid-cols-2">
          <FormField
            htmlFor={fieldId('academicResult')}
            label="Kết quả học tập"
            required
            error={fieldErrors.academicResult}
          >
            <Input
              id={fieldId('academicResult')}
              type="text"
              disabled={isSubmitting}
              error={Boolean(fieldErrors.academicResult)}
              value={values.academicResult}
              onChange={(e) => setField('academicResult', e.target.value)}
              placeholder="VD: GPA tích lũy 3.65 (Xuất sắc)"
            />
          </FormField>

          <FormField
            htmlFor={fieldId('conductResult')}
            label="Kết quả rèn luyện"
            required
            error={fieldErrors.conductResult}
          >
            <Input
              id={fieldId('conductResult')}
              type="text"
              disabled={isSubmitting}
              error={Boolean(fieldErrors.conductResult)}
              value={values.conductResult}
              onChange={(e) => setField('conductResult', e.target.value)}
              placeholder="VD: Điểm rèn luyện 92 (Xuất sắc)"
            />
          </FormField>

          <FormField
            htmlFor={fieldId('languageCertificate')}
            label="Chứng chỉ ngoại ngữ"
            className="sm:col-span-2"
          >
            <Input
              id={fieldId('languageCertificate')}
              type="text"
              disabled={isSubmitting}
              value={values.languageCertificate}
              onChange={(e) => setField('languageCertificate', e.target.value)}
              placeholder="VD: IELTS 7.0 / TOEIC 850 (tùy chọn)"
            />
          </FormField>

          <FormField
            htmlFor={fieldId('academicAchievements')}
            label="Thành tích học thuật, nghiên cứu khoa học"
            className="sm:col-span-2"
          >
            <Textarea
              id={fieldId('academicAchievements')}
              rows={2}
              disabled={isSubmitting}
              value={values.academicAchievements}
              onChange={(e) => setField('academicAchievements', e.target.value)}
              placeholder="Giải thưởng NCKH sinh viên, Olympic, bài báo, chứng chỉ..."
            />
          </FormField>
        </div>

        <div
          className={cn(
            'mt-4 rounded-xl border px-3.5 py-3 transition-colors',
            fieldErrors.commitmentAccepted
              ? 'border-danger/50 bg-danger-soft/60'
              : 'border-line/70 bg-drive-surface',
          )}
        >
          <label
            htmlFor={fieldId('commitment')}
            className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed sm:text-[13px]"
          >
            <input
              id={fieldId('commitment')}
              type="checkbox"
              disabled={isSubmitting}
              checked={values.commitmentAccepted}
              onChange={(e) => setField('commitmentAccepted', e.target.checked)}
              className="accent-drive-blue mt-0.5 size-4 shrink-0 cursor-pointer rounded"
            />
            <span className="text-fg">
              Sinh viên đã ký cam kết tính trung thực của các thông tin trong đơn{' '}
              <span className="text-danger">*</span>
            </span>
          </label>
          {fieldErrors.commitmentAccepted ? (
            <p role="alert" className="text-danger mt-1.5 pl-6.5 text-xs font-medium">
              {fieldErrors.commitmentAccepted}
            </p>
          ) : null}
        </div>
      </DriveSurface>

      {/* 4. Bản scan đơn đã ký & Ghi chú tiếp nhận */}
      <DriveSurface
        as="section"
        aria-labelledby={fieldId('heading-scan')}
        className="bg-surface-2/55 dark:bg-surface-2/40 border-line/70 p-4 sm:p-5"
      >
        <h3
          id={fieldId('heading-scan')}
          className="text-fg border-line/70 mb-4 border-b pb-2.5 text-sm font-semibold tracking-[-0.01em]"
        >
          Bản scan đơn đã ký &amp; Ghi chú
        </h3>

        <div className="space-y-4">
          <FormField
            label="Tệp scan đơn giấy"
            helper="Định dạng hỗ trợ: PDF, PNG, JPG (tùy chọn)."
          >
            {scanFile ? (
              <div className="border-line/80 bg-drive-surface flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="bg-drive-blue-container text-drive-blue grid size-9 shrink-0 place-items-center rounded-xl">
                    {isUploadingFile ? (
                      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <FileText className="size-4" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-fg truncate text-sm font-medium">{scanFile.name}</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
                      {formatAttachmentSize(scanFile.size) ? (
                        <span className="text-fg-subtle tabular-nums">
                          {formatAttachmentSize(scanFile.size)}
                        </span>
                      ) : null}
                      {isUploadingFile ? (
                        <span className="text-drive-blue font-medium">Đang tải lên...</span>
                      ) : uploadedAttachmentId ? (
                        <span className="text-ok inline-flex items-center gap-1 font-medium">
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          Đã tải lên
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <label
                    className={cn(
                      'border-line-strong text-fg hover:bg-surface-2 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors',
                      (isUploadingFile || isSubmitting) && 'pointer-events-none opacity-50',
                    )}
                  >
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    <span>Đổi tệp</span>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg"
                      disabled={isUploadingFile || isSubmitting}
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={isUploadingFile || isSubmitting}
                    onClick={handleRemoveFile}
                    aria-label="Gỡ tệp scan"
                    title="Gỡ tệp scan"
                    className="text-fg-muted hover:bg-danger-soft hover:text-danger focus-visible:ring-drive-blue/40 grid size-8 cursor-pointer place-items-center rounded-full transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-50"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <label
                className={cn(
                  'border-line-strong/80 bg-drive-surface hover:border-drive-blue/60 hover:bg-drive-blue-container/15 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed px-4 py-3.5 transition-colors',
                  isSubmitting && 'pointer-events-none opacity-50',
                )}
              >
                <span className="bg-drive-blue-container/70 text-drive-blue grid size-9 shrink-0 place-items-center rounded-xl">
                  <UploadCloud className="size-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-fg text-sm font-medium">
                    Chọn tệp scan đơn xin xét tuyển đã ký
                  </p>
                  <p className="text-fg-muted mt-0.5 text-xs">Nhấn để tải tệp PDF hoặc ảnh chụp đơn</p>
                </div>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  disabled={isSubmitting}
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            )}
          </FormField>

          <FormField htmlFor={fieldId('note')} label="Ghi chú tiếp nhận">
            <Textarea
              id={fieldId('note')}
              rows={2}
              disabled={isSubmitting}
              value={values.note}
              onChange={(e) => setField('note', e.target.value)}
              placeholder="Ghi chú thêm của cán bộ tiếp nhận (nếu có)..."
            />
          </FormField>
        </div>
      </DriveSurface>
    </div>
  );
}
