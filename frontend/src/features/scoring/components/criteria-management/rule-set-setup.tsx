'use client';

import { Eye, LoaderCircle, Plus } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { fieldClass, Input } from '@/components/ui/input';
import { InputAddon, InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Select } from '@/components/ui/select';
import { SelectionCard } from '@/components/ui/selection-card';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useAuthSession } from '@/features/auth/components/auth-session-provider';
import { programCreationOptionsQueryOptions } from '@/features/programs/hooks/programs.queries';
import {
  createRuleSet,
  listCriteria,
  listRuleSets,
  listSystemTemplateCriteria,
  listSystemTemplates,
  listVersions,
  scoringErrorMessage,
} from '@/features/scoring/api/scoring.api';
import { SourceCriteriaDetailDialog } from './source-criteria-detail-dialog';
import type {
  EvaluationCriterion,
  PublicationScope,
  RuleSetVersion,
  ScoringRuleSet,
  SystemScoringTemplate,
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

const metricLabels: Record<string, string> = {
  CONDUCT_SCORE: 'Điểm rèn luyện',
  GPA: 'Điểm trung bình',
};

function metricLabel(metricCode: string): string {
  return metricLabels[metricCode] ?? metricCode;
}

export function RuleSetSetup({
  initialSystemTemplateId,
  onCreated,
  onCancel,
}: {
  initialSystemTemplateId?: string;
  onCreated: (ruleSet: ScoringRuleSet) => Promise<void>;
  onCancel?: () => void;
}) {
  const { user } = useAuthSession();
  const defaultAuthorRole = user.roleCodes?.[0]
    ? (ROLE_TITLE_LABELS[user.roleCodes[0]] ?? user.roleCodes[0])
    : '';
  const [applicableCohort, setApplicableCohort] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [authorName, setAuthorName] = useState(user?.name ?? '');
  const [authorRole, setAuthorRole] = useState(defaultAuthorRole);
  const [managingDepartment, setManagingDepartment] = useState('');
  const [majorCode, setMajorCode] = useState<string>('');
  const [majorName, setMajorName] = useState<string>('Kỹ thuật Phần mềm');
  const [publicationScope, setPublicationScope] = useState<PublicationScope>('DEPARTMENT');
  const [showDetailDialog, setShowDetailDialog] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [reuseEnabled, setReuseEnabled] = useState(Boolean(initialSystemTemplateId));
  const [sourceRuleSets, setSourceRuleSets] = useState<ScoringRuleSet[]>([]);
  const [systemTemplates, setSystemTemplates] = useState<SystemScoringTemplate[]>([]);
  const [sourceKind, setSourceKind] = useState<'RULE_SET' | 'SYSTEM'>('SYSTEM');
  const [sourceVersions, setSourceVersions] = useState<RuleSetVersion[]>([]);
  const [sourceCriteria, setSourceCriteria] = useState<EvaluationCriterion[]>([]);
  const [sourceRuleSetId, setSourceRuleSetId] = useState(initialSystemTemplateId ?? '');
  const [sourceVersionId, setSourceVersionId] = useState('');
  const [selectedCriterionIds, setSelectedCriterionIds] = useState<string[]>([]);
  const [loadingSources, setLoadingSources] = useState(false);
  const [sourcesLoaded, setSourcesLoaded] = useState(false);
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
    if (!managingDepartment) return null;
    return organizationUnits.find(
      (f) => f.code === managingDepartment || f.name === managingDepartment,
    );
  }, [organizationUnits, managingDepartment]);

  const effectiveFacultyCode = selectedFaculty?.code ?? managingDepartment;

  const availableMajors = useMemo(() => {
    if (!effectiveFacultyCode) return [];
    return allMajors.filter((m) => m.facultyCode === effectiveFacultyCode);
  }, [allMajors, effectiveFacultyCode]);

  useEffect(() => {
    if (managingDepartment || organizationUnits.length === 0) {
      return;
    }

    const defaultUnit =
      organizationUnits.find((unit) => unit.code === 'FIT') ?? organizationUnits[0];
    setManagingDepartment(defaultUnit.code);
  }, [managingDepartment, organizationUnits]);

  useEffect(() => {
    if (availableMajors.length === 0) {
      setMajorCode('');
      setMajorName('');
      return;
    }
    const match = availableMajors.find((m) => m.code === majorCode || m.name === majorName);
    if (match) {
      setMajorCode(match.code);
      setMajorName(match.name);
    } else {
      setMajorCode(availableMajors[0].code);
      setMajorName(availableMajors[0].name);
    }
  }, [availableMajors, majorCode, majorName]);

  useEffect(() => {
    if (!reuseEnabled || sourcesLoaded) {
      return;
    }
    setLoadingSources(true);
    Promise.all([listRuleSets({ limit: 50 }), listSystemTemplates()])
      .then(([ruleSetPage, templates]) => {
        const ruleSets = ruleSetPage.items;
        setSourceRuleSets(ruleSets.filter((ruleSet) => ruleSet.isActive));
        setSystemTemplates(templates);
        if (initialSystemTemplateId && templates.some((t) => t.id === initialSystemTemplateId)) {
          setSourceKind('SYSTEM');
          setSourceRuleSetId(initialSystemTemplateId);
        } else if (templates[0]) {
          setSourceKind('SYSTEM');
          setSourceRuleSetId(templates[0].id);
        } else {
          setSourceKind('RULE_SET');
          setSourceRuleSetId(ruleSets.find((ruleSet) => ruleSet.isActive)?.id ?? '');
        }
      })
      .catch((cause) => setError(scoringErrorMessage(cause)))
      .finally(() => {
        setSourcesLoaded(true);
        setLoadingSources(false);
      });
  }, [initialSystemTemplateId, reuseEnabled, sourcesLoaded]);

  useEffect(() => {
    setSourceVersions([]);
    setSourceVersionId('');
    setSourceCriteria([]);
    setSelectedCriterionIds([]);
    if (!reuseEnabled || !sourceRuleSetId) {
      return;
    }
    setLoadingSources(true);
    if (sourceKind === 'SYSTEM') {
      const template = systemTemplates.find((item) => item.id === sourceRuleSetId);
      setSourceVersionId(template?.latestVersion?.id ?? '');
      listSystemTemplateCriteria(sourceRuleSetId)
        .then((criteria) => {
          setSourceCriteria(criteria);
          if (sourceRuleSetId === initialSystemTemplateId) {
            setSelectedCriterionIds(criteria.map((criterion) => criterion.id));
          }
        })
        .catch((cause) => setError(getApiErrorMessage(cause)))
        .finally(() => setLoadingSources(false));
      return;
    }
    listVersions(sourceRuleSetId)
      .then((items) => {
        setSourceVersions(items);
        setSourceVersionId(items[0]?.id ?? '');
      })
      .catch((cause) => setError(scoringErrorMessage(cause)))
      .finally(() => setLoadingSources(false));
  }, [initialSystemTemplateId, reuseEnabled, sourceKind, sourceRuleSetId, systemTemplates]);

  useEffect(() => {
    setSourceCriteria([]);
    setSelectedCriterionIds([]);
    if (!reuseEnabled || sourceKind === 'SYSTEM' || !sourceVersionId) {
      return;
    }
    setLoadingSources(true);
    listCriteria(sourceVersionId)
      .then(setSourceCriteria)
      .catch((cause) => setError(scoringErrorMessage(cause)))
      .finally(() => setLoadingSources(false));
  }, [reuseEnabled, sourceKind, sourceVersionId]);

  const allSourceCriteriaSelected =
    sourceCriteria.length > 0 &&
    sourceCriteria.every((criterion) => selectedCriterionIds.includes(criterion.id));

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setSaving(true);
        setError(null);
        try {
          const selectedMajor = availableMajors.find(
            (m) => m.code === majorCode || m.name === majorName,
          );
          const ruleSet = await createRuleSet({
            programId: `K${applicableCohort}`,
            name,
            description,
            authorName: authorName.trim(),
            authorRole: authorRole.trim(),
            managingDepartment: selectedFaculty?.name ?? managingDepartment,
            majorCode: selectedMajor?.code ?? majorCode,
            majorName: selectedMajor?.name ?? majorName,
            publicationScope,
            reuseCriterionIds: reuseEnabled ? selectedCriterionIds : [],
          });
          await onCreated(ruleSet);
          notification.success('Đã tạo bộ tiêu chí mới.');
        } catch (cause) {
          setError(scoringErrorMessage(cause));
        } finally {
          setSaving(false);
        }
      }}
      className="mx-auto mt-8 max-w-4xl rounded-xl border border-[#c4c6d2] bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
    >
      <h2 className="text-lg font-semibold">Khởi tạo bộ tiêu chí</h2>
      <p className="mt-1 text-sm text-[#434651]">
        Tạo bộ quy tắc đầu tiên cho chương trình thuộc phạm vi của bạn.
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <FormField label="TÊN DỰ KIẾN" required>
          <Input
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Bộ tiêu chí cho KSTN K18"
          />
        </FormField>

        <FormField label="KHÓA ÁP DỤNG" required helper="Nhập số khóa, ví dụ 18 tương ứng K18.">
          <InputGroup>
            <InputAddon>K</InputAddon>
            <InputGroupInput
              required
              type="number"
              min={0}
              value={applicableCohort}
              onChange={(event) => setApplicableCohort(event.target.value)}
              placeholder="0"
              aria-label="Số khóa áp dụng"
            />
          </InputGroup>
        </FormField>

        <FormField label="TÁC GIẢ (HỌ VÀ TÊN)" helper="Họ và tên người biên soạn hoặc phụ trách bộ tiêu chí.">
          <Input
            value={authorName}
            onChange={(event) => setAuthorName(event.target.value)}
            placeholder="Ví dụ: TS. Nguyễn Văn A"
          />
        </FormField>

        <FormField label="CHỨC VỤ" helper="Chức vụ hoặc vai trò của tác giả.">
          <Input
            value={authorRole}
            onChange={(event) => setAuthorRole(event.target.value)}
            placeholder="Ví dụ: Chủ nhiệm ngành Kỹ thuật Phần mềm"
          />
        </FormField>

        <FormField
          label="KHOA / ĐƠN VỊ QUẢN LÝ"
          required
          error={
            organizationOptionsQuery.error
              ? getApiErrorMessage(organizationOptionsQuery.error)
              : null
          }
        >
          <SearchableSelect
            options={facultyOptions}
            value={managingDepartment}
            onChange={(val) => setManagingDepartment(val)}
            placeholder={
              organizationOptionsQuery.isPending ? 'Đang tải khoa / viện...' : 'Chọn khoa / viện'
            }
            searchPlaceholder="Tìm kiếm khoa / viện..."
            disabled={organizationOptionsQuery.isPending || organizationUnits.length === 0}
            required
          />
        </FormField>

        <FormField
          label="NGÀNH ÁP DỤNG"
          required
          helper={
            !managingDepartment ? 'Cần chọn Khoa / Đơn vị quản lý trước để chọn ngành.' : undefined
          }
        >
          <Select
            required
            value={majorCode}
            onChange={(event) => {
              const code = event.target.value;
              setMajorCode(code);
              const found = availableMajors.find((m) => m.code === code);
              if (found) setMajorName(found.name);
            }}
            disabled={
              organizationOptionsQuery.isPending ||
              !managingDepartment ||
              availableMajors.length === 0
            }
          >
            {!managingDepartment ? (
              <option value="" disabled>
                Vui lòng chọn khoa / đơn vị quản lý trước
              </option>
            ) : availableMajors.length === 0 ? (
              <option value="" disabled>
                Không có ngành thuộc khoa này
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

        <div className="sm:col-span-2">
          <span className="mb-1.5 block text-[12px] font-semibold tracking-[0.04em] text-[#434651] uppercase">
            PHẠM VI CÔNG BỐ <span className="text-[#ba1a1a]">*</span>
          </span>
          <div className="grid gap-3 sm:grid-cols-3">
            <SelectionCard
              type="radio"
              name="publicationScope"
              value="SECTOR"
              checked={publicationScope === 'SECTOR'}
              onCheckedChange={() => setPublicationScope('SECTOR')}
              title="Cấp Ngành"
              description="Giới hạn sử dụng trong nội bộ ngành này, ẩn với các ngành khác trong và ngoài Khoa."
            />

            <SelectionCard
              type="radio"
              name="publicationScope"
              value="DEPARTMENT"
              checked={publicationScope === 'DEPARTMENT'}
              onCheckedChange={() => setPublicationScope('DEPARTMENT')}
              title="Cấp Khoa / Viện"
              description="Bộ tiêu chí hiển thị & áp dụng cho các ngành thuộc Khoa này."
            />

            <SelectionCard
              type="radio"
              name="publicationScope"
              value="SCHOOL_WIDE"
              checked={publicationScope === 'SCHOOL_WIDE'}
              onCheckedChange={() => setPublicationScope('SCHOOL_WIDE')}
              title="Toàn trường"
              description="Bộ tiêu chí hiển thị cho tất cả các Khoa & Ngành trong toàn trường."
            />
          </div>
        </div>

        <FormField label="MÔ TẢ" className="sm:col-span-2">
          <Textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
          />
        </FormField>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-[#ba1a1a]">
          {error}
        </p>
      )}

      <section className="mt-6 rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-4">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={reuseEnabled}
            onChange={(event) => {
              const checked = event.target.checked;
              setReuseEnabled(checked);
              if (!checked) {
                setSelectedCriterionIds([]);
              }
            }}
            className="mt-1 size-4 accent-[#002b6b]"
          />
          <span>
            <span className="block text-sm font-semibold text-[#002b6b]">
              Sử dụng lại các tiêu chí từ bộ tiêu chí có sẵn
            </span>
            <span className="mt-1 block text-[13px] text-[#434651]">
              Tùy chọn. Chọn tiêu chí của bạn hoặc mẫu hệ thống để sao chép vào bộ mới trước khi
              tiếp tục chỉnh sửa.
            </span>
          </span>
        </label>

        {reuseEnabled ? (
          <div className="mt-4 border-t border-[#d9e2ff] pt-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                <span className="mb-1.5 block text-[12px] font-semibold">BỘ TIÊU CHÍ NGUỒN</span>
                <select
                  value={sourceRuleSetId ? `${sourceKind}:${sourceRuleSetId}` : ''}
                  onChange={(event) => {
                    const [kind, id] = event.target.value.split(':', 2);
                    setSourceKind(kind === 'SYSTEM' ? 'SYSTEM' : 'RULE_SET');
                    setSourceRuleSetId(id ?? '');
                  }}
                  className={fieldClass}
                >
                  <option value="">Chọn bộ tiêu chí nguồn</option>
                  {systemTemplates.length ? (
                    <optgroup label="Mẫu hệ thống">
                      {systemTemplates.map((template) => (
                        <option key={template.id} value={`SYSTEM:${template.id}`}>
                          {template.name} · {template.criterionCount} tiêu chí
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                  {sourceRuleSets.length ? (
                    <optgroup label="Bộ tiêu chí của bạn">
                      {sourceRuleSets.map((ruleSet) => (
                        <option key={ruleSet.id} value={`RULE_SET:${ruleSet.id}`}>
                          {ruleSet.name} · {ruleSet.programId}
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                </select>
              </label>
              <label>
                <span className="mb-1.5 block text-[12px] font-semibold">PHIÊN BẢN NGUỒN</span>
                {sourceKind === 'SYSTEM' ? (
                  <select value={sourceVersionId} disabled className={fieldClass}>
                    <option value={sourceVersionId}>
                      {sourceVersionId
                        ? `Phiên bản ${systemTemplates.find((item) => item.id === sourceRuleSetId)?.latestVersion?.versionNumber ?? 1} · Hệ thống`
                        : 'Chọn bộ tiêu chí nguồn'}
                    </option>
                  </select>
                ) : (
                  <select
                    value={sourceVersionId}
                    onChange={(event) => setSourceVersionId(event.target.value)}
                    className={fieldClass}
                  >
                    {sourceVersions.map((version) => (
                      <option key={version.id} value={version.id}>
                        Phiên bản {version.versionNumber} ·{' '}
                        {version.status === 'PUBLISHED' ? 'Hoạt động' : 'Bản nháp'}
                      </option>
                    ))}
                  </select>
                )}
              </label>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#d9e2ff] pt-4">
              <p className="text-sm font-semibold text-[#191c1e]">
                Chọn tiêu chí ({selectedCriterionIds.length}/{sourceCriteria.length})
              </p>
              {sourceCriteria.length ? (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowDetailDialog(true)}
                    className="border-[#395ca5] bg-white text-[#002b6b] hover:bg-[#e9efff]"
                  >
                    <Eye aria-hidden="true" className="mr-1.5 size-3.5 text-[#002b6b]" />
                    Xem chi tiết
                  </Button>
                  <Button
                    type="button"
                    variant="navy"
                    size="sm"
                    onClick={() =>
                      setSelectedCriterionIds(
                        allSourceCriteriaSelected
                          ? []
                          : sourceCriteria.map((criterion) => criterion.id),
                      )
                    }
                  >
                    {allSourceCriteriaSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
                  </Button>
                </div>
              ) : null}
            </div>

            {loadingSources ? (
              <DetailSkeleton className="mt-3 bg-white" label="Đang tải tiêu chí nguồn" />
            ) : sourceCriteria.length ? (
              <div className="mt-3 grid max-h-56 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {sourceCriteria.map((criterion) => {
                  const checked = selectedCriterionIds.includes(criterion.id);
                  const cleanName = criterion.name || criterion.code;

                  return (
                    <label
                      key={criterion.id}
                      className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 text-xs transition-colors ${
                        checked
                          ? 'border-[#002b6b] bg-white shadow-xs'
                          : 'border-[#c4c6d2] bg-[#f7f9fc] text-[#434651] hover:bg-white'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedCriterionIds((current) =>
                              checked
                                ? current.filter((id) => id !== criterion.id)
                                : [...current, criterion.id],
                            )
                          }
                          className="size-4 shrink-0 accent-[#002b6b]"
                        />
                        <span className="truncate font-semibold text-[#191c1e]">{cleanName}</span>
                      </div>
                      <span className="shrink-0 text-[11px] font-medium text-[#747782]">
                        {criterion.rules?.length > 0
                          ? `${criterion.rules.length} quy tắc`
                          : 'Tiêu chuẩn'}{' '}
                        · {criterion.maxScore}đ
                      </span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <p className="mt-3 rounded-lg border border-dashed border-[#c4c6d2] bg-white p-4 text-center text-sm text-[#434651]">
                Phiên bản được chọn chưa có tiêu chí để dùng lại.
              </p>
            )}
          </div>
        ) : null}
      </section>

      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {onCancel ? (
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={onCancel}
            className="h-10"
          >
            Hủy
          </Button>
        ) : null}
        <Button
          type="submit"
          disabled={saving}
          className="h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
        >
          {saving ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          ) : (
            <Plus aria-hidden="true" />
          )}
          Tạo bộ tiêu chí
        </Button>
      </div>

      {showDetailDialog && sourceCriteria.length ? (
        <SourceCriteriaDetailDialog
          title={
            sourceKind === 'SYSTEM'
              ? (systemTemplates.find((t) => t.id === sourceRuleSetId)?.name ??
                'Bộ tiêu chí mẫu hệ thống')
              : (sourceRuleSets.find((r) => r.id === sourceRuleSetId)?.name ?? 'Bộ tiêu chí nguồn')
          }
          versionLabel={
            sourceKind === 'SYSTEM'
              ? `Phiên bản ${systemTemplates.find((t) => t.id === sourceRuleSetId)?.latestVersion?.versionNumber ?? 1} · Hệ thống`
              : `Phiên bản ${sourceVersions.find((v) => v.id === sourceVersionId)?.versionNumber ?? 1}`
          }
          criteria={sourceCriteria}
          selectedCriterionIds={selectedCriterionIds}
          onToggleCriterion={(id) =>
            setSelectedCriterionIds((current) =>
              current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
            )
          }
          onSelectAll={() =>
            setSelectedCriterionIds(
              allSourceCriteriaSelected ? [] : sourceCriteria.map((criterion) => criterion.id),
            )
          }
          onClose={() => setShowDetailDialog(false)}
        />
      ) : null}
    </form>
  );
}
