'use client';

import { useQuery } from '@tanstack/react-query';
import { BookOpenCheck, FileText, Layers, LoaderCircle, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { InputAddon, InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Select } from '@/components/ui/select';
import { SelectionCard } from '@/components/ui/selection-card';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useAuthSession } from '@/features/auth/components/auth-session-provider';
import { programCreationOptionsQueryOptions } from '@/features/programs/hooks/programs.queries';
import { createRuleSet, scoringErrorMessage } from '@/features/scoring/api/scoring.api';
import {
  reusableCriteriaQueryOptions,
  reusableSourcesQueryOptions,
  reusableSourceVersionsQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import type {
  CreateRuleSetInput,
  PublicationScope,
  ReusableSourceKind,
  ScoringRuleSet,
} from '@/features/scoring/types/scoring.types';
import { useDebounce } from '@/hooks/use-debounce';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

import { ReusableCriterionCard } from '../dialogs/reusable-criterion-card';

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

export function RuleSetSetup({
  initialSystemTemplateId,
  initialTemplateKind,
  initialApplicableCohort,
  initialName,
  initialDescription,
  onCreated,
  onCancel,
}: {
  initialSystemTemplateId?: string;
  initialTemplateKind?: CreateRuleSetInput['templateKind'];
  initialApplicableCohort?: string;
  initialName?: string;
  initialDescription?: string;
  onCreated: (ruleSet: ScoringRuleSet) => Promise<void>;
  onCancel?: () => void;
}) {
  const { user } = useAuthSession();
  const defaultAuthorRole = user.roleCodes?.[0]
    ? (ROLE_TITLE_LABELS[user.roleCodes[0]] ?? user.roleCodes[0])
    : '';
  const [applicableCohort, setApplicableCohort] = useState(
    initialApplicableCohort ? initialApplicableCohort.replace(/^K/i, '') : '',
  );
  const [name, setName] = useState(initialName ?? '');
  const [description, setDescription] = useState(initialDescription ?? '');
  const [authorName, setAuthorName] = useState(user?.name ?? '');
  const [authorRole, setAuthorRole] = useState(defaultAuthorRole);
  const [managingDepartment, setManagingDepartment] = useState('');
  const [majorCode, setMajorCode] = useState<string>('');
  const [majorName, setMajorName] = useState<string>('Kỹ thuật Phần mềm');
  const [publicationScope, setPublicationScope] = useState<PublicationScope>('DEPARTMENT');
  const [templateKind, setTemplateKind] = useState<CreateRuleSetInput['templateKind']>(
    initialTemplateKind ?? 'ADMISSION',
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Reuse state
  const [reuseEnabled, setReuseEnabled] = useState(Boolean(initialSystemTemplateId));
  const [sourceKind, setSourceKind] = useState<ReusableSourceKind>('SYSTEM');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [sourcePage, setSourcePage] = useState(1);
  const [sourceRuleSetId, setSourceRuleSetId] = useState(initialSystemTemplateId ?? '');
  const [sourceVersionId, setSourceVersionId] = useState('');
  const [criteriaPage, setCriteriaPage] = useState(1);
  const [selectedCriterionIds, setSelectedCriterionIds] = useState<string[]>([]);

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
    setSourcePage(1);
  }, [debouncedSearch]);

  const sourcesQuery = useQuery(
    reusableSourcesQueryOptions(
      {
        kind: sourceKind,
        search: debouncedSearch,
        page: sourcePage,
        limit: 20,
      },
      reuseEnabled,
    ),
  );
  const sources = sourcesQuery.data?.items ?? [];
  const sourcesPagination = sourcesQuery.data?.pagination;

  const versionsQuery = useQuery(
    reusableSourceVersionsQueryOptions(
      sourceRuleSetId,
      undefined,
      reuseEnabled && Boolean(sourceRuleSetId),
    ),
  );
  const versions = versionsQuery.data?.items ?? [];

  useEffect(() => {
    if (sources.length > 0) {
      if (!sourceRuleSetId || !sources.some((s) => s.id === sourceRuleSetId)) {
        setSourceRuleSetId(sources[0].id);
      }
    } else if (!sourcesQuery.isPending) {
      setSourceRuleSetId('');
    }
  }, [sources, sourceRuleSetId, sourcesQuery.isPending]);

  useEffect(() => {
    if (!sourceRuleSetId) {
      setSourceVersionId('');
      return;
    }
    if (versions.length > 0) {
      setSourceVersionId((current) =>
        versions.some((item) => item.id === current) ? current : (versions[0]?.id ?? ''),
      );
    } else if (!versionsQuery.isPending) {
      setSourceVersionId('');
    }
  }, [sourceRuleSetId, versions, versionsQuery.isPending]);

  const criteriaQuery = useQuery(
    reusableCriteriaQueryOptions(
      sourceVersionId,
      { page: criteriaPage, limit: 10 },
      reuseEnabled && Boolean(sourceVersionId),
    ),
  );
  const criteria = criteriaQuery.data?.items ?? [];
  const criteriaPagination = criteriaQuery.data?.pagination;

  const allCurrentPageSelected =
    criteria.length > 0 &&
    criteria.every((criterion) => selectedCriterionIds.includes(criterion.id));

  function toggleSelectAllCurrentPage() {
    if (allCurrentPageSelected) {
      const currentPageIds = new Set(criteria.map((c) => c.id));
      setSelectedCriterionIds((current) => current.filter((id) => !currentPageIds.has(id)));
    } else {
      const next = new Set(selectedCriterionIds);
      criteria.forEach((c) => next.add(c.id));
      setSelectedCriterionIds(Array.from(next));
    }
  }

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
            templateKind,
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

        <FormField
          label="TÁC GIẢ (HỌ VÀ TÊN)"
          helper="Họ và tên người biên soạn hoặc phụ trách bộ tiêu chí."
        >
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
              if (found) {
                setMajorName(found.name);
              }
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
            LOẠI ĐÁNH GIÁ <span className="text-[#ba1a1a]">*</span>
          </span>
          <p className="mb-3 text-xs text-[#747782]">
            Đợt xét duyệt chỉ chọn được bộ tiêu chí đúng loại. Bộ tiêu chí chưa phân loại không thể
            dùng cho đợt mới.
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <SelectionCard
              type="radio"
              name="templateKind"
              value="ADMISSION"
              checked={templateKind === 'ADMISSION'}
              onCheckedChange={() => setTemplateKind('ADMISSION')}
              title="Tuyển đầu vào"
              description="Dùng cho đợt xét tuyển sinh viên vào chương trình."
            />

            <SelectionCard
              type="radio"
              name="templateKind"
              value="PROMOTION"
              checked={templateKind === 'PROMOTION'}
              onCheckedChange={() => setTemplateKind('PROMOTION')}
              title="Xét lên lớp"
              description="Dùng cho đợt xét sinh viên đủ điều kiện tiếp tục học."
            />

            <SelectionCard
              type="radio"
              name="templateKind"
              value="COMPLETION"
              checked={templateKind === 'COMPLETION'}
              onCheckedChange={() => setTemplateKind('COMPLETION')}
              title="Hoàn thành chương trình"
              description="Dùng cho đợt xét sinh viên hoàn thành chương trình."
            />
          </div>
        </div>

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
          <div className="mt-4 space-y-4 border-t border-[#d9e2ff] pt-4">
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="grid h-10 grid-cols-2 items-center rounded-lg border border-[#d5d8df] bg-[#eceef1] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setSourceKind('SYSTEM');
                    setSearch('');
                    setSourcePage(1);
                    setSourceRuleSetId('');
                    setSourceVersionId('');
                    setSelectedCriterionIds([]);
                    setCriteriaPage(1);
                  }}
                  className={`flex h-8 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-all ${
                    sourceKind === 'SYSTEM'
                      ? 'bg-white text-[#002b6b] shadow-xs'
                      : 'text-[#5d5f68] hover:text-[#191c1e]'
                  }`}
                >
                  <BookOpenCheck className="size-3.5" />
                  Mẫu hệ thống
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSourceKind('RULE_SET');
                    setSearch('');
                    setSourcePage(1);
                    setSourceRuleSetId('');
                    setSourceVersionId('');
                    setSelectedCriterionIds([]);
                    setCriteriaPage(1);
                  }}
                  className={`flex h-8 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-all ${
                    sourceKind === 'RULE_SET'
                      ? 'bg-white text-[#002b6b] shadow-xs'
                      : 'text-[#5d5f68] hover:text-[#191c1e]'
                  }`}
                >
                  <Layers className="size-3.5" />
                  Bộ tiêu chí của bạn
                </button>
              </div>

              <div className="relative w-full">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#747782]"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm kiếm theo tên..."
                  className="h-10 w-full rounded-lg border border-[#c4c6d2] bg-white pr-8 pl-9 text-sm text-[#191c1e] transition-colors outline-none placeholder:text-[#747782] focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
                />
                {sourcesQuery.isFetching && (
                  <LoaderCircle className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-[#395ca5]" />
                )}
              </div>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#434651] uppercase">
                  Bộ tiêu chí nguồn
                </label>
                <select
                  value={sourceRuleSetId}
                  onChange={(event) => {
                    setSourceRuleSetId(event.target.value);
                    setSourceVersionId('');
                    setSelectedCriterionIds([]);
                    setCriteriaPage(1);
                  }}
                  disabled={sourcesQuery.isPending}
                  className="h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm text-[#191c1e] transition-colors outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20 disabled:cursor-not-allowed disabled:bg-[#f2f4f7] disabled:text-[#747782]"
                >
                  {sources.length === 0 ? (
                    <option value="">
                      {sourcesQuery.isPending
                        ? '-- Đang tải danh sách... --'
                        : '-- Không tìm thấy bộ tiêu chí nguồn phù hợp --'}
                    </option>
                  ) : (
                    sources.map((source) => (
                      <option key={source.id} value={source.id}>
                        {source.name} {source.programId ? `· ${source.programId}` : ''}
                        {source.criterionCount ? ` (${source.criterionCount} tiêu chí)` : ''}
                      </option>
                    ))
                  )}
                </select>

                {sourcesPagination && sourcesPagination.totalPages > 1 ? (
                  <div className="mt-2 flex items-center justify-between text-[11px] text-[#747782]">
                    <span>
                      Trang {sourcesPagination.page} / {sourcesPagination.totalPages} (
                      {sourcesPagination.total} nguồn)
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!sourcesPagination.hasPreviousPage || sourcesQuery.isFetching}
                        onClick={() => setSourcePage((p) => Math.max(1, p - 1))}
                        className="h-6.5 px-2 text-[11px]"
                      >
                        Trang trước
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!sourcesPagination.hasNextPage || sourcesQuery.isFetching}
                        onClick={() => setSourcePage((p) => p + 1)}
                        className="h-6.5 px-2 text-[11px]"
                      >
                        Trang sau
                      </Button>
                    </div>
                  </div>
                ) : null}

                {sourcesQuery.error ? (
                  <p role="alert" className="mt-1 text-xs text-[#ba1a1a]">
                    {scoringErrorMessage(sourcesQuery.error)}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#434651] uppercase">
                  Phiên bản nguồn
                </label>
                <select
                  value={sourceVersionId}
                  disabled={!sourceRuleSetId || versionsQuery.isPending || sourceKind === 'SYSTEM'}
                  onChange={(event) => {
                    setSourceVersionId(event.target.value);
                    setSelectedCriterionIds([]);
                    setCriteriaPage(1);
                  }}
                  className="h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm text-[#191c1e] transition-colors outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20 disabled:cursor-not-allowed disabled:bg-[#f2f4f7] disabled:text-[#747782]"
                >
                  {!sourceRuleSetId ? (
                    <option value="">Vui lòng chọn bộ tiêu chí nguồn trước</option>
                  ) : sourceKind === 'SYSTEM' ? (
                    <option value={sourceVersionId}>
                      Phiên bản {versions[0]?.versionNumber ?? 1} · Mẫu hệ thống
                    </option>
                  ) : versions.length ? (
                    versions.map((version) => (
                      <option key={version.id} value={version.id}>
                        Phiên bản {version.versionNumber} ·{' '}
                        {version.status === 'DRAFT' ? 'Bản nháp' : 'Hoạt động'}
                      </option>
                    ))
                  ) : (
                    <option value="">Không có phiên bản hợp lệ</option>
                  )}
                </select>

                {versionsQuery.error ? (
                  <p role="alert" className="mt-1 text-xs text-[#ba1a1a]">
                    {scoringErrorMessage(versionsQuery.error)}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="border-t border-[#d9e2ff] pt-4">
              <div className="flex items-center justify-between gap-3 pb-3">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-[#191c1e]">Danh sách tiêu chí</h3>
                  <span className="rounded-full bg-[#e8eefc] px-2.5 py-0.5 text-xs font-bold text-[#002b6b]">
                    {selectedCriterionIds.length} đã chọn
                  </span>
                  {criteriaPagination?.total ? (
                    <span className="text-xs text-[#747782]">
                      / {criteriaPagination.total} tiêu chí
                    </span>
                  ) : null}
                </div>

                {sourceVersionId && criteria.length ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={toggleSelectAllCurrentPage}
                    className="h-8 text-xs font-semibold text-[#002b6b] hover:bg-[#e9efff]"
                  >
                    {allCurrentPageSelected ? 'Bỏ chọn tất cả trang này' : 'Chọn tất cả trang này'}
                  </Button>
                ) : null}
              </div>

              {!sourceRuleSetId ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#c4c6d2] bg-white px-6 py-8 text-center">
                  <div className="grid size-10 place-items-center rounded-full bg-[#f2f4f7] text-[#747782]">
                    <FileText className="size-5" />
                  </div>
                  <p className="mt-2 text-xs font-semibold text-[#191c1e]">
                    {sourcesQuery.isPending
                      ? 'Đang tải danh sách bộ tiêu chí nguồn...'
                      : sources.length === 0
                        ? 'Không tìm thấy bộ tiêu chí nguồn nào'
                        : 'Chưa chọn bộ tiêu chí nguồn'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#747782]">
                    {sources.length === 0
                      ? 'Thử thay đổi từ khóa tìm kiếm hoặc chuyển đổi giữa Mẫu hệ thống và Bộ tiêu chí của bạn.'
                      : 'Vui lòng chọn một bộ tiêu chí nguồn ở trên để xem danh sách tiêu chí.'}
                  </p>
                </div>
              ) : criteriaQuery.isPending && !criteriaQuery.data ? (
                <DetailSkeleton className="bg-white" label="Đang tải tiêu chí nguồn" />
              ) : criteriaQuery.error ? (
                <p role="alert" className="rounded-lg bg-[#ffdad6] p-3 text-sm text-[#93000a]">
                  {scoringErrorMessage(criteriaQuery.error)}
                </p>
              ) : criteria.length ? (
                <div className="space-y-3">
                  <div className="grid gap-3">
                    {criteria.map((criterion) => {
                      const checked = selectedCriterionIds.includes(criterion.id);
                      return (
                        <ReusableCriterionCard
                          key={criterion.id}
                          criterion={criterion}
                          checked={checked}
                          onToggleSelect={() =>
                            setSelectedCriterionIds((current) =>
                              checked
                                ? current.filter((id) => id !== criterion.id)
                                : [...current, criterion.id],
                            )
                          }
                        />
                      );
                    })}
                  </div>

                  {criteriaPagination && criteriaPagination.totalPages > 1 ? (
                    <div className="flex items-center justify-between border-t border-[#d9e2ff] pt-3 text-xs text-[#747782]">
                      <span>
                        Trang {criteriaPagination.page} / {criteriaPagination.totalPages} (
                        {criteriaPagination.total} tiêu chí)
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!criteriaPagination.hasPreviousPage || criteriaQuery.isFetching}
                          onClick={() => setCriteriaPage((p) => Math.max(1, p - 1))}
                          className="h-8 px-3 text-xs"
                        >
                          Trang trước
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!criteriaPagination.hasNextPage || criteriaQuery.isFetching}
                          onClick={() => setCriteriaPage((p) => p + 1)}
                          className="h-8 px-3 text-xs"
                        >
                          Trang sau
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#c4c6d2] bg-white px-6 py-6 text-center">
                  <p className="text-xs font-semibold text-[#191c1e]">Không có tiêu chí</p>
                  <p className="mt-0.5 text-[11px] text-[#747782]">
                    Phiên bản được chọn chưa có tiêu chí để dùng lại.
                  </p>
                </div>
              )}
            </div>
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
    </form>
  );
}
