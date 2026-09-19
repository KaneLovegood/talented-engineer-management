'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Award,
  FileCheck2,
  FileUp,
  Globe,
  LoaderCircle,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type Resolver, useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { DateInput } from '@/components/ui/date-input';
import {
  getLanguageCertificates,
  getLanguageCertificateSchemes,
  getLanguages,
  previewNormalization,
  type PreviewNormalizationResponse,
} from '@/features/achievements/api/language-normalization.api';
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
  attributes: Record<string, unknown>;
}

const inputClassName =
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm text-[#191c1e] outline-none transition focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20 disabled:bg-[#eceef1]';
const labelClassName = 'mb-1.5 block text-[12px] font-semibold text-[#434651]';

function fieldSchema(field: AchievementAttributeField): z.ZodType {
  const v = field.validation;

  if (field.type === 'number') {
    let numSchema = z.preprocess(
      (val) => {
        if (val === '' || val === null || val === undefined) {
          return undefined;
        }
        const num = Number(val);
        return isNaN(num) ? val : num;
      },
      z.number({ message: `${field.label} phải là số hợp lệ.` }).optional(),
    );

    if (v) {
      if (v.integer) {
        numSchema = numSchema.refine((val) => val === undefined || Number.isInteger(val), {
          message: `${field.label} phải là số nguyên.`,
        });
      }
      if (v.min !== undefined && v.min !== null) {
        numSchema = numSchema.refine((val) => val === undefined || val >= v.min!, {
          message: `${field.label} không được nhỏ hơn ${v.min}.`,
        });
      }
      if (v.max !== undefined && v.max !== null) {
        numSchema = numSchema.refine((val) => val === undefined || val <= v.max!, {
          message: `${field.label} không được lớn hơn ${v.max}.`,
        });
      }
      if (v.step !== undefined && v.step !== null && v.step > 0) {
        const step = v.step;
        const base = v.min !== undefined && v.min !== null ? v.min : 0;
        numSchema = numSchema.refine(
          (val) => {
            if (val === undefined) {
              return true;
            }
            const count = (val - base) / step;
            return Math.abs(count - Math.round(count)) < 1e-4;
          },
          { message: `${field.label} phải chia hết cho bước nhảy ${step}.` },
        );
      }
    }

    if (field.required) {
      return numSchema.refine((val) => val !== undefined, {
        message: `Vui lòng nhập ${field.label.toLowerCase()}.`,
      });
    }
    return numSchema.optional().nullable();
  }

  // Text, Date, Textarea, Select
  let strSchema = z.preprocess(
    (val) => (val === null || val === undefined ? '' : String(val).trim()),
    z.string(),
  );

  if (v) {
    if (v.minLength !== undefined) {
      strSchema = strSchema.refine((val) => !val || val.length >= v.minLength!, {
        message: `${field.label} phải có tối thiểu ${v.minLength} ký tự.`,
      });
    }
    if (v.maxLength !== undefined) {
      strSchema = strSchema.refine((val) => !val || val.length <= v.maxLength!, {
        message: `${field.label} tối đa ${v.maxLength} ký tự.`,
      });
    }
  }

  if (field.type === 'select' && field.options?.length) {
    strSchema = strSchema.refine((val) => !val || field.options?.includes(val), {
      message: `${field.label} không hợp lệ.`,
    });
  }

  if (field.required) {
    return strSchema.refine((val) => val !== '', {
      message: `Vui lòng nhập ${field.label.toLowerCase()}.`,
    });
  }

  return strSchema.optional().nullable();
}

function buildFormSchema(fields: AchievementAttributeField[]) {
  try {
    if (!Array.isArray(fields)) {
      throw new Error('attributesSchema must be an array');
    }
    const attributeShape: Record<string, z.ZodType> = {};
    for (const field of fields) {
      if (!field?.key || !field.label || !field.type) {
        continue;
      }
      attributeShape[field.key] = fieldSchema(field);
    }
    return z.object({
      achievementTypeId: z.string().min(1, 'Vui lòng chọn loại thành tích.'),
      attributes: z.object(attributeShape).passthrough(),
    });
  } catch (error) {
    console.error('Invalid achievement attributes schema', error);
    return z.object({
      achievementTypeId: z.string().min(1),
      attributes: z.object({}).passthrough(),
    });
  }
}

export function AchievementForm({
  achievement,
  achievementTypes,
  criterion,
  directSubmission = false,
  initialAttachment = null,
  initialInput,
  onCancel,
  onSave,
  onUploadAttachment,
}: {
  achievement: StudentAchievement | null;
  achievementTypes: AchievementType[];
  criterion?: {
    achievementTypeId?: string | null;
    inputSchema?: AchievementAttributeField[];
    name?: string;
    description?: string;
    isMandatory?: boolean;
  } | null;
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
    criterion?.achievementTypeId ??
    achievement?.achievementType?.id ??
    initialInput?.achievementTypeId ??
    (criterion ? '' : (achievementTypes[0]?.id ?? ''));

  const [uploadedAttachment, setUploadedAttachment] = useState<AchievementAttachment | null>(
    initialAttachment,
  );
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  // Multi-tier language state
  const [selectedLanguageCode, setSelectedLanguageCode] = useState('EN');
  const [selectedCertificateCode, setSelectedCertificateCode] = useState('IELTS');
  const [selectedSchemeCode, setSelectedSchemeCode] = useState('IELTS_OVERALL');
  const [languageRawValue, setLanguageRawValue] = useState<string>('');
  const [previewResult, setPreviewResult] = useState<PreviewNormalizationResponse | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [isNormalizing, setIsNormalizing] = useState(false);

  const dynamicResolver: Resolver<AchievementFormValues> = useCallback(
    async (values, context, options) => {
      try {
        const safeValues: AchievementFormValues = {
          achievementTypeId: values?.achievementTypeId || selectedInitialType || '',
          attributes:
            values?.attributes && typeof values.attributes === 'object' ? values.attributes : {},
        };

        if (criterion?.inputSchema) {
          const schema = buildFormSchema(criterion.inputSchema);
          const resolver = zodResolver(schema as never) as Resolver<AchievementFormValues>;
          return await resolver(safeValues, context, options);
        }

        const type = achievementTypes.find((item) => item.id === safeValues.achievementTypeId);
        let fields = type?.attributesSchema ?? [];
        const version = achievement?.attributesSchemaVersion ?? type?.currentSchemaVersion;
        if (version && type?.schemas) {
          const matched = type.schemas.find((s) => s.version === version);
          if (matched) {
            fields = matched.fields;
          }
        }
        const schema = buildFormSchema(fields);
        const resolver = zodResolver(schema as never) as Resolver<AchievementFormValues>;
        return await resolver(safeValues, context, options);
      } catch (err) {
        console.error('dynamicResolver error:', err);
        return {
          values: values || { achievementTypeId: '', attributes: {} },
          errors: {},
        };
      }
    },
    [
      achievement?.attributesSchemaVersion,
      achievementTypes,
      criterion?.inputSchema,
      selectedInitialType,
    ],
  );

  const {
    formState: { errors, isSubmitting, isValid },
    handleSubmit,
    register,
    reset,
    setValue,
    watch,
  } = useForm<AchievementFormValues>({
    mode: 'onChange',
    resolver: dynamicResolver,
    defaultValues: {
      achievementTypeId: selectedInitialType,
      attributes: achievement?.attributes ?? initialInput?.attributes ?? {},
    },
  });

  const selectedTypeId = watch('achievementTypeId');
  const activeType = achievementTypes.find((type) => type.id === selectedTypeId);

  const prevTypeIdRef = useRef(selectedTypeId);
  useEffect(() => {
    if (prevTypeIdRef.current !== selectedTypeId) {
      prevTypeIdRef.current = selectedTypeId;
      if (!achievement) {
        setValue('attributes', {});
      }
    }
  }, [selectedTypeId, achievement, setValue]);

  const isLanguageCertificate =
    activeType?.configurationType === 'LANGUAGE_CERTIFICATE' ||
    activeType?.code === 'LANGUAGE_CERTIFICATE';

  // Language queries - Cached for smooth, instant transitions
  const { data: languages = [] } = useQuery({
    queryKey: ['languages'],
    queryFn: getLanguages,
    enabled: isLanguageCertificate,
    staleTime: 1000 * 60 * 60, // 1 hour cache
    gcTime: 1000 * 60 * 60 * 24, // 24 hours
  });

  const { data: certificates = [] } = useQuery({
    queryKey: ['language-certificates', selectedLanguageCode],
    queryFn: () => getLanguageCertificates({ languageCode: selectedLanguageCode }),
    enabled: isLanguageCertificate && Boolean(selectedLanguageCode),
    staleTime: 1000 * 60 * 60,
    gcTime: 1000 * 60 * 60 * 24,
    placeholderData: keepPreviousData,
  });

  const { data: schemes = [] } = useQuery({
    queryKey: ['language-schemes', selectedCertificateCode],
    queryFn: () => getLanguageCertificateSchemes({ certificateCode: selectedCertificateCode }),
    enabled: isLanguageCertificate && Boolean(selectedCertificateCode),
    staleTime: 1000 * 60 * 60,
    gcTime: 1000 * 60 * 60 * 24,
    placeholderData: keepPreviousData,
  });

  // Auto sync active certificate when certificates list changes
  useEffect(() => {
    if (certificates.length > 0) {
      const exists = certificates.some((c) => c.code === selectedCertificateCode);
      if (!exists) {
        setSelectedCertificateCode(certificates[0]!.code);
      }
    }
  }, [certificates, selectedCertificateCode]);

  // Auto sync active scheme when schemes list changes
  useEffect(() => {
    if (schemes.length > 0) {
      const exists = schemes.some((s) => s.code === selectedSchemeCode);
      if (!exists) {
        setSelectedSchemeCode(schemes[0]!.code);
      }
    }
  }, [schemes, selectedSchemeCode]);

  const activeScheme = useMemo(
    () => schemes.find((s) => s.code === selectedSchemeCode) || schemes[0] || null,
    [schemes, selectedSchemeCode],
  );

  const activeSchema = useMemo(() => {
    if (criterion?.inputSchema) {
      return criterion.inputSchema;
    }
    if (!activeType) {
      return [];
    }
    const version = achievement?.attributesSchemaVersion ?? activeType.currentSchemaVersion;
    if (version && activeType.schemas) {
      const matched = activeType.schemas.find((s) => s.version === version);
      if (matched) {
        return matched.fields;
      }
    }
    return activeType.attributesSchema ?? [];
  }, [criterion?.inputSchema, activeType, achievement]);

  // Sync initial language attributes if editing
  useEffect(() => {
    if (achievement?.attributes && isLanguageCertificate) {
      const attrs = achievement.attributes as Record<string, any>;
      if (attrs.languageCode) {
        setSelectedLanguageCode(attrs.languageCode);
      }
      if (attrs.certificateCode) {
        setSelectedCertificateCode(attrs.certificateCode);
      }
      if (attrs.schemeCode) {
        setSelectedSchemeCode(attrs.schemeCode);
      }
      if (attrs.score !== undefined) {
        setLanguageRawValue(String(attrs.score));
      }
    }
  }, [achievement, isLanguageCertificate]);

  // Live Normalization Preview call (100% backend decision)
  useEffect(() => {
    if (!isLanguageCertificate || !activeScheme || !languageRawValue) {
      setPreviewResult(null);
      setPreviewError(null);
      setIsNormalizing(false);
      return;
    }

    // If user is typing a number, don't spam requests or flash errors on partial incomplete numbers
    const numVal = Number(languageRawValue);
    if (
      activeScheme.valueType !== 'LEVEL' &&
      !isNaN(numVal) &&
      activeScheme.minScore !== null &&
      activeScheme.minScore !== undefined &&
      numVal < activeScheme.minScore &&
      languageRawValue.length < String(activeScheme.minScore).length
    ) {
      setPreviewError(null);
      return;
    }

    setIsNormalizing(true);
    const timer = setTimeout(async () => {
      try {
        const res = await previewNormalization({
          schemeCode: activeScheme.code,
          value: languageRawValue,
          targetFramework: 'CEFR',
        });
        setPreviewResult(res);
        setPreviewError(null);

        // Batch bind attributes without triggering validation loops
        const langName =
          languages.find((l) => l.code === selectedLanguageCode)?.name || selectedLanguageCode;
        const certName =
          certificates.find((c) => c.code === selectedCertificateCode)?.name ||
          selectedCertificateCode;

        setValue('attributes.language', langName, { shouldDirty: true });
        setValue('attributes.languageCode', selectedLanguageCode, { shouldDirty: true });
        setValue('attributes.certificate', certName, { shouldDirty: true });
        setValue('attributes.languageCertificateCode', selectedCertificateCode, {
          shouldDirty: true,
        });
        setValue('attributes.scheme', activeScheme.name, { shouldDirty: true });
        setValue('attributes.schemeCode', activeScheme.code, { shouldDirty: true });
        setValue('attributes.score', languageRawValue, { shouldDirty: true });
        if (res.normalized) {
          setValue('attributes.normalizedLevel', res.normalized.targetLevel, { shouldDirty: true });
          setValue('attributes.rank', res.normalized.rank, { shouldDirty: true });
        }
      } catch (err: any) {
        setPreviewResult(null);
        setPreviewError(err?.response?.data?.message || 'Giá trị nhập chưa hợp lệ.');
      } finally {
        setIsNormalizing(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      setIsNormalizing(false);
    };
  }, [
    isLanguageCertificate,
    activeScheme,
    languageRawValue,
    selectedLanguageCode,
    selectedCertificateCode,
    languages,
    certificates,
    setValue,
  ]);

  const initializedEntityKeyRef = useRef<string | null>(null);
  const currentEntityKey = achievement?.id ?? (directSubmission ? 'direct-new' : 'new');

  useEffect(() => {
    if (initializedEntityKeyRef.current !== currentEntityKey) {
      initializedEntityKeyRef.current = currentEntityKey;
      reset({
        achievementTypeId: selectedInitialType,
        attributes: achievement?.attributes ?? initialInput?.attributes ?? {},
      });
      setUploadedAttachment(initialAttachment);
      setSelectedFile(null);
      setUploadProgress(0);
      if (!achievement) {
        setLanguageRawValue('');
        setPreviewResult(null);
        setPreviewError(null);
      }
    }
  }, [
    achievement,
    currentEntityKey,
    initialAttachment,
    initialInput?.attributes,
    reset,
    selectedInitialType,
  ]);

  function handleSelectFile(file: File) {
    if (file.size > 10 * 1024 * 1024) {
      setSelectedFile(null);
      setFileError('Tệp minh chứng không được vượt quá 10 MB.');
      return;
    }
    setSelectedFile(file);
    setUploadedAttachment(null);
    setFileError(null);
  }

  async function submit(values: AchievementFormValues) {
    if (directSubmission && !selectedFile && !uploadedAttachment) {
      setFileError('Vui lòng chọn tệp minh chứng.');
      return;
    }

    // Nếu người dùng chọn tệp mới, chỉ tải lên MinIO khi nhấn Nộp xét duyệt
    let attachment = uploadedAttachment;
    if (directSubmission && selectedFile && !attachment) {
      if (!onUploadAttachment) {
        setFileError('Không thể tải tệp ở thời điểm này.');
        return;
      }
      setIsUploading(true);
      setUploadProgress(0);
      try {
        attachment = await onUploadAttachment(selectedFile, setUploadProgress);
        setUploadedAttachment(attachment);
        setUploadProgress(100);
        if (attachment.duplicate) {
          notification.warning(
            'Tệp này trùng với minh chứng bạn đã tải trước đó; hệ thống đã dùng lại tệp cũ.',
            { id: 'duplicate-direct-achievement-attachment' },
          );
        }
      } catch (error) {
        setIsUploading(false);
        notifyApiError(error, {
          fallback: 'Không thể tải tệp minh chứng lên máy chủ. Vui lòng thử lại.',
          id: 'upload-direct-achievement-attachment',
        });
        return;
      } finally {
        setIsUploading(false);
      }
    }

    const attrs = values.attributes || {};
    const typeCode = activeType?.code?.toUpperCase() || '';

    let title = achievement?.title || initialInput?.title || activeType?.name || 'Thành tích';
    let issuer = achievement?.issuer || initialInput?.issuer || '';
    let numericValue = achievement?.numericValue ?? initialInput?.numericValue ?? undefined;
    let level = achievement?.level || initialInput?.level || undefined;

    if (isLanguageCertificate) {
      const certObj = certificates.find((c) => c.code === selectedCertificateCode);
      const langObj = languages.find((l) => l.code === selectedLanguageCode);

      let cleanCertName = certObj?.name || selectedCertificateCode;
      if (cleanCertName.toUpperCase().includes('IELTS')) {
        cleanCertName = 'IELTS';
      } else if (cleanCertName.toUpperCase().includes('TOEIC')) {
        cleanCertName = 'TOEIC';
      } else if (cleanCertName.toUpperCase().includes('TOEFL')) {
        cleanCertName = 'TOEFL';
      } else if (cleanCertName.toUpperCase().includes('VSTEP')) {
        cleanCertName = 'VSTEP';
      }

      const langName =
        langObj?.name || (selectedLanguageCode === 'EN' ? 'Tiếng Anh' : selectedLanguageCode);
      // Format chuẩn: (Tiếng Anh) IELTS - ngôn ngữ ở trước, không gắn hậu tố điểm số vào title
      title = `(${langName}) ${cleanCertName}`;
      issuer = certObj?.issuer || 'Đơn vị tổ chức thi quốc tế';
      if (!isNaN(Number(languageRawValue))) {
        numericValue = Number(languageRawValue);
      }
      if (previewResult?.normalized) {
        const targetLvl = previewResult.normalized.targetLevel;
        const cefrRanks: Record<string, number> = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
        const rank =
          previewResult.normalized.rank > 0
            ? previewResult.normalized.rank
            : (cefrRanks[String(targetLvl).toUpperCase()] ?? 3);
        level = `CEFR: ${targetLvl} (Bậc ${rank})`;
      }
    } else if (typeCode === 'COMPETITION_AWARD') {
      title =
        String(attrs.competitionName || '').trim() || activeType?.name || 'Giải thưởng cuộc thi';
      issuer = String(attrs.competitionScope || '').trim() || 'Ban tổ chức cuộc thi';
      level = String(attrs.awardRank || '').trim() || undefined;
    } else if (typeCode === 'SCIENTIFIC_PUBLICATION') {
      title = String(attrs.publicationName || '').trim() || activeType?.name || 'Bài báo khoa học';
      issuer = String(attrs.publicationScope || '').trim() || 'Hội đồng khoa học';
      level = String(attrs.authorRole || '').trim() || undefined;
    } else if (typeCode === 'ACADEMIC_TRANSCRIPT') {
      title = activeType?.name || 'Bảng điểm học tập';
      issuer = 'Trường Đại học Công nghiệp TP.HCM';
      const rawGpa = attrs.SCORE_AVG_4 ?? attrs.gradePointAverage ?? attrs.score;
      if (rawGpa !== undefined && rawGpa !== null && !isNaN(Number(rawGpa))) {
        numericValue = Number(rawGpa);
      }
      level =
        String(attrs.SEMESTER_ACADEMIC_PERFORMANCE || attrs.academicClassification || '').trim() ||
        undefined;
    } else if (typeCode === 'CONDUCT_SCORE') {
      title = activeType?.name || 'Điểm rèn luyện';
      issuer = 'Trường Đại học Công nghiệp TP.HCM';
      const rawConduct = attrs.conductScore;
      if (rawConduct !== undefined && rawConduct !== null && !isNaN(Number(rawConduct))) {
        numericValue = Number(rawConduct);
      }
      level = String(attrs.conductClassification || '').trim() || undefined;
    } else if (typeCode === 'PROFESSIONAL_TRAINING') {
      title = String(attrs.trainingName || '').trim() || activeType?.name || 'Bồi dưỡng chuyên môn';
      issuer = String(attrs.organizer || '').trim() || 'Đơn vị đào tạo';
      const rawHours = attrs.durationHours;
      if (rawHours !== undefined && rawHours !== null && !isNaN(Number(rawHours))) {
        numericValue = Number(rawHours);
      }
      level = String(attrs.trainingType || '').trim() || undefined;
    } else if (typeCode === 'EXTRACURRICULAR_ACTIVITY') {
      title = String(attrs.activityName || '').trim() || activeType?.name || 'Hoạt động ngoại khóa';
      issuer = String(attrs.organization || '').trim() || 'Đơn vị tổ chức';
      level = String(attrs.role || '').trim() || undefined;
    } else {
      // Fallback chung an toàn cho các loại mở rộng tùy biến trong tương lai
      const titleKey = Object.keys(attrs).find(
        (k) => /title|name|topic|ten/i.test(k) && !/scope|org/i.test(k),
      );
      if (titleKey && attrs[titleKey]) {
        title = String(attrs[titleKey]).trim();
      }
      const issuerKey = Object.keys(attrs).find((k) =>
        /issuer|organization|organizer|donvi|noicap/i.test(k),
      );
      if (issuerKey && attrs[issuerKey]) {
        issuer = String(attrs[issuerKey]).trim();
      }
      const numKey = Object.keys(attrs).find((k) => /score|point|value|diem|gpa/i.test(k));
      if (numKey && !isNaN(Number(attrs[numKey]))) {
        numericValue = Number(attrs[numKey]);
      }
      const levelKey = Object.keys(attrs).find((k) => /level|rank|capdo|hang/i.test(k));
      if (levelKey && attrs[levelKey]) {
        level = String(attrs[levelKey]).trim();
      }

      // Xử lý riêng trường hợp tiêu chí GPA / Điểm học tập
      const gpaKey = Object.keys(attrs).find((k) => /^gpa$/i.test(k) || /gpa|diem_tb/i.test(k));
      if (gpaKey && !isNaN(Number(attrs[gpaKey]))) {
        numericValue = Number(attrs[gpaKey]);
        const creditsKey = Object.keys(attrs).find((k) => /tin_chi|credit/i.test(k));
        const creditsVal = creditsKey ? attrs[creditsKey] : null;
        if (!title || title === 'Thành tích' || title === activeType?.name) {
          title = `GPA ${numericValue}${creditsVal ? ` (${creditsVal} tín chỉ)` : ''}`;
        }
      }
    }

    // Tìm trường ngày hợp lệ từ attributes (tránh match nhầm tên như competitionName hay publicationName)
    const dateField = activeSchema.find((f) => f.type === 'date');
    let rawDateVal = dateField && attrs[dateField.key] ? String(attrs[dateField.key]).trim() : '';
    if (!rawDateVal) {
      const dateKey = Object.keys(attrs).find(
        (k) =>
          !/name/i.test(k) &&
          /(^date|date$|_date|issued_?date|expiry_?date|ngay|^nam$|_nam)/i.test(k),
      );
      if (dateKey && attrs[dateKey]) {
        rawDateVal = String(attrs[dateKey]).trim();
      }
    }

    const isValidDate = Boolean(rawDateVal && !isNaN(Date.parse(rawDateVal)));
    const issuedDate =
      (isValidDate ? rawDateVal.slice(0, 10) : '') ||
      achievement?.issuedDate?.slice(0, 10) ||
      initialInput?.issuedDate ||
      new Date().toISOString().slice(0, 10);

    // Filter attributes to only include valid fields defined in the active schema
    const allowedKeys = new Set(activeSchema.map((f) => f.key));
    const cleanAttributes: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(values.attributes || {})) {
      if (allowedKeys.has(k) && v !== undefined && v !== null && v !== '') {
        cleanAttributes[k] = v;
      }
    }

    const achievementYear =
      isValidDate && issuedDate
        ? new Date(issuedDate).getFullYear()
        : (achievement?.achievementYear ?? undefined);

    try {
      await onSave(
        {
          achievementTypeId:
            values.achievementTypeId || criterion?.achievementTypeId || selectedInitialType,
          title,
          issuer,
          issuedDate,
          achievementYear,
          numericValue,
          textValue: isLanguageCertificate ? languageRawValue : undefined,
          level,
          attributes: cleanAttributes,
        },
        achievement?.id,
        directSubmission ? { attachmentId: attachment?.id } : undefined,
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
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      <div className="mb-5 flex items-start justify-between gap-4 border-b pb-4">
        <div>
          <h2 className="font-[family-name:var(--font-hanken)] text-lg font-bold text-slate-900">
            {achievement
              ? 'Chỉnh sửa bản khai thành tích'
              : directSubmission
                ? 'Khai báo minh chứng thành tích'
                : 'Khai báo thành tích'}
          </h2>
          <p className="mt-1 text-xs text-[#434651]">
            {directSubmission
              ? 'Nhập thông tin theo loại thành tích, đính kèm minh chứng và nộp để xét duyệt.'
              : 'Các trường thông tin tương ứng với loại thành tích đã chọn.'}
          </p>
        </div>
        <button
          type="button"
          aria-label="Đóng biểu mẫu"
          onClick={onCancel}
          className="grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X aria-hidden="true" className="size-4.5" />
        </button>
      </div>

      {achievement?.status === 'APPROVED' && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <div>
            <strong className="font-semibold text-amber-800">Lưu ý khi cập nhật:</strong>
            <p className="mt-0.5 text-amber-700">
              Thành tích này đã được phê duyệt trước đó. Khi bạn lưu các thay đổi mới, hệ thống sẽ
              tự động chuyển trạng thái về <strong>Chờ duyệt</strong> để Hội đồng thẩm định lại.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {/* Achievement Type selector */}
        <label className="sm:col-span-2">
          <span className={labelClassName}>LOẠI THÀNH TÍCH *</span>
          {criterion ? (
            <div className="flex h-10 w-full items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-700">
              {activeType?.name || criterion.name || 'Loại theo tiêu chí'}
            </div>
          ) : (
            <select {...register('achievementTypeId')} className={inputClassName}>
              {achievementTypes.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </select>
          )}
          {activeType?.description && !criterion && (
            <span className="mt-1 block text-xs text-slate-500">{activeType.description}</span>
          )}
          {criterion?.description && (
            <span className="mt-1 block text-xs text-slate-500">{criterion.description}</span>
          )}
        </label>

        {/* MULTI-TIER LANGUAGE CERTIFICATE SECTION */}
        {isLanguageCertificate && (
          <div className="space-y-4 rounded-2xl border border-[#c4c6d2] bg-[#f8fafc] p-5 sm:col-span-2">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <Globe className="size-5 text-[#002b6b]" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Thông tin Chứng chỉ Ngoại ngữ Chuẩn hóa
                </h3>
                <p className="text-[11px] text-slate-500">
                  Hệ thống sẽ tự động đối sánh thang đo và chuẩn hóa sang Bậc CEFR / VN6 tương
                  đương.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <span className={labelClassName}>1. NGÔN NGỮ *</span>
                <select
                  value={selectedLanguageCode}
                  onChange={(e) => {
                    setSelectedLanguageCode(e.target.value);
                    setLanguageRawValue('');
                    setPreviewResult(null);
                    setPreviewError(null);
                  }}
                  className={inputClassName}
                >
                  {languages.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.name} ({lang.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className={labelClassName}>2. LOẠI CHỨNG CHỈ *</span>
                <select
                  value={selectedCertificateCode}
                  onChange={(e) => {
                    setSelectedCertificateCode(e.target.value);
                    setLanguageRawValue('');
                    setPreviewResult(null);
                    setPreviewError(null);
                  }}
                  className={inputClassName}
                >
                  {certificates.map((cert) => (
                    <option key={cert.code} value={cert.code}>
                      {cert.name}
                    </option>
                  ))}
                </select>
              </div>

              {schemes.length > 1 && (
                <div className="sm:col-span-2">
                  <span className={labelClassName}>THANG ĐO ĐÁNH GIÁ *</span>
                  <select
                    value={selectedSchemeCode}
                    onChange={(e) => {
                      setSelectedSchemeCode(e.target.value);
                      setLanguageRawValue('');
                      setPreviewResult(null);
                      setPreviewError(null);
                    }}
                    className={inputClassName}
                  >
                    {schemes.map((scheme) => (
                      <option key={scheme.code} value={scheme.code}>
                        {scheme.name} ({scheme.valueType})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Dynamic Value Input depending on scheme.valueType */}
            {activeScheme && (
              <div>
                <div className="flex items-center justify-between">
                  <span className={labelClassName}>3. ĐIỂM SỐ HOẶC CẤP BẬC ĐẠT ĐƯỢC *</span>
                  {isNormalizing && (
                    <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#002b6b]">
                      <LoaderCircle className="size-3.5 animate-spin" /> Đang đối sánh...
                    </span>
                  )}
                </div>

                {activeScheme.valueType === 'LEVEL' && activeScheme.allowedLevels?.length ? (
                  <select
                    value={languageRawValue}
                    onChange={(e) => setLanguageRawValue(e.target.value)}
                    className={inputClassName}
                  >
                    <option value="">Chọn cấp bậc đạt được</option>
                    {activeScheme.allowedLevels.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="number"
                    step={
                      activeScheme.step !== null && activeScheme.step !== undefined
                        ? activeScheme.step
                        : 'any'
                    }
                    min={
                      activeScheme.minScore !== null && activeScheme.minScore !== undefined
                        ? activeScheme.minScore
                        : undefined
                    }
                    max={
                      activeScheme.maxScore !== null && activeScheme.maxScore !== undefined
                        ? activeScheme.maxScore
                        : undefined
                    }
                    value={languageRawValue}
                    onChange={(e) => setLanguageRawValue(e.target.value)}
                    placeholder={`Nhập điểm (từ ${activeScheme.minScore ?? 0} đến ${activeScheme.maxScore ?? 100})`}
                    className={inputClassName}
                  />
                )}

                {activeScheme.minScore !== null && activeScheme.minScore !== undefined && (
                  <span className="mt-1 block text-[11px] font-medium text-slate-500">
                    Giới hạn hợp lệ: Từ {activeScheme.minScore} đến {activeScheme.maxScore} (Bước
                    nhảy: {activeScheme.step || 'tùy ý'})
                  </span>
                )}
              </div>
            )}

            {/* Live Normalization Preview Badge (100% Backend Decision) */}
            {previewResult?.normalized ? (
              <div className="flex items-center justify-between rounded-xl bg-gradient-to-r from-[#002b6b] to-[#1a428a] p-4 text-white shadow-xs">
                <div className="flex items-center gap-3">
                  <Sparkles className="size-6 shrink-0 text-amber-300" />
                  <div>
                    <span className="block text-[10px] font-bold tracking-wider text-slate-300 uppercase">
                      KẾT QUẢ QUY ĐỔI CHUẨN HÓA
                    </span>
                    <div className="mt-0.5 flex items-baseline gap-2">
                      <span className="font-mono text-xl font-black text-white">
                        {previewResult.normalized.framework}: {previewResult.normalized.targetLevel}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : previewError ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                {previewError}
              </div>
            ) : null}
          </div>
        )}

        {/* Dynamic schema fields configured for this type (rendered together with all input fields) */}
        {activeSchema.length > 0 && (
          <div className="space-y-3 pt-1 sm:col-span-2">
            {isLanguageCertificate && (
              <div className="border-t border-slate-200 pt-4">
                <span className="mb-3 block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  THÔNG TIN CHI TIẾT
                </span>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {activeSchema.map((field) => (
                <DynamicField
                  key={field.key}
                  field={field}
                  error={
                    (errors.attributes?.[field.key] as { message?: string } | undefined)?.message
                  }
                  register={register}
                  setValue={setValue}
                  watch={watch}
                />
              ))}
            </div>
          </div>
        )}

        {/* Attachment Upload (Placed at the end of form inputs) */}
        {directSubmission && (
          <div className="pt-2 sm:col-span-2">
            <div className="mb-2 border-t border-slate-200 pt-4">
              <span className="mb-1 block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                TỆP MINH CHỨNG ĐÍNH KÈM *
              </span>
              <p className="text-xs text-slate-500">
                Tải lên hình ảnh hoặc bản scan PDF của chứng chỉ / quyết định để hội đồng xác thực.
              </p>
            </div>

            {uploadedAttachment || selectedFile ? (
              <div className="flex min-h-12 items-center gap-3 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2 text-sm">
                <FileCheck2 aria-hidden="true" className="size-5 shrink-0 text-[#0b6b3e]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-800">
                    {selectedFile?.name ?? uploadedAttachment?.originalName}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {selectedFile
                      ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB`
                      : uploadedAttachment
                        ? `${(uploadedAttachment.sizeBytes / (1024 * 1024)).toFixed(2)} MB`
                        : ''}
                  </p>
                </div>
                <span
                  className={`rounded px-2.5 py-1 text-xs font-semibold ${
                    uploadedAttachment
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-blue-50 text-blue-700'
                  }`}
                >
                  {uploadedAttachment ? 'Đã tải lên' : 'Đã chọn (chờ nộp)'}
                </span>
                <button
                  type="button"
                  title="Bỏ chọn tệp này"
                  disabled={isUploading}
                  onClick={() => {
                    setSelectedFile(null);
                    setUploadedAttachment(null);
                    setFileError(null);
                  }}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700 disabled:opacity-50"
                >
                  <X className="size-4" />
                </button>
              </div>
            ) : (
              <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 px-4 py-4 text-sm text-[#434651] transition focus-within:ring-3 focus-within:ring-[#395ca5]/20 hover:border-[#002b6b] hover:bg-slate-50">
                <FileUp aria-hidden="true" className="size-6 text-[#395ca5]" />
                <span className="min-w-0 truncate font-semibold text-slate-700">
                  Chọn PDF, PNG hoặc JPEG (tối đa 10 MB)
                </span>
                <span className="text-xs text-slate-400">
                  Nhấn để duyệt tệp từ thiết bị của bạn
                </span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    if (file) {
                      handleSelectFile(file);
                    }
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
            {fileError && (
              <span className="mt-1.5 block text-xs font-medium text-rose-600">{fileError}</span>
            )}
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          className="h-10 px-4 text-xs font-semibold"
        >
          Hủy bỏ
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting || isUploading}
          className="h-10 bg-[#002b6b] px-5 text-xs font-bold text-white shadow-xs hover:bg-[#1a428a]"
        >
          {isSubmitting ? (
            <LoaderCircle aria-hidden="true" className="mr-1.5 size-4 animate-spin" />
          ) : directSubmission ? (
            <Send aria-hidden="true" className="mr-1.5 size-4" />
          ) : (
            <Award aria-hidden="true" className="mr-1.5 size-4" />
          )}
          {isSubmitting ? 'Đang lưu...' : directSubmission ? 'Nộp xét duyệt' : 'Lưu bản khai'}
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
  setValue,
  watch,
}: {
  error?: string;
  field: AchievementAttributeField;
  register: ReturnType<typeof useForm<AchievementFormValues>>['register'];
  setValue: ReturnType<typeof useForm<AchievementFormValues>>['setValue'];
  watch: ReturnType<typeof useForm<AchievementFormValues>>['watch'];
}) {
  const registration = register(`attributes.${field.key}`);
  const v = field.validation;
  const fieldValue = watch(`attributes.${field.key}`) as string | undefined;

  let helperText = '';
  if (field.type === 'number' && v) {
    const parts: string[] = [];
    if (v.min !== undefined && v.min !== null && v.max !== undefined && v.max !== null) {
      parts.push(`từ ${v.min} đến ${v.max}`);
    } else if (v.min !== undefined && v.min !== null) {
      parts.push(`tối thiểu ${v.min}`);
    } else if (v.max !== undefined && v.max !== null) {
      parts.push(`tối đa ${v.max}`);
    }
    if (v.step !== undefined && v.step !== null) {
      parts.push(`bước nhảy ${v.step}`);
    }
    if (v.integer) {
      parts.push('số nguyên');
    }
    if (parts.length > 0) {
      helperText = `Giới hạn: ${parts.join(', ')}`;
    }
  } else if ((field.type === 'text' || field.type === 'textarea') && v) {
    const parts: string[] = [];
    if (
      v.minLength !== undefined &&
      v.minLength !== null &&
      v.maxLength !== undefined &&
      v.maxLength !== null
    ) {
      parts.push(`từ ${v.minLength} đến ${v.maxLength} ký tự`);
    } else if (v.minLength !== undefined && v.minLength !== null) {
      parts.push(`tối thiểu ${v.minLength} ký tự`);
    } else if (v.maxLength !== undefined && v.maxLength !== null) {
      parts.push(`tối đa ${v.maxLength} ký tự`);
    }
    if (parts.length > 0) {
      helperText = `Độ dài: ${parts.join(', ')}`;
    }
  }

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
          minLength={v?.minLength}
          maxLength={v?.maxLength}
          placeholder={field.placeholder}
          className={`${inputClassName} h-auto min-h-20 py-2`}
        />
      ) : field.type === 'date' ? (
        <DateInput
          value={fieldValue ?? ''}
          onChange={(val) => {
            setValue(`attributes.${field.key}`, val, {
              shouldValidate: true,
              shouldDirty: true,
            });
          }}
          placeholder={field.placeholder || 'dd/mm/yyyy'}
          error={Boolean(error)}
          className={inputClassName}
        />
      ) : (
        <input
          {...registration}
          type={field.type}
          min={field.type === 'number' ? v?.min : undefined}
          max={field.type === 'number' ? v?.max : undefined}
          step={
            field.type === 'number'
              ? v?.step !== undefined
                ? v.step
                : v?.integer
                  ? '1'
                  : 'any'
              : undefined
          }
          minLength={field.type === 'text' ? v?.minLength : undefined}
          maxLength={field.type === 'text' ? v?.maxLength : undefined}
          placeholder={field.placeholder}
          className={inputClassName}
        />
      )}

      {helperText && !error && (
        <span className="mt-1 block text-[11px] font-medium text-slate-500">{helperText}</span>
      )}
    </Field>
  );
}
