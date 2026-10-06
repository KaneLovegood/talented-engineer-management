'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, GripVertical, Link2, Save, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { DetailSkeleton } from '@/components/ui/skeleton';
import {
  type ApplicationFormTemplateConfig,
  type CanvasDocumentBlock,
  DEFAULT_CANVAS_BLOCKS,
  DEFAULT_KSTN_TEMPLATE_CONFIG,
  extractCriterionCodes,
  fillCriterionPlaceholders,
  fillFormPlaceholders,
  SAMPLE_STUDENT_DATA,
} from '@/features/admission-cycles/types/application-form-template.types';
import { updateRuleSetFormTemplate } from '@/features/scoring/api/scoring.api';
import {
  ruleSetFormTemplateQueryOptions,
  scoringQueryKeys,
} from '@/features/scoring/hooks/scoring.queries';
import type {
  EvaluationCriterion,
  RuleSetVersion,
  ScoringRuleSet,
} from '@/features/scoring/types/scoring.types';
import { notification, notifyApiError } from '@/lib/notification';
import { cn } from '@/lib/utils';

import { Page } from './views/scoring-criteria-subviews';

const ASSIGNABLE_BLOCK_TYPES: Array<CanvasDocumentBlock['type']> = [
  'ACHIEVEMENT_ACADEMIC',
  'ACHIEVEMENT_LANGUAGE',
  'ACHIEVEMENT_TRAINING',
  'ACHIEVEMENT_RESEARCH',
  'ACHIEVEMENT_CUSTOM',
];

const BLOCK_SLOT_LABELS: Record<string, string> = {
  ACHIEVEMENT_ACADEMIC: 'Kết quả học tập',
  ACHIEVEMENT_LANGUAGE: 'Chứng chỉ ngoại ngữ',
  ACHIEVEMENT_TRAINING: 'Kết quả rèn luyện',
  ACHIEVEMENT_RESEARCH: 'Thành tích học thuật, nghiên cứu',
  ACHIEVEMENT_CUSTOM: 'Thành tích / tiêu chí bổ sung',
};

function cloneBlocks(blocks: CanvasDocumentBlock[]): CanvasDocumentBlock[] {
  return JSON.parse(JSON.stringify(blocks)) as CanvasDocumentBlock[];
}

function criterionPlaceholder(code: string): string {
  return `{{criterion:${code}}}`;
}

const LEGACY_ACHIEVEMENT_KEYS = 'academicResult|languageResult|trainingResult|researchResult';

const DROP_HINT_HTML =
  '<span class="ml-1 inline-flex items-center rounded-md border border-dashed border-slate-300 bg-slate-50 px-2 py-0.5 text-[11px] font-normal italic text-slate-400" contenteditable="false">[hãy kéo thả tiêu chí cần thiết lập vào]</span>';

function withStudentSample(html: string | undefined): string {
  return fillFormPlaceholders(html ?? '', SAMPLE_STUDENT_DATA);
}

/**
 * Chuẩn hóa nội dung các mục thành tích có thể gán tiêu chí:
 * - Điền sẵn mock hồ sơ sinh viên (Image 1).
 * - Bỏ biến legacy {{academicResult}}... thay bằng hint inline
 *   "Kết quả học tập: [hãy kéo thả tiêu chí cần thiết lập vào]" (Image 3).
 */
function prepareAssignableHtml(
  rawHtml: string | undefined,
  hasAssigned: boolean,
  criteriaByCode: Map<string, string>,
): string {
  let html = withStudentSample(rawHtml);
  const strongLegacy = new RegExp(
    `\\s*<strong>\\s*\\{\\{\\s*(${LEGACY_ACHIEVEMENT_KEYS})\\s*\\}\\}\\s*</strong>`,
    'gi',
  );
  const bareLegacy = new RegExp(`\\{\\{\\s*(${LEGACY_ACHIEVEMENT_KEYS})\\s*\\}\\}`, 'gi');
  if (hasAssigned) {
    html = html.replace(strongLegacy, '').replace(bareLegacy, '').trim();
  } else {
    html = html.replace(strongLegacy, DROP_HINT_HTML).replace(bareLegacy, DROP_HINT_HTML);
  }
  return renderEditableContent(html, criteriaByCode);
}

function blockStyle(block: CanvasDocumentBlock): React.CSSProperties {
  return {
    textAlign: block.style.align,
    fontSize: `${block.style.fontSize}pt`,
    fontWeight: block.style.fontWeight,
    fontStyle: block.style.fontStyle,
    textDecoration: block.style.textDecoration,
    marginTop: block.style.marginTop ?? 0,
    marginBottom: block.style.marginBottom ?? 0,
  };
}

/** Render a block in edit mode: criterion placeholders become chips. */
function renderEditableContent(html: string | undefined, criteriaByCode: Map<string, string>) {
  if (!html) {
    return '';
  }
  return html.replace(/\{\{\s*criterion\s*:\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_, code: string) => {
    const name = criteriaByCode.get(String(code).toUpperCase()) ?? String(code);
    return `<span class="mx-1 inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800" contenteditable="false">🔗 ${name}</span>`;
  });
}

function LetterBlock({ block, filledHtml }: { block: CanvasDocumentBlock; filledHtml: string }) {
  const style = blockStyle(block);
  switch (block.type) {
    case 'HEADER_APPENDIX':
      return (
        <div style={style}>
          <div dangerouslySetInnerHTML={{ __html: filledHtml }} />
          {block.subContent && (
            <div dangerouslySetInnerHTML={{ __html: withStudentSample(block.subContent) }} />
          )}
        </div>
      );
    case 'TWO_COLUMNS':
      return (
        <div className="grid grid-cols-2 gap-4" style={style}>
          <div style={{ textAlign: block.leftAlign ?? 'center' }}>
            <div dangerouslySetInnerHTML={{ __html: withStudentSample(block.leftTitle) }} />
            <div dangerouslySetInnerHTML={{ __html: withStudentSample(block.leftContent) }} />
            {block.leftSubtitle && (
              <div dangerouslySetInnerHTML={{ __html: withStudentSample(block.leftSubtitle) }} />
            )}
          </div>
          <div style={{ textAlign: block.rightAlign ?? 'center' }}>
            <div dangerouslySetInnerHTML={{ __html: withStudentSample(block.rightTitle) }} />
            <div dangerouslySetInnerHTML={{ __html: withStudentSample(block.rightContent) }} />
            {block.rightSubtitle && (
              <div dangerouslySetInnerHTML={{ __html: withStudentSample(block.rightSubtitle) }} />
            )}
          </div>
        </div>
      );
    case 'TITLE':
      return (
        <div style={style}>
          <div dangerouslySetInnerHTML={{ __html: filledHtml }} />
          {block.subContent && (
            <div dangerouslySetInnerHTML={{ __html: withStudentSample(block.subContent) }} />
          )}
        </div>
      );
    case 'LOCATION_DATE':
      return <div style={style} dangerouslySetInnerHTML={{ __html: filledHtml }} />;
    case 'SIGNATURE':
      return (
        <div className="grid grid-cols-2 gap-4" style={style}>
          <div style={{ textAlign: block.leftAlign ?? 'center' }}>
            <div dangerouslySetInnerHTML={{ __html: withStudentSample(block.leftTitle) }} />
            {block.leftSubtitle && (
              <div dangerouslySetInnerHTML={{ __html: withStudentSample(block.leftSubtitle) }} />
            )}
            <div className="h-16" />
          </div>
          <div style={{ textAlign: block.rightAlign ?? 'center' }}>
            <div dangerouslySetInnerHTML={{ __html: withStudentSample(block.rightTitle) }} />
            {block.rightSubtitle && (
              <div dangerouslySetInnerHTML={{ __html: withStudentSample(block.rightSubtitle) }} />
            )}
            <div className="h-16" />
          </div>
        </div>
      );
    case 'DIVIDER':
      return <hr className="border-slate-300" style={{ marginTop: 8, marginBottom: 8 }} />;
    default:
      return (
        <div style={style}>
          <div dangerouslySetInnerHTML={{ __html: filledHtml }} />
          {block.subContent && (
            <div dangerouslySetInnerHTML={{ __html: withStudentSample(block.subContent) }} />
          )}
        </div>
      );
  }
}

export function RuleSetFormCanvasView({
  ruleSet,
  version,
  criteria,
  canSave,
  onExit,
}: {
  ruleSet: ScoringRuleSet;
  version: RuleSetVersion | null;
  criteria: EvaluationCriterion[];
  canSave: boolean;
  onExit: () => void;
}) {
  const queryClient = useQueryClient();
  const templateQuery = useQuery(ruleSetFormTemplateQueryOptions(ruleSet.id));

  const [blocks, setBlocks] = useState<CanvasDocumentBlock[] | null>(null);
  const [draggedCode, setDraggedCode] = useState<string | null>(null);
  const [dragOverBlockId, setDragOverBlockId] = useState<string | null>(null);
  const [isReview, setIsReview] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    if (templateQuery.data && blocks === null) {
      const saved = templateQuery.data.applicationFormTemplate?.blocks;
      setBlocks(
        Array.isArray(saved) && saved.length > 0
          ? (saved as CanvasDocumentBlock[])
          : cloneBlocks(DEFAULT_CANVAS_BLOCKS),
      );
    }
  }, [templateQuery.data, blocks]);

  const criteriaByCode = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of criteria) {
      map.set(c.code.toUpperCase(), c.name);
    }
    return map;
  }, [criteria]);

  const assignedByBlock = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const b of blocks ?? []) {
      map.set(b.id, extractCriterionCodes(b.content ?? ''));
    }
    return map;
  }, [blocks]);

  const assignedCodes = useMemo(() => {
    const all = new Set<string>();
    for (const codes of assignedByBlock.values()) {
      for (const code of codes) {
        all.add(code);
      }
    }
    return all;
  }, [assignedByBlock]);

  const sampleCriterionValues = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of criteria) {
      map[c.code.toUpperCase()] = `${c.name} (minh họa: ${c.maxScore}đ)`;
    }
    return map;
  }, [criteria]);

  const saveMutation = useMutation({
    mutationFn: (nextBlocks: CanvasDocumentBlock[]) => {
      const payload: ApplicationFormTemplateConfig = {
        ...DEFAULT_KSTN_TEMPLATE_CONFIG,
        ...(templateQuery.data?.applicationFormTemplate ?? {}),
        blocks: nextBlocks,
      };
      return updateRuleSetFormTemplate(ruleSet.id, payload);
    },
    onSuccess: (result) => {
      queryClient.setQueryData(scoringQueryKeys.ruleSetFormTemplate(ruleSet.id), result);
      setIsDirty(false);
      notification.success('Đã lưu mẫu đơn đăng ký của bộ tiêu chí.');
    },
    onError: (error) => {
      notifyApiError(error, {
        fallback: 'Không thể lưu mẫu đơn đăng ký. Vui lòng thử lại.',
        id: 'save-rule-set-form-template-error',
      });
    },
  });

  function assignCriterion(blockId: string, code: string) {
    setBlocks((prev) => {
      if (!prev) {
        return prev;
      }
      return prev.map((blk) => {
        if (blk.id !== blockId) {
          return blk;
        }
        const existing = extractCriterionCodes(blk.content ?? '');
        if (existing.includes(code.toUpperCase())) {
          notification.warning(`Tiêu chí ${code} đã được gán vào mục này.`);
          return blk;
        }
        // Lần gán đầu tiên: bỏ biến legacy {{academicResult}}... để mục chỉ còn
        // "Nhãn: {{criterion:CODE}}" đúng kiểu user yêu cầu.
        let base = blk.content ?? '';
        if (existing.length === 0) {
          base = base
            .replace(
              new RegExp(
                `\\s*<strong>\\s*\\{\\{\\s*(${LEGACY_ACHIEVEMENT_KEYS})\\s*\\}\\}\\s*</strong>`,
                'gi',
              ),
              '',
            )
            .replace(new RegExp(`\\{\\{\\s*(${LEGACY_ACHIEVEMENT_KEYS})\\s*\\}\\}`, 'gi'), '')
            .trim();
        }
        const spacer = base && !base.endsWith(' ') ? ' ' : '';
        return { ...blk, content: `${base}${spacer}${criterionPlaceholder(code)}` };
      });
    });
    setIsDirty(true);
    const target = BLOCK_SLOT_LABELS[blocks?.find((b) => b.id === blockId)?.type ?? ''];
    notification.success(`Đã gán tiêu chí ${code}${target ? ` vào mục “${target}”` : ''}.`);
  }

  function removeCriterion(blockId: string, code: string) {
    setBlocks((prev) => {
      if (!prev) {
        return prev;
      }
      return prev.map((blk) => {
        if (blk.id !== blockId) {
          return blk;
        }
        const pattern = new RegExp(`\\s*\\{\\{\\s*criterion\\s*:\\s*${code}\\s*\\}\\}`, 'gi');
        return { ...blk, content: (blk.content ?? '').replace(pattern, '').trim() };
      });
    });
    setIsDirty(true);
  }

  function resetToDefault() {
    setBlocks(cloneBlocks(DEFAULT_CANVAS_BLOCKS));
    setIsDirty(true);
  }

  const isLoading = templateQuery.isPending || blocks === null;
  const queryError = templateQuery.error;

  return (
    <Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-accent/10 text-accent grid size-10 place-items-center rounded-xl">
            <Link2 className="size-5" />
          </div>
          <div>
            <h1 className="text-accent text-[22px] leading-[1.3] font-semibold tracking-normal sm:text-2xl">
              Gán đơn đăng ký
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              {ruleSet.name}
              {version ? ` · v${version.versionNumber}` : ''} · Kéo tiêu chí thả vào lá đơn
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <BackButton onClick={onExit} title="Quay lại chi tiết" />
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsReview((v) => !v)}
            className="h-9 w-44 justify-center rounded-lg border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 hover:text-slate-900"
          >
            <Eye className="size-4" />
            {isReview ? 'Thoát xem trước' : 'Xem trước kết quả'}
          </Button>
          {canSave && (
            <Button
              type="button"
              disabled={saveMutation.isPending || !isDirty}
              onClick={() => {
                if (blocks) {
                  saveMutation.mutate(blocks);
                }
              }}
              className="bg-accent hover:bg-accent-strong h-9 w-44 justify-center rounded-lg px-4 text-xs font-semibold text-white shadow-xs disabled:opacity-50"
            >
              <Save className="size-4" />
              {saveMutation.isPending ? 'Đang lưu...' : 'Lưu mẫu đơn'}
            </Button>
          )}
        </div>
      </div>

      {queryError ? (
        <div
          role="alert"
          className="border-danger/30 bg-danger-soft text-danger rounded-xl border p-4 text-sm"
        >
          Không thể tải mẫu đơn của bộ tiêu chí. Vui lòng thử lại sau.
        </div>
      ) : isLoading ? (
        <DetailSkeleton label="Đang tải mẫu đơn đăng ký" />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_1fr]">
          {/* Draggable criteria list */}
          <section
            className="h-fit overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs"
            aria-label="Danh sách tiêu chí để gán"
          >
            <header className="border-b border-slate-200 px-4 py-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Tiêu chí đang tùy chỉnh ({criteria.length})
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Kéo từng tiêu chí thả vào mục tương ứng trong lá đơn
              </p>
            </header>
            <div className="max-h-[560px] space-y-2 overflow-y-auto p-3">
              {criteria.length === 0 && (
                <p className="rounded-lg bg-slate-50 p-3 text-center text-xs text-slate-500">
                  Phiên bản này chưa có tiêu chí nào để gán.
                </p>
              )}
              {criteria.map((criterion) => {
                const isAssigned = assignedCodes.has(criterion.code.toUpperCase());
                return (
                  <div
                    key={criterion.id}
                    draggable={canSave}
                    onDragStart={(e) => {
                      setDraggedCode(criterion.code);
                      e.dataTransfer.effectAllowed = 'copy';
                      e.dataTransfer.setData('text/plain', criterion.code);
                    }}
                    onDragEnd={() => {
                      setDraggedCode(null);
                      setDragOverBlockId(null);
                    }}
                    title={canSave ? 'Kéo thả vào lá đơn để gán giá trị' : criterion.name}
                    className={cn(
                      'flex items-start gap-2 rounded-lg border p-2.5 text-xs transition-all',
                      canSave && 'cursor-grab active:cursor-grabbing',
                      isAssigned
                        ? 'border-emerald-200 bg-emerald-50/60'
                        : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50/50',
                      draggedCode === criterion.code && 'opacity-50',
                    )}
                  >
                    <GripVertical className="mt-0.5 size-4 shrink-0 text-slate-400" />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-slate-900">{criterion.name}</p>
                      <p className="mt-0.5 text-[10.5px] text-slate-500">
                        · tối đa {criterion.maxScore}đ
                      </p>
                      {isAssigned && (
                        <p className="mt-0.5 text-[10.5px] font-semibold text-emerald-700">
                          Đã gán vào đơn
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {canSave && (
              <div className="border-t border-slate-200 p-3">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={resetToDefault}
                  className="h-8 w-full justify-center text-xs font-semibold text-slate-500 hover:text-slate-900"
                >
                  Khôi phục mẫu mặc định
                </Button>
              </div>
            )}
          </section>

          {/* Application letter */}
          <section
            className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs"
            aria-label="Lá đơn đăng ký"
          >
            <header className="flex flex-col gap-1 border-b border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div>
                <h2 className="text-base font-semibold text-slate-900 sm:text-lg">
                  {isReview ? 'Kết quả lá đơn (dữ liệu minh họa)' : 'Lá đơn đăng ký'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {isReview
                    ? 'Giá trị tiêu chí hiển thị mẫu để kiểm tra vị trí gán'
                    : 'Các mục thành tích có viền đứt là vị trí thả tiêu chí'}
                </p>
              </div>
            </header>
            <div className="bg-slate-100 p-4 sm:p-6">
              <div className="mx-auto max-w-[850px] space-y-2 rounded-xl bg-white p-6 shadow-md sm:p-8">
                {(blocks ?? []).map((block) => {
                  const isAssignable = ASSIGNABLE_BLOCK_TYPES.includes(block.type);
                  const isDropTarget = canSave && !isReview && isAssignable;
                  const isOver = dragOverBlockId === block.id;
                  const assigned = assignedByBlock.get(block.id) ?? [];
                  const hasAssigned = assigned.length > 0;
                  let filledHtml: string;
                  if (isAssignable) {
                    if (isReview) {
                      let html = withStudentSample(block.content);
                      const strongLegacy = new RegExp(
                        `\\s*<strong>\\s*\\{\\{\\s*(${LEGACY_ACHIEVEMENT_KEYS})\\s*\\}\\}\\s*</strong>`,
                        'gi',
                      );
                      const bareLegacy = new RegExp(
                        `\\{\\{\\s*(${LEGACY_ACHIEVEMENT_KEYS})\\s*\\}\\}`,
                        'gi',
                      );
                      if (hasAssigned) {
                        html = html.replace(strongLegacy, '').replace(bareLegacy, '').trim();
                      } else {
                        html = html
                          .replace(strongLegacy, DROP_HINT_HTML)
                          .replace(bareLegacy, DROP_HINT_HTML);
                        if (!html.includes(DROP_HINT_HTML) && !/\{\{\s*criterion\s*:/i.test(html)) {
                          html = `${html} ${DROP_HINT_HTML}`;
                        }
                      }
                      filledHtml = fillCriterionPlaceholders(html, sampleCriterionValues);
                    } else {
                      filledHtml = prepareAssignableHtml(
                        block.content,
                        hasAssigned,
                        criteriaByCode,
                      );
                      if (
                        !hasAssigned &&
                        !filledHtml.includes('[hãy kéo thả tiêu chí cần thiết lập vào]') &&
                        !filledHtml.includes('🔗')
                      ) {
                        filledHtml = `${filledHtml} ${DROP_HINT_HTML}`;
                      }
                    }
                  } else {
                    const withSample = withStudentSample(block.content);
                    filledHtml = isReview
                      ? fillCriterionPlaceholders(withSample, sampleCriterionValues)
                      : renderEditableContent(withSample, criteriaByCode);
                  }
                  return (
                    <div
                      key={block.id}
                      onDragOver={
                        isDropTarget
                          ? (e) => {
                              e.preventDefault();
                              e.dataTransfer.dropEffect = 'copy';
                              if (dragOverBlockId !== block.id) {
                                setDragOverBlockId(block.id);
                              }
                            }
                          : undefined
                      }
                      onDragLeave={
                        isDropTarget
                          ? () => {
                              if (dragOverBlockId === block.id) {
                                setDragOverBlockId(null);
                              }
                            }
                          : undefined
                      }
                      onDrop={
                        isDropTarget
                          ? (e) => {
                              e.preventDefault();
                              const code =
                                draggedCode || e.dataTransfer.getData('text/plain') || '';
                              setDragOverBlockId(null);
                              setDraggedCode(null);
                              if (code) {
                                assignCriterion(block.id, code);
                              }
                            }
                          : undefined
                      }
                      className={cn(
                        'rounded-lg transition-all',
                        isDropTarget && 'border-2 border-dashed px-2 py-1',
                        isDropTarget && !isOver && 'border-slate-300/70',
                        isOver && 'border-emerald-500 bg-emerald-50/60 shadow-xs',
                      )}
                    >
                      <LetterBlock block={block} filledHtml={filledHtml} />
                      {isDropTarget && !isReview && assigned.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {assigned.map((code) => (
                            <span
                              key={code}
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800"
                            >
                              🔗 {criteriaByCode.get(code) ?? code}
                              {canSave && (
                                <button
                                  type="button"
                                  onClick={() => removeCriterion(block.id, code)}
                                  aria-label={`Gỡ tiêu chí ${code}`}
                                  title="Gỡ gán"
                                  className="cursor-pointer rounded p-0.5 hover:bg-emerald-100"
                                >
                                  <X className="size-3" />
                                </button>
                              )}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      )}
    </Page>
  );
}
