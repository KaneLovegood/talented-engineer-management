'use client';

import { CheckCircle2, ClipboardList, Languages, PenTool, Plus, RotateCcw } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { CriterionTemplatePicker } from '@/features/scoring/components/scoring-criteria/criterion/criterion-template-picker';
import { ScoringCriteriaTable } from '@/features/scoring/components/scoring-criteria/criterion/scoring-criteria-table';
import { ScoringCriterionDetailDrawer } from '@/features/scoring/components/scoring-criteria/criterion/scoring-criterion-detail-drawer';
import { ScoringCriterionFormDialog } from '@/features/scoring/components/scoring-criteria/criterion/scoring-criterion-form-dialog';
import { ScoringCriterionScoreExampleDialog } from '@/features/scoring/components/scoring-criteria/criterion/scoring-criterion-score-example';
import { EnglishBenchmarkModal } from '@/features/scoring/components/scoring-criteria/dialogs/english-benchmark-modal';
import { RuleSetTemplateDesignerView } from '@/features/scoring/components/scoring-criteria/rule-set-template-designer-view';
import type {
  CriterionInput,
  CriterionTemplateResponse,
  EvaluationCriterion,
  ScoringRuleSet,
} from '@/features/scoring/types/scoring.types';
import { CriteriaTemplateMetadataCard } from '@/features/template-library/components/criteria-template-metadata-card';
import { notification } from '@/lib/notification';

interface CriteriaTemplateFormProps {
  applicableCohort: string;
  criteria: EvaluationCriterion[];
  description: string;
  faculties: Array<{ code: string; name: string }>;
  isReadOnlyFaculty: boolean;
  isReadOnlyMajor: boolean;
  isReadOnlyScope: boolean;
  majorCode: string;
  majors: Array<{ code: string; facultyCode?: string; name: string }>;
  managingDepartment: string;
  name: string;
  publicationScope: 'SCHOOL_WIDE' | 'DEPARTMENT' | 'SECTOR';
  setApplicableCohort: (val: string) => void;
  setCriteria: React.Dispatch<React.SetStateAction<EvaluationCriterion[]>>;
  setDescription: (val: string) => void;
  setMajorCode: (val: string) => void;
  setManagingDepartment: (val: string) => void;
  setName: (val: string) => void;
  setPublicationScope: (val: 'SCHOOL_WIDE' | 'DEPARTMENT' | 'SECTOR') => void;
  setTemplateKind: (val: 'ADMISSION' | 'PROMOTION' | 'COMPLETION') => void;
  templateKind: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
}

export function CriteriaTemplateForm(props: CriteriaTemplateFormProps) {
  const { criteria, name, setCriteria } = props;
  const [editingCriterion, setEditingCriterion] = useState<EvaluationCriterion | null>(null);
  const [showCriterionForm, setShowCriterionForm] = useState(false);
  const [showEnglishBenchmark, setShowEnglishBenchmark] = useState(false);
  const [showReusePicker, setShowReusePicker] = useState(false);
  const [showTemplateDesigner, setShowTemplateDesigner] = useState(false);
  const [previewingCriterion, setPreviewingCriterion] = useState<EvaluationCriterion | null>(null);
  const [detailingCriterion, setDetailingCriterion] = useState<EvaluationCriterion | null>(null);

  const handleSaveCriterion = async (input: CriterionInput, id?: string) => {
    const code = (input.code?.trim() || null) ?? `CRIT_${Date.now()}`;
    const inputSchema = input.inputDefinition?.fields ?? [];
    if (id) {
      setCriteria((prev) =>
        prev.map((c) =>
          c.id === id
            ? {
                ...c,
                code,
                name: input.name,
                description: input.description ?? '',
                maxScore: input.maxScore,
                weight: input.weight ?? 1,
                isMandatory: input.isMandatory ?? false,
                allowMultipleEvidence: input.allowMultipleEvidence,
                inputSchema,
                scoring: input.scoring,
                formLayout: input.formLayout,
                updatedAt: new Date().toISOString(),
              }
            : c,
        ),
      );
      notification.success('Đã cập nhật tiêu chí.');
    } else {
      const newCriterion: EvaluationCriterion = {
        id: `crit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        versionId: 'template_draft',
        code,
        name: input.name,
        description: input.description ?? '',
        maxScore: input.maxScore,
        weight: input.weight ?? 1,
        isMandatory: input.isMandatory ?? false,
        allowMultipleEvidence: input.allowMultipleEvidence,
        inputSchema,
        scoring: input.scoring,
        formLayout: input.formLayout,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setCriteria((prev) => [...prev, newCriterion]);
      notification.success('Đã thêm tiêu chí vào bộ mẫu.');
    }
    setShowCriterionForm(false);
    setEditingCriterion(null);
  };

  const handleSelectTemplate = (template: CriterionTemplateResponse) => {
    const newCriterion: EvaluationCriterion = {
      id: `crit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      versionId: 'template_draft',
      code: template.code,
      name: template.name,
      description: template.description ?? '',
      maxScore: template.maxScore,
      weight: template.weight ?? 1,
      isMandatory: template.isMandatory ?? false,
      allowMultipleEvidence: template.allowMultipleEvidence,
      inputSchema: template.inputSchema ?? [],
      scoring: template.scoring ?? { groups: [] },
      formLayout: template.formLayout,
      templateCode: template.code,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setCriteria((prev) => [...prev, newCriterion]);
    setShowReusePicker(false);
    notification.success(`Đã thêm tiêu chí "${template.name}" vào mẫu.`);
  };

  const dummyRuleSet = {
    id: 'template_draft',
    name: props.name || 'Mẫu bộ tiêu chí',
    entryCohortCode: props.applicableCohort,
    templateKind: props.templateKind,
    publicationScope: props.publicationScope,
    facultyCode: props.publicationScope === 'SCHOOL_WIDE' ? null : props.managingDepartment || null,
    majorCode: props.publicationScope === 'SECTOR' ? props.majorCode || null : null,
    description: props.description,
    isActive: true,
    ownerUserId: 'current_user',
    latestVersion: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  } as unknown as ScoringRuleSet;

  return (
    <div className="space-y-6">
      {/* 1. THIẾT LẬP THÔNG TIN BỘ TIÊU CHÍ */}
      <CriteriaTemplateMetadataCard {...props} />

      {/* 2. DANH SÁCH TIÊU CHÍ (Đồng bộ nguyên bản với Giao diện Quản lý Tiêu chí - Hình 2) */}
      <section
        className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs"
        aria-labelledby="criteria-title"
      >
        <header className="flex flex-col gap-3 border-b border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 id="criteria-title" className="text-base font-semibold text-slate-900 sm:text-lg">
              Danh sách tiêu chí
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {criteria.length} tiêu chí · Đang chỉnh sửa
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowEnglishBenchmark(true)}
              title="Xem bảng quy chuẩn mức điểm tiếng Anh theo CEFR"
              className="flex items-center gap-1.5 rounded-lg border-blue-200 bg-white text-blue-700 shadow-2xs hover:bg-blue-50 hover:text-blue-800"
            >
              <Languages aria-hidden="true" className="size-4 shrink-0 text-blue-600" />
              <span>Chuẩn tiếng Anh</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowReusePicker(true)}
              title="Dùng lại tiêu chí từ thư viện mẫu"
              className="flex items-center gap-1.5 rounded-lg border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50"
            >
              <RotateCcw aria-hidden="true" className="size-4 shrink-0" />
              <span>Dùng lại</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingCriterion(null);
                setShowCriterionForm(true);
              }}
              className="flex items-center gap-1.5 rounded-lg border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50"
            >
              <Plus aria-hidden="true" className="size-4 shrink-0" />
              <span>Thêm tiêu chí</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={criteria.length === 0}
              title={
                criteria.length === 0
                  ? 'Cần thêm ít nhất 1 tiêu chí trước khi có thể công bố phiên bản.'
                  : 'Công bố phiên bản'
              }
              className="flex items-center gap-1.5 rounded-lg border-emerald-200 bg-white text-emerald-700 shadow-2xs hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-50"
            >
              <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-emerald-600" />
              <span>Công bố</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowTemplateDesigner(true)}
              title="Mở trình thiết kế mẫu đơn xét tuyển của bộ tiêu chí"
              className="flex items-center gap-1.5 rounded-lg border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50"
            >
              <PenTool aria-hidden="true" className="size-4 shrink-0" />
              <span>Thiết kế mẫu đơn</span>
            </Button>
          </div>
        </header>

        {criteria.length === 0 ? (
          <div className="flex min-h-72 flex-col items-center justify-center p-8 text-center">
            <span className="bg-accent/10 text-accent grid size-12 place-items-center rounded-xl">
              <ClipboardList aria-hidden="true" className="size-6" />
            </span>
            <h3 className="mt-4 text-base font-semibold text-slate-900">Chưa có tiêu chí nào</h3>
            <p className="mt-1.5 max-w-sm text-xs leading-5 text-slate-500">
              Phiên bản nháp này hiện chưa có tiêu chí đánh giá. Bạn có thể thêm tiêu chí mới hoặc
              dùng lại tiêu chí từ các bộ tiêu chí trước.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowReusePicker(true)}
                className="flex items-center gap-1.5 rounded-lg border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50"
              >
                <RotateCcw aria-hidden="true" className="size-4 shrink-0" />
                <span>Dùng lại</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditingCriterion(null);
                  setShowCriterionForm(true);
                }}
                className="flex items-center gap-1.5 rounded-lg border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50"
              >
                <Plus aria-hidden="true" className="size-4 shrink-0" />
                <span>Thêm tiêu chí đầu tiên</span>
              </Button>
            </div>
          </div>
        ) : (
          <ScoringCriteriaTable
            criteria={criteria}
            isBusy={false}
            isEditable={true}
            onDelete={(id) => setCriteria((prev) => prev.filter((c) => c.id !== id))}
            onEdit={(criterion) => {
              setEditingCriterion(criterion);
              setShowCriterionForm(true);
            }}
            onPreview={(criterion) => setPreviewingCriterion(criterion)}
            onDetail={(criterion) => setDetailingCriterion(criterion)}
          />
        )}

        <footer className="border-t border-slate-200 bg-slate-50/60 px-5 py-3.5 sm:px-6">
          <p className="text-xs text-slate-500">
            {criteria.length === 0
              ? 'Cần thêm ít nhất 1 tiêu chí trước khi có thể công bố phiên bản.'
              : 'Sau khi công bố, phiên bản này sẽ được kích hoạt và khóa chỉnh sửa để đảm bảo toàn vẹn dữ liệu.'}
          </p>
        </footer>
      </section>

      {/* DIALOGS & DRAWERS */}
      {showCriterionForm && (
        <ScoringCriterionFormDialog
          criterion={editingCriterion}
          existingCriteria={criteria}
          ruleSetName={name}
          onClose={() => {
            setShowCriterionForm(false);
            setEditingCriterion(null);
          }}
          onSave={handleSaveCriterion}
        />
      )}

      {showEnglishBenchmark && (
        <EnglishBenchmarkModal
          isOpen={showEnglishBenchmark}
          onClose={() => setShowEnglishBenchmark(false)}
        />
      )}

      {showReusePicker && (
        <CriterionTemplatePicker
          isOpen={showReusePicker}
          onClose={() => setShowReusePicker(false)}
          onSelect={handleSelectTemplate}
        />
      )}

      {previewingCriterion && (
        <ScoringCriterionScoreExampleDialog
          criterion={previewingCriterion}
          onClose={() => setPreviewingCriterion(null)}
        />
      )}

      {detailingCriterion && (
        <ScoringCriterionDetailDrawer
          criterion={detailingCriterion}
          isEditable={true}
          onClose={() => setDetailingCriterion(null)}
          onEdit={(criterion) => {
            setDetailingCriterion(null);
            setEditingCriterion(criterion);
            setShowCriterionForm(true);
          }}
        />
      )}

      {showTemplateDesigner && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-100">
          <RuleSetTemplateDesignerView
            ruleSet={dummyRuleSet}
            criteria={criteria}
            canSave={true}
            onExit={() => setShowTemplateDesigner(false)}
          />
        </div>
      )}
    </div>
  );
}
