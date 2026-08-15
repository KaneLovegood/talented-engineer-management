"use client";

import {
  Eye,
  LoaderCircle,
  Plus,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
  DetailSkeleton,
} from "@/components/ui/skeleton";
import { programCreationOptionsQueryOptions } from "@/features/programs/hooks/programs.queries";
import {
  createRuleSet,
  listCriteria,
  listRuleSets,
  listSystemTemplateCriteria,
  listSystemTemplates,
  listVersions,
  scoringErrorMessage,
} from "@/features/scoring/api/scoring.api";
import { SourceCriteriaDetailDialog } from "@/features/scoring/components/source-criteria-detail-dialog";
import type {
  EvaluationCriterion,
  PublicationScope,
  RuleSetVersion,
  ScoringRuleSet,
  SystemScoringTemplate,
} from "@/features/scoring/types/scoring.types";
import { getApiErrorMessage } from "@/lib/api-error";
import { notification } from "@/lib/notification";

const fieldClass =
  "h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20";

const metricLabels: Record<string, string> = {
  CONDUCT_SCORE: "Điểm rèn luyện",
  GPA: "Điểm trung bình",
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
  const [applicableCohort, setApplicableCohort] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [managingDepartment, setManagingDepartment] = useState("");
  const [majorCode, setMajorCode] = useState<string>("");
  const [majorName, setMajorName] = useState<string>("Kỹ thuật Phần mềm");
  const [publicationScope, setPublicationScope] =
    useState<PublicationScope>("DEPARTMENT");
  const [showDetailDialog, setShowDetailDialog] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [reuseEnabled, setReuseEnabled] = useState(Boolean(initialSystemTemplateId));
  const [sourceRuleSets, setSourceRuleSets] = useState<ScoringRuleSet[]>([]);
  const [systemTemplates, setSystemTemplates] = useState<SystemScoringTemplate[]>([]);
  const [sourceKind, setSourceKind] = useState<"RULE_SET" | "SYSTEM">("SYSTEM");
  const [sourceVersions, setSourceVersions] = useState<RuleSetVersion[]>([]);
  const [sourceCriteria, setSourceCriteria] = useState<EvaluationCriterion[]>(
    [],
  );
  const [sourceRuleSetId, setSourceRuleSetId] = useState(initialSystemTemplateId ?? "");
  const [sourceVersionId, setSourceVersionId] = useState("");
  const [selectedCriterionIds, setSelectedCriterionIds] = useState<string[]>(
    [],
  );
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
    if (managingDepartment || organizationUnits.length === 0) {return;}

    const defaultUnit = organizationUnits.find((unit) => unit.code === "FIT") ?? organizationUnits[0];
    setManagingDepartment(defaultUnit.code);
  }, [managingDepartment, organizationUnits]);

  useEffect(() => {
    if (availableMajors.length === 0) {
      setMajorCode("");
      setMajorName("");
      return;
    }
    const match = availableMajors.find(
      (m) => m.code === majorCode || m.name === majorName,
    );
    if (match) {
      setMajorCode(match.code);
      setMajorName(match.name);
    } else {
      setMajorCode(availableMajors[0].code);
      setMajorName(availableMajors[0].name);
    }
  }, [availableMajors, majorCode, majorName]);

  useEffect(() => {
    if (!reuseEnabled || sourcesLoaded) {return;}
    setLoadingSources(true);
    Promise.all([listRuleSets({ limit: 50 }), listSystemTemplates()])
      .then(([ruleSetPage, templates]) => {
        const ruleSets = ruleSetPage.items;
        setSourceRuleSets(ruleSets.filter((ruleSet) => ruleSet.isActive));
        setSystemTemplates(templates);
        if (templates[0]) {
          setSourceKind("SYSTEM");
          setSourceRuleSetId(templates[0].id);
        } else {
          setSourceKind("RULE_SET");
          setSourceRuleSetId(ruleSets.find((ruleSet) => ruleSet.isActive)?.id ?? "");
        }
      })
      .catch((cause) => setError(scoringErrorMessage(cause)))
      .finally(() => {
        setSourcesLoaded(true);
        setLoadingSources(false);
      });
  }, [reuseEnabled, sourcesLoaded]);

  useEffect(() => {
    setSourceVersions([]);
    setSourceVersionId("");
    setSourceCriteria([]);
    setSelectedCriterionIds([]);
    if (!reuseEnabled || !sourceRuleSetId) {return;}
    setLoadingSources(true);
    if (sourceKind === "SYSTEM") {
      const template = systemTemplates.find((item) => item.id === sourceRuleSetId);
      setSourceVersionId(template?.latestVersion?.id ?? "");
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
        setSourceVersionId(items[0]?.id ?? "");
      })
      .catch((cause) => setError(scoringErrorMessage(cause)))
      .finally(() => setLoadingSources(false));
  }, [initialSystemTemplateId, reuseEnabled, sourceKind, sourceRuleSetId, systemTemplates]);

  useEffect(() => {
    setSourceCriteria([]);
    setSelectedCriterionIds([]);
    if (!reuseEnabled || sourceKind === "SYSTEM" || !sourceVersionId) {return;}
    setLoadingSources(true);
    listCriteria(sourceVersionId)
      .then(setSourceCriteria)
      .catch((cause) => setError(scoringErrorMessage(cause)))
      .finally(() => setLoadingSources(false));
  }, [reuseEnabled, sourceKind, sourceVersionId]);

  const allSourceCriteriaSelected =
    sourceCriteria.length > 0 &&
    sourceCriteria.every((criterion) =>
      selectedCriterionIds.includes(criterion.id),
    );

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
            managingDepartment: selectedFaculty?.name ?? managingDepartment,
            majorCode: selectedMajor?.code ?? majorCode,
            majorName: selectedMajor?.name ?? majorName,
            publicationScope,
            reuseCriterionIds: reuseEnabled ? selectedCriterionIds : [],
          });
          await onCreated(ruleSet);
          notification.success("Đã tạo bộ tiêu chí mới.");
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
        <label>
          <span className="mb-1.5 block text-[12px] font-semibold">
            TÊN DỰ KIẾN <span className="text-[#ba1a1a]">*</span>
          </span>
          <input
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Bộ tiêu chí cho KSTN K18"
            className={fieldClass}
          />
        </label>
        <label>
          <span className="mb-1.5 block text-[12px] font-semibold">
            KHÓA ÁP DỤNG <span className="text-[#ba1a1a]">*</span>
          </span>
          <span className="flex h-10 overflow-hidden rounded-lg border border-[#c4c6d2] bg-white focus-within:border-[#002b6b] focus-within:ring-3 focus-within:ring-[#395ca5]/20">
            <span
              aria-hidden="true"
              className="flex items-center border-r border-[#c4c6d2] bg-[#f7f9fc] px-3 text-sm font-semibold text-[#002b6b]"
            >
              K
            </span>
            <input
              required
              type="number"
              min={0}
              value={applicableCohort}
              onChange={(event) => setApplicableCohort(event.target.value)}
              placeholder="0"
              aria-label="Số khóa áp dụng"
              className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
            />
          </span>
          <span className="mt-1 block text-xs text-[#747782]">
            Nhập số khóa, ví dụ 18 tương ứng K18.
          </span>
        </label>

        <div>
          <span className="mb-1.5 block text-[12px] font-semibold">
            KHOA / ĐƠN VỊ QUẢN LÝ <span className="text-[#ba1a1a]">*</span>
          </span>
          <SearchableSelect
            options={facultyOptions}
            value={managingDepartment}
            onChange={(val) => setManagingDepartment(val)}
            placeholder={
              organizationOptionsQuery.isPending
                ? "Đang tải khoa / viện..."
                : "Chọn khoa / viện"
            }
            searchPlaceholder="Tìm kiếm khoa / viện..."
            disabled={
              organizationOptionsQuery.isPending || organizationUnits.length === 0
            }
            required
          />
          {organizationOptionsQuery.error ? (
            <span role="alert" className="mt-1 block text-xs text-[#ba1a1a]">
              {getApiErrorMessage(organizationOptionsQuery.error)}
            </span>
          ) : null}
        </div>

        <label>
          <span className="mb-1.5 block text-[12px] font-semibold">
            NGÀNH ÁP DỤNG <span className="text-[#ba1a1a]">*</span>
          </span>
          <select
            required
            value={majorCode}
            onChange={(event) => {
              const code = event.target.value;
              setMajorCode(code);
              const found = availableMajors.find((m) => m.code === code);
              if (found) setMajorName(found.name);
            }}
            className={`${fieldClass} ${
              !managingDepartment || availableMajors.length === 0
                ? "cursor-not-allowed bg-[#f2f4f7] text-[#5d5f68]"
                : "bg-white"
            }`}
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
          </select>
          {!managingDepartment ? (
            <span className="mt-1 block text-xs text-[#747782]">
              Cần chọn Khoa / Đơn vị quản lý trước để chọn ngành.
            </span>
          ) : null}
        </label>

        <div className="sm:col-span-2">
          <span className="mb-1.5 block text-[12px] font-semibold">
            PHẠM VI CÔNG BỐ <span className="text-[#ba1a1a]">*</span>
          </span>
          <div className="grid gap-3 sm:grid-cols-3">
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors ${publicationScope === "SECTOR" ? "border-[#002b6b] bg-[#f4f7ff]" : "border-[#c4c6d2] bg-white hover:bg-[#f7f9fc]"}`}
            >
              <input
                type="radio"
                name="publicationScope"
                value="SECTOR"
                checked={publicationScope === "SECTOR"}
                onChange={() => setPublicationScope("SECTOR")}
                className="mt-0.5 size-4 accent-[#002b6b]"
              />
              <div>
                <span className="block text-sm font-semibold text-[#002b6b]">
                  Cấp Ngành
                </span>
                <span className="mt-0.5 block text-xs text-[#434651]">
                  Giới hạn sử dụng trong nội bộ ngành này, ẩn với các ngành khác trong và ngoài Khoa.
                </span>
              </div>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors ${publicationScope === "DEPARTMENT" ? "border-[#002b6b] bg-[#f4f7ff]" : "border-[#c4c6d2] bg-white hover:bg-[#f7f9fc]"}`}
            >
              <input
                type="radio"
                name="publicationScope"
                value="DEPARTMENT"
                checked={publicationScope === "DEPARTMENT"}
                onChange={() => setPublicationScope("DEPARTMENT")}
                className="mt-0.5 size-4 accent-[#002b6b]"
              />
              <div>
                <span className="block text-sm font-semibold text-[#002b6b]">
                  Cấp Khoa / Viện
                </span>
                <span className="mt-0.5 block text-xs text-[#434651]">
                  Bộ tiêu chí hiển thị & áp dụng cho các ngành thuộc Khoa này.
                </span>
              </div>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors ${publicationScope === "SCHOOL_WIDE" ? "border-[#002b6b] bg-[#f4f7ff]" : "border-[#c4c6d2] bg-white hover:bg-[#f7f9fc]"}`}
            >
              <input
                type="radio"
                name="publicationScope"
                value="SCHOOL_WIDE"
                checked={publicationScope === "SCHOOL_WIDE"}
                onChange={() => setPublicationScope("SCHOOL_WIDE")}
                className="mt-0.5 size-4 accent-[#002b6b]"
              />
              <div>
                <span className="block text-sm font-semibold text-[#002b6b]">
                  Toàn trường
                </span>
                <span className="mt-0.5 block text-xs text-[#434651]">
                  Bộ tiêu chí hiển thị cho tất cả các Khoa & Ngành trong toàn trường.
                </span>
              </div>
            </label>
          </div>
        </div>

        <label className="sm:col-span-2">
          <span className="mb-1.5 block text-[12px] font-semibold">MÔ TẢ</span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            className={`${fieldClass} h-auto py-2`}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-[#ba1a1a]">
          {error}
        </p>
      )}
      <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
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

      <section className="mt-6 rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-4">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={reuseEnabled}
            onChange={(event) => {
              if (!event.target.checked) {setSelectedCriterionIds([]);}
            }}
            className="mt-1 size-4 accent-[#002b6b]"
          />
          <span>
            <span className="block text-sm font-semibold text-[#002b6b]">
              Sử dụng lại các tiêu chí từ bộ tiêu chí có sẵn
            </span>
            <span className="mt-1 block text-[13px] text-[#434651]">
              Tùy chọn. Chọn tiêu chí của bạn hoặc mẫu hệ thống để sao chép vào
              bộ mới trước khi tiếp tục chỉnh sửa.
            </span>
          </span>
        </label>

        {reuseEnabled ? (
          <div className="mt-4 border-t border-[#d9e2ff] pt-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                <span className="mb-1.5 block text-[12px] font-semibold">
                  BỘ TIÊU CHÍ NGUỒN
                </span>
                <select
                  value={
                    sourceRuleSetId ? `${sourceKind}:${sourceRuleSetId}` : ""
                  }
                  onChange={(event) => {
                    const [kind, id] = event.target.value.split(":", 2);
                    setSourceKind(kind === "SYSTEM" ? "SYSTEM" : "RULE_SET");
                    setSourceRuleSetId(id ?? "");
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
                        <option
                          key={ruleSet.id}
                          value={`RULE_SET:${ruleSet.id}`}
                        >
                          {ruleSet.name} · {ruleSet.programId}
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                </select>
              </label>
              <label>
                <span className="mb-1.5 block text-[12px] font-semibold">
                  PHIÊN BẢN NGUỒN
                </span>
                {sourceKind === "SYSTEM" ? (
                  <select
                    value={sourceVersionId}
                    disabled
                    className={fieldClass}
                  >
                    <option value={sourceVersionId}>
                      {sourceVersionId
                        ? `Phiên bản ${systemTemplates.find((item) => item.id === sourceRuleSetId)?.latestVersion?.versionNumber ?? 1} · Hệ thống`
                        : "Chọn bộ tiêu chí nguồn"}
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
                        Phiên bản {version.versionNumber} ·{" "}
                        {version.status === "PUBLISHED"
                          ? "Hoạt động"
                          : "Bản nháp"}
                      </option>
                    ))}
                  </select>
                )}
              </label>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#d9e2ff] pt-4">
              <p className="text-sm font-semibold text-[#191c1e]">
                Chọn tiêu chí ({selectedCriterionIds.length}/
                {sourceCriteria.length})
              </p>
              {sourceCriteria.length ? (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowDetailDialog(true)}
                    className="h-8 border-[#395ca5] bg-white text-xs font-semibold text-[#002b6b] hover:bg-[#e9efff]"
                  >
                    <Eye aria-hidden="true" className="mr-1.5 size-3.5 text-[#002b6b]" />
                    Xem chi tiết
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      setSelectedCriterionIds(
                        allSourceCriteriaSelected
                          ? []
                          : sourceCriteria.map((criterion) => criterion.id),
                      )
                    }
                    className="h-8 text-xs text-[#002b6b]"
                  >
                    {allSourceCriteriaSelected ? "Bỏ chọn tất cả" : "Chọn tất cả"}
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
                          ? "border-[#002b6b] bg-white shadow-xs"
                          : "border-[#c4c6d2] bg-[#f7f9fc] text-[#434651] hover:bg-white"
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
                        <span className="truncate font-semibold text-[#191c1e]">
                          {cleanName}
                        </span>
                      </div>
                      <span className="shrink-0 text-[11px] font-medium text-[#747782]">
                        {criterion.rules?.length > 0
                          ? `${criterion.rules.length} quy tắc`
                          : "Tiêu chuẩn"}{" "}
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

      {showDetailDialog && sourceCriteria.length ? (
        <SourceCriteriaDetailDialog
          title={
            sourceKind === "SYSTEM"
              ? systemTemplates.find((t) => t.id === sourceRuleSetId)?.name ?? "Bộ tiêu chí mẫu hệ thống"
              : sourceRuleSets.find((r) => r.id === sourceRuleSetId)?.name ?? "Bộ tiêu chí nguồn"
          }
          versionLabel={
            sourceKind === "SYSTEM"
              ? `Phiên bản ${systemTemplates.find((t) => t.id === sourceRuleSetId)?.latestVersion?.versionNumber ?? 1} · Hệ thống`
              : `Phiên bản ${sourceVersions.find((v) => v.id === sourceVersionId)?.versionNumber ?? 1}`
          }
          criteria={sourceCriteria}
          selectedCriterionIds={selectedCriterionIds}
          onToggleCriterion={(id) =>
            setSelectedCriterionIds((current) =>
              current.includes(id)
                ? current.filter((item) => item !== id)
                : [...current, id],
            )
          }
          onSelectAll={() =>
            setSelectedCriterionIds(
              allSourceCriteriaSelected
                ? []
                : sourceCriteria.map((criterion) => criterion.id),
            )
          }
          onClose={() => setShowDetailDialog(false)}
        />
      ) : null}
    </form>
  );
}
