'use client';

import { useQuery } from '@tanstack/react-query';
import { LoaderCircle } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { InputAddon, InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Select } from '@/components/ui/select';
import { SelectionCard } from '@/components/ui/selection-card';
import { Textarea } from '@/components/ui/textarea';
import { useAuthSession } from '@/features/auth/components/auth-session-provider';
import { programCreationOptionsQueryOptions } from '@/features/programs/hooks/programs.queries';
import {
  createRuleSet,
  scoringErrorMessage,
  updateRuleSet,
} from '@/features/scoring/api/scoring.api';
import type {
  CreateRuleSetInput,
  PublicationScope,
  ScoringRuleSet,
} from '@/features/scoring/types/scoring.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

const ROLE_TITLE_LABELS: Record<string, string> = {
  STUDENT: 'Sinh viên',
  SCHOOL_LEADERSHIP: 'Ban Giám hiệu',
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'Phòng Đào tạo',
  KSTN_PROGRAM_COORDINATOR: 'Chủ nhiệm chương trình KSTN',
  MAJOR_HEAD: 'Chủ nhiệm ngành',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'Ban Chủ nhiệm Khoa',
  FACULTY_ADMINISTRATOR: 'Quản trị viên Khoa',
  SYSTEM_ADMINISTRATOR: 'Quản trị viên hệ thống',
};

export interface RuleSetSetupProps {
  mode?: 'create' | 'detail';
  ruleSet?: ScoringRuleSet | null;
  isEditable?: boolean;
  isEditing?: boolean;
  formId?: string;
  onSavingChange?: (saving: boolean) => void;
  onUpdated?: (updated: ScoringRuleSet) => void | Promise<void>;
  initialSystemTemplateId?: string;
  initialTemplateKind?: CreateRuleSetInput['templateKind'];
  initialApplicableCohort?: string;
  initialName?: string;
  initialDescription?: string;
  onCreated?: (ruleSet: ScoringRuleSet) => Promise<void>;
  onCancel?: () => void;
}

export function RuleSetSetup({
  mode = 'create',
  ruleSet,
  isEditable = true,
  isEditing,
  formId,
  onSavingChange,
  onUpdated,
  initialTemplateKind,
  initialApplicableCohort,
  initialName,
  initialDescription,
  onCreated,
  onCancel,
}: RuleSetSetupProps) {
  const { user } = useAuthSession();
  const defaultAuthorRole = user.roleCodes?.[0]
    ? (ROLE_TITLE_LABELS[user.roleCodes[0]] ?? user.roleCodes[0])
    : '';

  const isDetailMode = mode === 'detail';
  const isReadOnly = isDetailMode ? (isEditing !== undefined ? !isEditing : !isEditable) : false;

  const [applicableCohort, setApplicableCohort] = useState(() => {
    if (isDetailMode && ruleSet?.entryCohortCode) {
      return ruleSet.entryCohortCode.replace(/^K/i, '');
    }
    return initialApplicableCohort ? initialApplicableCohort.replace(/^K/i, '') : '';
  });
  const [name, setName] = useState(() =>
    isDetailMode && ruleSet ? ruleSet.name : (initialName ?? ''),
  );
  const [description, setDescription] = useState(() =>
    isDetailMode && ruleSet ? ruleSet.description || '' : (initialDescription ?? ''),
  );
  const authorName = (user?.name ?? '').trim() || 'Quản trị hệ thống';
  const authorRole = defaultAuthorRole.trim() || 'Quản trị viên hệ thống';
  const [managingDepartment, setManagingDepartment] = useState(() =>
    isDetailMode && ruleSet ? ruleSet.managingDepartment || '' : '',
  );
  const [majorCode, setMajorCode] = useState<string>(() =>
    isDetailMode && ruleSet ? ruleSet.majorCode || '' : '',
  );
  const [majorName, setMajorName] = useState<string>(() =>
    isDetailMode && ruleSet ? ruleSet.majorName || 'Kỹ thuật Phần mềm' : 'Kỹ thuật Phần mềm',
  );
  const [publicationScope, setPublicationScope] = useState<PublicationScope>(() =>
    isDetailMode && ruleSet ? ruleSet.publicationScope || 'DEPARTMENT' : 'DEPARTMENT',
  );
  const [templateKind, setTemplateKind] = useState<CreateRuleSetInput['templateKind']>(() =>
    isDetailMode && ruleSet?.templateKind
      ? (ruleSet.templateKind as CreateRuleSetInput['templateKind'])
      : (initialTemplateKind ?? 'ADMISSION'),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const cohortInputRef = useRef<HTMLInputElement>(null);

  const organizationOptionsQuery = useQuery(programCreationOptionsQueryOptions());
  const organizationUnits = organizationOptionsQuery.data?.faculties ?? [];
  const allMajors = organizationOptionsQuery.data?.majors ?? [];

  const facultyOptions = useMemo(
    () =>
      organizationUnits.map((unit) => ({
        value: unit.code,
        label: unit.name,
        sublabel: unit.code,
      })),
    [organizationUnits],
  );

  const selectedFaculty = useMemo(() => {
    if (!managingDepartment) {
      return null;
    }
    return organizationUnits.find(
      (f) => f.code === managingDepartment || f.name === managingDepartment,
    );
  }, [organizationUnits, managingDepartment]);

  const effectiveFacultyCode = selectedFaculty?.code ?? managingDepartment;

  const availableMajors = useMemo(() => {
    if (!effectiveFacultyCode) {
      return [];
    }
    return allMajors.filter((m) => m.facultyCode === effectiveFacultyCode);
  }, [allMajors, effectiveFacultyCode]);

  useEffect(() => {
    if (isDetailMode && ruleSet) {
      setApplicableCohort(
        ruleSet.entryCohortCode ? ruleSet.entryCohortCode.replace(/^K/i, '') : '',
      );
      setName(ruleSet.name || '');
      setDescription(ruleSet.description || '');
      if (ruleSet.managingDepartment) {
        setManagingDepartment(ruleSet.managingDepartment);
      }
      if (ruleSet.majorCode) {
        setMajorCode(ruleSet.majorCode);
      }
      if (ruleSet.majorName) {
        setMajorName(ruleSet.majorName);
      }
      if (ruleSet.publicationScope) {
        setPublicationScope(ruleSet.publicationScope);
      }
      if (ruleSet.templateKind) {
        setTemplateKind(ruleSet.templateKind as CreateRuleSetInput['templateKind']);
      }
    }
  }, [isDetailMode, ruleSet, isEditing]);

  useEffect(() => {
    if (managingDepartment || organizationUnits.length === 0 || isDetailMode) {
      return;
    }

    const defaultUnit =
      organizationUnits.find((unit) => unit.code === 'FIT') ?? organizationUnits[0];
    setManagingDepartment(defaultUnit.code);
  }, [managingDepartment, organizationUnits, isDetailMode]);

  useEffect(() => {
    if (availableMajors.length === 0) {
      if (!isDetailMode) {
        setMajorCode('');
        setMajorName('');
      }
      return;
    }
    const match = availableMajors.find((m) => m.code === majorCode || m.name === majorName);
    if (match) {
      setMajorCode(match.code);
      setMajorName(match.name);
    } else if (!isDetailMode) {
      setMajorCode(availableMajors[0].code);
      setMajorName(availableMajors[0].name);
    }
  }, [availableMajors, majorCode, majorName, isDetailMode]);

  const isDirty = useMemo(() => {
    if (!isDetailMode || !ruleSet) {
      return false;
    }
    const origName = ruleSet.name ?? '';
    const origDesc = ruleSet.description ?? '';
    const origDept = ruleSet.managingDepartment ?? '';
    const currentDeptName = selectedFaculty?.name ?? managingDepartment;
    const origMajorCode = ruleSet.majorCode ?? '';
    const origScope = ruleSet.publicationScope ?? 'DEPARTMENT';
    const origKind = ruleSet.templateKind ?? 'ADMISSION';

    return (
      name.trim() !== origName.trim() ||
      description.trim() !== origDesc.trim() ||
      currentDeptName.trim() !== origDept.trim() ||
      majorCode !== origMajorCode ||
      publicationScope !== origScope ||
      templateKind !== origKind
    );
  }, [
    isDetailMode,
    ruleSet,
    name,
    description,
    selectedFaculty,
    managingDepartment,
    majorCode,
    publicationScope,
    templateKind,
  ]);

  const handleReset = () => {
    if (!ruleSet) {
      return;
    }
    setName(ruleSet.name || '');
    setDescription(ruleSet.description || '');
    setManagingDepartment(ruleSet.managingDepartment || '');
    setMajorCode(ruleSet.majorCode || '');
    setMajorName(ruleSet.majorName || '');
    setPublicationScope(ruleSet.publicationScope || 'DEPARTMENT');
    if (ruleSet.templateKind) {
      setTemplateKind(ruleSet.templateKind as CreateRuleSetInput['templateKind']);
    }
    setError(null);
  };

  return (
    <form
      id={formId ?? (isDetailMode ? 'rule-set-form' : undefined)}
      onSubmit={async (event) => {
        event.preventDefault();
        setSaving(true);
        onSavingChange?.(true);
        setError(null);
        try {
          const selectedMajor = availableMajors.find(
            (m) => m.code === majorCode || m.name === majorName,
          );
          const deptName = selectedFaculty?.name ?? managingDepartment;
          const targetMajorCode = selectedMajor?.code ?? majorCode;
          const targetMajorName = selectedMajor?.name ?? majorName;

          if (isDetailMode && ruleSet) {
            const updated = await updateRuleSet(ruleSet.id, {
              name: name.trim(),
              description: description.trim(),
              authorName: ruleSet.authorName || authorName,
              authorRole: ruleSet.authorRole || authorRole,
              managingDepartment: deptName,
              majorCode: targetMajorCode,
              majorName: targetMajorName,
              publicationScope,
              templateKind,
            });
            await onUpdated?.(updated);
            notification.success('Đã lưu thông tin bộ tiêu chí.');
          } else {
            const created = await createRuleSet({
              entryCohortCode: `K${applicableCohort}`,
              name: name.trim(),
              description: description.trim(),
              authorName,
              authorRole,
              managingDepartment: deptName,
              majorCode: targetMajorCode,
              majorName: targetMajorName,
              publicationScope,
              templateKind,
              reuseCriterionIds: [],
            });
            await onCreated?.(created);
            notification.success('Đã tạo bộ tiêu chí mới.');
          }
        } catch (cause) {
          setError(scoringErrorMessage(cause));
        } finally {
          setSaving(false);
          onSavingChange?.(false);
        }
      }}
      className="w-full"
    >
      <div className="grid grid-cols-1 items-stretch gap-5 sm:gap-6 lg:grid-cols-12">
        {/* Left Column: Thông tin bộ tiêu chí (7 cols) */}
        <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 lg:col-span-7">
          <div className="flex flex-1 flex-col justify-between gap-4 sm:gap-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
              <FormField label="TÊN BỘ TIÊU CHÍ" required className="sm:col-span-2">
                <Input
                  ref={nameInputRef}
                  required
                  readOnly={isReadOnly}
                  disabled={saving}
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    setError(null);
                  }}
                  placeholder="Ví dụ: Bộ tiêu chí Tuyển đầu vào - KSTN KTPM K21"
                  className={`h-10 text-sm ${
                    isReadOnly
                      ? 'cursor-default border-slate-200 bg-white font-medium text-slate-900 focus:border-slate-200 focus:ring-0'
                      : 'font-semibold'
                  }`}
                />
              </FormField>

              <FormField
                label="KHOA / ĐƠN VỊ QUẢN LÝ"
                required
                className="sm:col-span-2"
                error={
                  organizationOptionsQuery.error
                    ? getApiErrorMessage(organizationOptionsQuery.error)
                    : null
                }
              >
                <SearchableSelect
                  options={facultyOptions}
                  value={selectedFaculty?.code ?? managingDepartment}
                  onChange={(val) => {
                    setManagingDepartment(val);
                    setError(null);
                  }}
                  placeholder={
                    organizationOptionsQuery.isPending
                      ? 'Đang tải khoa / viện...'
                      : 'Chọn khoa / viện'
                  }
                  searchPlaceholder="Tìm kiếm khoa / viện..."
                  disabled={
                    saving || organizationOptionsQuery.isPending || organizationUnits.length === 0
                  }
                  className={
                    isReadOnly
                      ? 'pointer-events-none [&>button]:cursor-default [&>button]:border-slate-200 [&>button]:bg-white [&>button]:text-slate-900 [&>button_span]:text-slate-900 [&>button_svg]:hidden'
                      : ''
                  }
                  required
                />
              </FormField>

              <FormField label="NGÀNH ÁP DỤNG" required>
                <Select
                  required
                  value={majorCode}
                  onChange={(event) => {
                    const code = event.target.value;
                    setMajorCode(code);
                    setError(null);
                    const found = availableMajors.find((m) => m.code === code);
                    if (found) {
                      setMajorName(found.name);
                    }
                  }}
                  disabled={
                    saving ||
                    (!isReadOnly &&
                      (organizationOptionsQuery.isPending ||
                        !managingDepartment ||
                        availableMajors.length === 0))
                  }
                  className={`h-10 text-sm ${
                    isReadOnly
                      ? 'pointer-events-none cursor-default border-slate-200 bg-white text-slate-900 opacity-100 focus:ring-0 disabled:bg-white disabled:text-slate-900 disabled:opacity-100'
                      : ''
                  }`}
                >
                  {!managingDepartment ? (
                    <option value="" disabled>
                      Vui lòng chọn khoa / đơn vị trước
                    </option>
                  ) : availableMajors.length === 0 ? (
                    <option value="" disabled>
                      {isDetailMode && majorName
                        ? `${majorName} (${majorCode || 'Mặc định'})`
                        : 'Không có ngành thuộc khoa này'}
                    </option>
                  ) : (
                    availableMajors.map((major) => (
                      <option key={major.code} value={major.code}>
                        {major.name} ({major.code})
                      </option>
                    ))
                  )}
                </Select>
              </FormField>

              <FormField label="KHÓA ÁP DỤNG" required>
                <InputGroup>
                  <InputAddon className="text-sm font-semibold">K</InputAddon>
                  <InputGroupInput
                    ref={cohortInputRef}
                    required
                    readOnly={isDetailMode || isReadOnly}
                    disabled={saving}
                    type="number"
                    min={1}
                    value={applicableCohort}
                    onChange={(event) => {
                      setApplicableCohort(event.target.value);
                      setError(null);
                    }}
                    placeholder="21"
                    aria-label="Số khóa áp dụng"
                    className={`h-10 text-sm ${
                      isReadOnly
                        ? 'cursor-default border-slate-200 bg-white font-medium text-slate-900 disabled:bg-white disabled:text-slate-900 disabled:opacity-100'
                        : 'font-semibold disabled:bg-slate-50 disabled:text-slate-700'
                    }`}
                  />
                </InputGroup>
              </FormField>
            </div>

            <FormField label="MÔ TẢ" className="flex flex-1 flex-col">
              <Textarea
                readOnly={isReadOnly}
                disabled={saving}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Mô tả mục tiêu, đối tượng áp dụng và lưu ý của bộ tiêu chí..."
                className={`min-h-[100px] flex-1 resize-none text-sm ${
                  isReadOnly
                    ? 'cursor-default border-slate-200 bg-white text-slate-900 focus:ring-0'
                    : ''
                }`}
              />
            </FormField>
          </div>
        </div>

        {/* Right Column: Cấu hình đánh giá & Phạm vi công bố (5 cols) */}
        <div className="flex h-full flex-col justify-between space-y-5 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 lg:col-span-5">
          <div>
            <span className="mb-2 block text-xs font-semibold tracking-wider text-slate-500 uppercase">
              LOẠI ĐÁNH GIÁ <span className="text-danger">*</span>
            </span>
            <div className="flex flex-col gap-2.5">
              <SelectionCard
                type="radio"
                name="templateKind"
                value="ADMISSION"
                disabled={saving}
                checked={templateKind === 'ADMISSION'}
                onCheckedChange={() => {
                  if (!isReadOnly) {
                    setTemplateKind('ADMISSION');
                  }
                }}
                title="Tuyển đầu vào"
                className={`p-3 text-xs ${
                  isReadOnly
                    ? 'pointer-events-none cursor-default border-slate-200 bg-white font-medium text-slate-900 opacity-100'
                    : ''
                }`}
              />
              <SelectionCard
                type="radio"
                name="templateKind"
                value="PROMOTION"
                disabled={saving}
                checked={templateKind === 'PROMOTION'}
                onCheckedChange={() => {
                  if (!isReadOnly) {
                    setTemplateKind('PROMOTION');
                  }
                }}
                title="Xét lên lớp"
                className={`p-3 text-xs ${
                  isReadOnly
                    ? 'pointer-events-none cursor-default border-slate-200 bg-white font-medium text-slate-900 opacity-100'
                    : ''
                }`}
              />
              <SelectionCard
                type="radio"
                name="templateKind"
                value="COMPLETION"
                disabled={saving}
                checked={templateKind === 'COMPLETION'}
                onCheckedChange={() => {
                  if (!isReadOnly) {
                    setTemplateKind('COMPLETION');
                  }
                }}
                title="Hoàn thành chương trình"
                className={`p-3 text-xs ${
                  isReadOnly
                    ? 'pointer-events-none cursor-default border-slate-200 bg-white font-medium text-slate-900 opacity-100'
                    : ''
                }`}
              />
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs font-semibold tracking-wider text-slate-500 uppercase">
              PHẠM VI CÔNG BỐ <span className="text-danger">*</span>
            </span>
            <div className="flex flex-col gap-2.5">
              <SelectionCard
                type="radio"
                name="publicationScope"
                value="DEPARTMENT"
                disabled={saving}
                checked={publicationScope === 'DEPARTMENT'}
                onCheckedChange={() => {
                  if (!isReadOnly) {
                    setPublicationScope('DEPARTMENT');
                  }
                }}
                title="Cấp Khoa / Viện"
                className={`p-3 text-xs ${
                  isReadOnly
                    ? 'pointer-events-none cursor-default border-slate-200 bg-white font-medium text-slate-900 opacity-100'
                    : ''
                }`}
              />
              <SelectionCard
                type="radio"
                name="publicationScope"
                value="SECTOR"
                disabled={saving}
                checked={publicationScope === 'SECTOR'}
                onCheckedChange={() => {
                  if (!isReadOnly) {
                    setPublicationScope('SECTOR');
                  }
                }}
                title="Cấp Ngành"
                className={`p-3 text-xs ${
                  isReadOnly
                    ? 'pointer-events-none cursor-default border-slate-200 bg-white font-medium text-slate-900 opacity-100'
                    : ''
                }`}
              />
              <SelectionCard
                type="radio"
                name="publicationScope"
                value="SCHOOL_WIDE"
                disabled={saving}
                checked={publicationScope === 'SCHOOL_WIDE'}
                onCheckedChange={() => {
                  if (!isReadOnly) {
                    setPublicationScope('SCHOOL_WIDE');
                  }
                }}
                title="Toàn trường"
                className={`p-3 text-xs ${
                  isReadOnly
                    ? 'pointer-events-none cursor-default border-slate-200 bg-white font-medium text-slate-900 opacity-100'
                    : ''
                }`}
              />
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700"
        >
          {error}
        </div>
      )}

      {/* Action buttons (only in create mode) */}
      {!isDetailMode && (
        <div className="mt-4 flex items-center justify-end gap-3">
          {onCancel && (
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={onCancel}
              className="h-10 w-24 text-sm font-semibold text-slate-700"
            >
              Hủy
            </Button>
          )}
          <Button
            type="submit"
            disabled={saving}
            className="bg-accent hover:bg-accent-strong h-10 w-24 text-sm font-semibold text-white"
          >
            {saving ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : 'Tạo'}
          </Button>
        </div>
      )}
    </form>
  );
}
