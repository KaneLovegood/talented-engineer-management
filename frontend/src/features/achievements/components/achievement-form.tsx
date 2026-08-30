'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { FileCheck2, FileUp, LoaderCircle, Save, Send, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { type Resolver, useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';

import type {
  AchievementAttachment,
  AchievementAttributeField,
  AchievementInput,
  AchievementType,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { notification, notifyApiError } from '@/lib/notification';

interface AchievementFormValues {
  achievementTypeId: string;
  title: string;
  issuer: string;
  issuedDate: string;
  numericValue: string;
  textValue: string;
  level: string;
  attributes: Record<string, unknown>;
}

const inputClassName =
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm text-[#191c1e] outline-none transition focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20 disabled:bg-[#eceef1]';
const labelClassName = 'mb-1.5 block text-[12px] font-semibold text-[#434651]';

function fieldSchema(field: AchievementAttributeField): z.ZodType {
  let schema: z.ZodType =
    field.type === 'number'
      ? z.coerce.number({ error: `${field.label} phải là số hợp lệ.` })
      : z.string();
  if (field.type === 'select' && field.options?.length) {
    schema = z.string().refine((value) => field.options?.includes(value), {
      message: `${field.label} không hợp lệ.`,
    });
  }
  if (field.required) {
    schema = schema.refine((value) => value !== '' && value !== null && value !== undefined, {
      message: `Vui lòng nhập ${field.label.toLowerCase()}.`,
    });
  } else {
    schema = schema.optional();
  }
  return schema;
}

function buildFormSchema(fields: AchievementAttributeField[]) {
  try {
    if (!Array.isArray(fields)) {
      throw new Error('attributesSchema must be an array');
    }
    const attributeShape: Record<string, z.ZodType> = {};
    for (const field of fields) {
      if (!field?.key || !field.label || !field.type) {
        throw new Error('Invalid attribute field');
      }
      attributeShape[field.key] = fieldSchema(field);
    }
    return z.object({
      achievementTypeId: z.string().min(1, 'Vui lòng chọn loại thành tích.'),
      title: z.string().trim().min(1, 'Vui lòng nhập tên thành tích.').max(200),
      issuer: z.string().trim().min(1, 'Vui lòng nhập đơn vị cấp.').max(200),
      issuedDate: z.string().min(1, 'Vui lòng chọn ngày cấp.'),
      numericValue: z.string(),
      textValue: z.string(),
      level: z.string(),
      attributes: z.object(attributeShape),
    });
  } catch (error) {
    console.error('Invalid achievement attributes schema', error);
    return z.object({
      achievementTypeId: z.string().min(1),
      title: z.string().trim().min(1, 'Vui lòng nhập tên thành tích.'),
      issuer: z.string().trim().min(1, 'Vui lòng nhập đơn vị cấp.'),
      issuedDate: z.string().min(1, 'Vui lòng chọn ngày cấp.'),
      numericValue: z.string(),
      textValue: z.string(),
      level: z.string(),
      attributes: z.object({}),
    });
  }
}

export function AchievementForm({
  achievement,
  achievementTypes,
  directSubmission = false,
  initialAttachment = null,
  initialInput,
  onCancel,
  onSave,
  onUploadAttachment,
}: {
  achievement: StudentAchievement | null;
  achievementTypes: AchievementType[];
  directSubmission?: boolean;
  initialAttachment?: AchievementAttachment | null;
  initialInput?: AchievementInput | null;
  onCancel: () => void;
  onSave: (
    input: AchievementInput,
    id?: string,
    evidence?: { attachmentId?: string },
  ) => Promise<void>;
  onUploadAttachment?: (
    file: File,
    onProgress: (percentage: number) => void,
  ) => Promise<AchievementAttachment>;
}) {
  const selectedInitialType =
    achievement?.achievementType.id ??
    initialInput?.achievementTypeId ??
    achievementTypes[0]?.id ??
    '';
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadedAttachment, setUploadedAttachment] = useState<AchievementAttachment | null>(
    initialAttachment,
  );
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const dynamicResolver: Resolver<AchievementFormValues> = (values, context, options) => {
    const type = achievementTypes.find((item) => item.id === values.achievementTypeId);
    let fields = type?.attributesSchema ?? [];
    const version = achievement?.attributesSchemaVersion ?? type?.currentSchemaVersion;
    if (version && type?.schemas) {
      const matched = type.schemas.find((s) => s.version === version);
      if (matched) {
        fields = matched.fields;
      }
    }
    const resolver = zodResolver(
      buildFormSchema(fields) as never,
    ) as Resolver<AchievementFormValues>;
    return resolver(values, context, options);
  };
  const {
    formState: { errors, isSubmitting, isValid },
    handleSubmit,
    register,
    reset,
    watch,
  } = useForm<AchievementFormValues>({
    mode: 'onChange',
    resolver: dynamicResolver,
    defaultValues: {
      achievementTypeId: selectedInitialType,
      title: achievement?.title ?? initialInput?.title ?? '',
      issuer: achievement?.issuer ?? initialInput?.issuer ?? '',
      issuedDate: achievement?.issuedDate.slice(0, 10) ?? initialInput?.issuedDate ?? '',
      numericValue:
        achievement?.numericValue?.toString() ?? initialInput?.numericValue?.toString() ?? '',
      textValue: achievement?.textValue ?? initialInput?.textValue ?? '',
      level: achievement?.level ?? initialInput?.level ?? '',
      attributes: achievement?.attributes ?? initialInput?.attributes ?? {},
    },
  });
  const selectedTypeId = watch('achievementTypeId');
  const activeType = achievementTypes.find((type) => type.id === selectedTypeId);

  const activeSchema = useMemo(() => {
    if (!activeType) return [];
    const version = achievement?.attributesSchemaVersion ?? activeType.currentSchemaVersion;
    if (version && activeType.schemas) {
      const matched = activeType.schemas.find((s) => s.version === version);
      if (matched) return matched.fields;
    }
    return activeType.attributesSchema ?? [];
  }, [activeType, achievement]);

  useEffect(() => {
    reset({
      achievementTypeId: selectedInitialType,
      title: achievement?.title ?? initialInput?.title ?? '',
      issuer: achievement?.issuer ?? initialInput?.issuer ?? '',
      issuedDate: achievement?.issuedDate.slice(0, 10) ?? initialInput?.issuedDate ?? '',
      numericValue:
        achievement?.numericValue?.toString() ?? initialInput?.numericValue?.toString() ?? '',
      textValue: achievement?.textValue ?? initialInput?.textValue ?? '',
      level: achievement?.level ?? initialInput?.level ?? '',
      attributes: achievement?.attributes ?? initialInput?.attributes ?? {},
    });
    setUploadedAttachment(initialAttachment);
    setSelectedFile(null);
    setUploadProgress(0);
  }, [achievement, initialInput, reset, selectedInitialType]);

  async function uploadSelectedFile(file: File) {
    if (!onUploadAttachment) {
      setFileError('Không thể tải tệp ở thời điểm này.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setSelectedFile(null);
      setFileError('Tệp minh chứng không được vượt quá 10 MB.');
      return;
    }
    setSelectedFile(file);
    setFileError(null);
    setUploadProgress(0);
    setIsUploading(true);
    try {
      const attachment = await onUploadAttachment(file, setUploadProgress);
      setUploadedAttachment(attachment);
      setUploadProgress(100);
      if (attachment.duplicate) {
        notification.warning(
          'Tệp này trùng với minh chứng bạn đã tải trước đó; hệ thống đã dùng lại tệp cũ.',
          { id: 'duplicate-direct-achievement-attachment' },
        );
      }
    } catch (error) {
      setUploadedAttachment(null);
      notifyApiError(error, {
        fallback: 'Không thể tải tệp minh chứng. Vui lòng thử lại.',
        id: 'upload-direct-achievement-attachment',
      });
    } finally {
      setIsUploading(false);
    }
  }

  async function submit(values: AchievementFormValues) {
    if (directSubmission && !uploadedAttachment) {
      setFileError('Vui lòng chọn tệp minh chứng.');
      return;
    }
    try {
      await onSave(
        {
          achievementTypeId: values.achievementTypeId,
          title: values.title,
          issuer: values.issuer,
          issuedDate: values.issuedDate,
          numericValue: values.numericValue === '' ? undefined : Number(values.numericValue),
          textValue: values.textValue || undefined,
          level: values.level || undefined,
          attributes: values.attributes,
        },
        achievement?.id,
        directSubmission ? { attachmentId: uploadedAttachment?.id } : undefined,
      );
    } catch (error) {
      notifyApiError(error, {
        fallback: achievement
          ? 'Không thể cập nhật thành tích. Vui lòng thử lại.'
          : 'Không thể tạo thành tích. Vui lòng thử lại.',
        id: 'save-achievement-error',
      });
    }
  }

  return (
    <form
      onSubmit={handleSubmit(submit)}
      className="rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-[family-name:var(--font-hanken)] text-lg font-semibold">
            {achievement
              ? 'Chỉnh sửa bản khai'
              : directSubmission
                ? 'Khai báo thành tích thủ công'
                : 'Khai báo thành tích'}
          </h2>
          <p className="mt-1 text-[13px] text-[#434651]">
            {directSubmission
              ? 'Nhập thông tin, đính kèm minh chứng và nộp thẳng để xét duyệt.'
              : 'Các trường bổ sung thay đổi theo bộ tiêu chí được hệ thống cấu hình.'}
          </p>
        </div>
        <button
          type="button"
          aria-label="Đóng biểu mẫu"
          onClick={onCancel}
          className="grid size-9 place-items-center rounded-lg text-[#747782] hover:bg-[#eceef1] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="sm:col-span-2">
          <span className={labelClassName}>LOẠI THÀNH TÍCH *</span>
          <select {...register('achievementTypeId')} className={inputClassName}>
            {achievementTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
          {activeType?.description && (
            <span className="mt-1 block text-xs text-[#747782]">{activeType.description}</span>
          )}
        </label>
        {directSubmission && (
          <div className="sm:col-span-2">
            <span className={labelClassName}>TỆP MINH CHỨNG *</span>
            {uploadedAttachment ? (
              <div className="flex min-h-10 items-center gap-3 rounded-lg border border-[#c4c6d2] bg-[#f2f4f7] px-3 text-sm">
                <FileCheck2 aria-hidden="true" className="size-4 text-[#0b6b3e]" />
                <span className="min-w-0 flex-1 truncate">{uploadedAttachment.originalName}</span>
                <span className="text-xs text-[#747782]">Đã tải lên</span>
              </div>
            ) : (
              <label className="flex min-h-20 cursor-pointer items-center justify-center gap-3 rounded-lg border border-dashed border-[#747782] bg-[#f7f9fc] px-4 text-sm text-[#434651] transition focus-within:ring-3 focus-within:ring-[#395ca5]/20 hover:bg-[#f2f4f7]">
                <FileUp aria-hidden="true" className="size-5 text-[#395ca5]" />
                <span className="min-w-0 truncate">
                  {selectedFile?.name ?? 'Chọn PDF, PNG hoặc JPEG (tối đa 10 MB)'}
                </span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    if (file) void uploadSelectedFile(file);
                  }}
                />
              </label>
            )}
            {isUploading && (
              <div className="mt-2" aria-live="polite">
                <div className="flex justify-between text-xs text-[#434651]">
                  <span>Đang tải {selectedFile?.name}</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#e0e3e6]">
                  <div
                    className="h-full rounded-full bg-[#395ca5] transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}
            {fileError && <span className="mt-1 block text-xs text-[#ba1a1a]">{fileError}</span>}
          </div>
        )}
        <Field label="TÊN THÀNH TÍCH *" error={errors.title?.message}>
          <input {...register('title')} className={inputClassName} />
        </Field>
        <Field label="ĐƠN VỊ CẤP / TỔ CHỨC *" error={errors.issuer?.message}>
          <input {...register('issuer')} className={inputClassName} />
        </Field>
        <Field label="NGÀY CẤP *" error={errors.issuedDate?.message}>
          <input type="date" {...register('issuedDate')} className={inputClassName} />
        </Field>
        <Field label="CẤP ĐỘ">
          <input {...register('level')} placeholder="Ví dụ: Quốc gia" className={inputClassName} />
        </Field>
        <Field label="GIÁ TRỊ SỐ">
          <input
            type="number"
            step="any"
            {...register('numericValue')}
            placeholder="GPA, điểm hoặc số lượng"
            className={inputClassName}
          />
        </Field>

        {activeSchema.map((field) => (
          <DynamicField
            key={field.key}
            field={field}
            error={(errors.attributes?.[field.key] as { message?: string } | undefined)?.message}
            register={register}
          />
        ))}
      </div>

      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} className="h-10 px-4">
          Hủy
        </Button>
        <Button
          type="submit"
          disabled={
            isSubmitting || isUploading || !isValid || (directSubmission && !uploadedAttachment)
          }
          className="h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
        >
          {isSubmitting ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          ) : directSubmission ? (
            <Send aria-hidden="true" />
          ) : (
            <Save aria-hidden="true" />
          )}
          {isSubmitting
            ? directSubmission
              ? 'Đang nộp...'
              : 'Đang lưu...'
            : directSubmission
              ? 'Nộp xét duyệt'
              : 'Lưu bản nháp'}
        </Button>
      </div>
    </form>
  );
}

function Field({
  children,
  error,
  label,
}: {
  children: React.ReactNode;
  error?: string;
  label: string;
}) {
  return (
    <label>
      <span className={labelClassName}>{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-[#ba1a1a]">{error}</span>}
    </label>
  );
}

function DynamicField({
  error,
  field,
  register,
}: {
  error?: string;
  field: AchievementAttributeField;
  register: ReturnType<typeof useForm<AchievementFormValues>>['register'];
}) {
  const registration = register(`attributes.${field.key}`);
  return (
    <Field label={`${field.label.toUpperCase()}${field.required ? ' *' : ''}`} error={error}>
      {field.type === 'select' ? (
        <select {...registration} className={inputClassName}>
          <option value="">Chọn giá trị</option>
          {field.options?.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : field.type === 'textarea' ? (
        <textarea
          {...registration}
          rows={3}
          placeholder={field.placeholder}
          className={`${inputClassName} h-auto min-h-20 py-2`}
        />
      ) : (
        <input
          {...registration}
          type={field.type}
          step={field.type === 'number' ? 'any' : undefined}
          placeholder={field.placeholder}
          className={inputClassName}
        />
      )}
    </Field>
  );
}
