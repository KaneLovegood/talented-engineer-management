'use client';

import { useQuery } from '@tanstack/react-query';
import { Pencil } from 'lucide-react';
import { useMemo } from 'react';

import { Button } from '@/components/ui/button';
import { programCreationOptionsQueryOptions } from '@/features/programs/hooks/programs.queries';
import type { ScoringRuleSet } from '@/features/scoring/types/scoring.types';

import {
  PUBLICATION_SCOPE_OPTIONS,
  TEMPLATE_KIND_OPTIONS,
} from '../../setup/rule-set-choice-bands';
import { RuleSetFormBand } from '../../setup/rule-set-form-band';
import { RuleSetSetup } from '../../setup/rule-set-setup';

interface RuleSetDetailInfoSectionProps {
  isBusy: boolean;
  isEditable: boolean;
  isEditing: boolean;
  isManageable: boolean;
  isSystemTemplate: boolean;
  onSavingChange: (saving: boolean) => void;
  onStartEditing: () => void;
  onUpdated: (updated: ScoringRuleSet) => void | Promise<void>;
  ruleSet: ScoringRuleSet;
}

function formatCohortCode(raw?: string | null): string {
  if (!raw || !raw.trim()) {
    return '—';
  }
  const cleaned = raw.trim().replace(/^k/i, '');
  return /^\d+$/.test(cleaned) ? `K${cleaned}` : raw.trim().toUpperCase();
}

/**
 * Section 1 (`1. Thông tin`) of RuleSet detail view:
 * Clean F-pattern read-only bands mirroring `RuleSetSetupFields` without outer card chrome,
 * seamlessly swapping in-place to editable `RuleSetSetup` when editing.
 */
export function RuleSetDetailInfoSection({
  isBusy,
  isEditable,
  isEditing,
  isManageable,
  isSystemTemplate,
  onSavingChange,
  onStartEditing,
  onUpdated,
  ruleSet,
}: RuleSetDetailInfoSectionProps) {
  const organizationOptionsQuery = useQuery({
    ...programCreationOptionsQueryOptions(),
    enabled: !isSystemTemplate && !isEditing,
  });

  const resolvedFaculty = useMemo(() => {
    const raw = ruleSet.managingDepartment?.trim();
    if (!raw) {
      return { code: null as string | null, name: 'Chưa xác định' };
    }
    const faculties = organizationOptionsQuery.data?.faculties ?? [];
    const matched = faculties.find((unit) => unit.code === raw || unit.name === raw);
    if (matched) {
      return { code: matched.code, name: matched.name };
    }
    return { code: null as string | null, name: raw };
  }, [organizationOptionsQuery.data?.faculties, ruleSet.managingDepartment]);

  const resolvedMajor = useMemo(() => {
    const code = ruleSet.majorCode?.trim() || null;
    const name = ruleSet.majorName?.trim() || null;
    if (name) {
      return { code, name };
    }
    if (code) {
      const majors = organizationOptionsQuery.data?.majors ?? [];
      const matched = majors.find((item) => item.code === code);
      return { code, name: matched?.name ?? code };
    }
    return { code: null as string | null, name: 'Chưa xác định' };
  }, [organizationOptionsQuery.data?.majors, ruleSet.majorCode, ruleSet.majorName]);

  if (isEditing && !isSystemTemplate) {
    return (
      <div className="mx-auto w-full max-w-[920px]">
        <RuleSetSetup
          mode="detail"
          layout="plain"
          formId="rule-set-form"
          ruleSet={ruleSet}
          isEditable={isEditable}
          isEditing={isEditing}
          onSavingChange={onSavingChange}
          onUpdated={onUpdated}
        />
      </div>
    );
  }

  const activeKindOption = ruleSet.templateKind
    ? (TEMPLATE_KIND_OPTIONS.find((item) => item.value === ruleSet.templateKind) ?? null)
    : null;
  const activeScopeOption =
    PUBLICATION_SCOPE_OPTIONS.find((item) => item.value === (ruleSet.publicationScope ?? 'DEPARTMENT')) ??
    PUBLICATION_SCOPE_OPTIONS[0];
  const cohortDisplay = formatCohortCode(ruleSet.entryCohortCode);
  const authorParts = [ruleSet.authorName?.trim(), ruleSet.authorRole?.trim()].filter(Boolean);

  return (
    <div className="mx-auto w-full max-w-[920px]">
      {/* Hero Title Block — single document title, no duplicate header title */}
      <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-start sm:justify-between sm:gap-6 dark:border-neutral-800">
        <div className="min-w-0 flex-1 space-y-1.5">
          <h1 className="text-xl font-bold tracking-tight break-words text-slate-900 sm:text-2xl dark:text-neutral-100">
            {ruleSet.name}
          </h1>
          {authorParts.length > 0 ? (
            <p className="text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
              Biên soạn: {authorParts.join(' · ')}
            </p>
          ) : null}
        </div>

        {!isSystemTemplate && isManageable ? (
          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            size="pill-sm"
            disabled={isBusy}
            onClick={onStartEditing}
            className="shrink-0 self-start"
          >
            <Pencil className="size-3.5" aria-hidden="true" />
            <span>Chỉnh sửa</span>
          </Button>
        ) : null}
      </div>

      {/* Hairline-Divided F-Pattern Bands matching RuleSetSetupFields */}
      <div>
        {!isSystemTemplate ? (
          <RuleSetFormBand
            title="Đơn vị & khóa áp dụng"
            caption="Khoa quản lý, ngành đào tạo và khóa sinh viên"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_6.5rem] lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_7.25rem]">
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-medium text-slate-500 dark:text-neutral-400">
                  Khoa / Đơn vị quản lý
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                  {resolvedFaculty.name}
                </p>
                {resolvedFaculty.code && resolvedFaculty.code !== resolvedFaculty.name ? (
                  <p className="font-mono text-xs text-slate-500 dark:text-neutral-400">
                    {resolvedFaculty.code}
                  </p>
                ) : null}
              </div>

              <div className="min-w-0 space-y-1">
                <p className="text-xs font-medium text-slate-500 dark:text-neutral-400">
                  Ngành áp dụng
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                  {resolvedMajor.name}
                </p>
                {resolvedMajor.code && resolvedMajor.code !== resolvedMajor.name ? (
                  <p className="font-mono text-xs text-slate-500 dark:text-neutral-400">
                    {resolvedMajor.code}
                  </p>
                ) : null}
              </div>

              <div className="min-w-0 space-y-1.5">
                <p className="text-xs font-medium text-slate-500 dark:text-neutral-400">
                  Khóa áp dụng
                </p>
                <div>
                  <span className="bg-drive-blue-container/60 text-drive-blue-on-container inline-flex items-center rounded-full px-3 py-0.5 font-mono text-xs font-bold tabular-nums dark:bg-blue-950/75 dark:text-blue-200">
                    {cohortDisplay}
                  </span>
                </div>
              </div>
            </div>
          </RuleSetFormBand>
        ) : null}

        <RuleSetFormBand
          title="Loại đánh giá"
          caption="Giai đoạn xét duyệt áp dụng bộ tiêu chí"
        >
          <div className="space-y-2">
            <div>
              {activeKindOption ? (
                <span className="bg-drive-blue-container text-drive-blue-on-container inline-flex items-center rounded-full px-3.5 py-1 text-xs font-semibold sm:text-sm dark:bg-blue-950/90 dark:text-blue-200">
                  {activeKindOption.label}
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-3.5 py-1 text-xs font-medium text-slate-600 sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                  Chưa phân loại
                </span>
              )}
            </div>
            {activeKindOption ? (
              <p className="text-xs leading-relaxed text-slate-500 dark:text-neutral-400">
                {activeKindOption.caption}
              </p>
            ) : null}
          </div>
        </RuleSetFormBand>

        {!isSystemTemplate ? (
          <RuleSetFormBand
            title="Phạm vi công bố"
            caption="Mức độ hiệu lực và quyền áp dụng trên hệ thống"
          >
            <div className="space-y-2">
              <div>
                <span className="border-drive-blue/40 bg-drive-blue-container/45 text-drive-blue inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-semibold sm:text-sm dark:border-blue-500/45 dark:bg-blue-950/55 dark:text-blue-200">
                  <span
                    aria-hidden="true"
                    className="bg-drive-blue size-2 shrink-0 rounded-full dark:bg-blue-400"
                  />
                  <span>{activeScopeOption.label}</span>
                </span>
              </div>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-neutral-400">
                {activeScopeOption.caption}
              </p>
            </div>
          </RuleSetFormBand>
        ) : null}

        <RuleSetFormBand title="Mô tả">
          {ruleSet.description?.trim() ? (
            <p className="max-w-[70ch] text-sm leading-relaxed whitespace-pre-line text-slate-700 dark:text-neutral-200">
              {ruleSet.description}
            </p>
          ) : (
            <p className="text-sm text-slate-400 italic dark:text-neutral-500">
              Chưa có mô tả cho bộ tiêu chí này.
            </p>
          )}
        </RuleSetFormBand>
      </div>
    </div>
  );
}
