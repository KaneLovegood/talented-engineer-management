import {
  BookOpenCheck,
  Calculator,
  CheckCircle2,
  FileText,
  Info,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useId, useState } from 'react';

import type { CriterionInput, ScoringRuleInput } from '@/features/scoring/types/scoring.types';

import { fieldClass, NumberInput, WeightField } from '../../shared/scoring-rule-fields';

const BASE_SCORE_METRIC = 'PUBLICATION_TYPE_STATUS';
const AUTHOR_ROLE_METRIC = 'AUTHOR_ROLE';

export interface BaseScoreRow {
  publicationType: string;
  publicationStatus: string;
  score: number;
}

export interface AuthorRoleRow {
  authorRole: string;
  score: number;
}

export const DEFAULT_BASE_PRESETS: BaseScoreRow[] = [
  {
    publicationType: 'Tạp chí Quốc tế uy tín (ISI/Scopus Q1)',
    publicationStatus: 'Đã xuất bản (Published)',
    score: 10,
  },
  {
    publicationType: 'Tạp chí Quốc tế uy tín (ISI/Scopus Q2)',
    publicationStatus: 'Đã xuất bản (Published)',
    score: 8,
  },
  {
    publicationType: 'Tạp chí Quốc tế uy tín (ISI/Scopus Q3/Q4)',
    publicationStatus: 'Đã xuất bản (Published)',
    score: 6,
  },
  {
    publicationType: 'Tạp chí Quốc tế khác',
    publicationStatus: 'Đã xuất bản (Published)',
    score: 5,
  },
  {
    publicationType: 'Tạp chí Trong nước (HĐGSCD)',
    publicationStatus: 'Đã xuất bản (Published)',
    score: 4,
  },
  {
    publicationType: 'Hội thảo Quốc tế (Scopus/IEEE)',
    publicationStatus: 'Đã xuất bản (Published)',
    score: 4,
  },
  {
    publicationType: 'Hội thảo Quốc gia / Chuyên ngành',
    publicationStatus: 'Đã xuất bản (Published)',
    score: 2,
  },
];

export const DEFAULT_AUTHOR_ROLE_PRESETS: AuthorRoleRow[] = [
  { authorRole: 'Tác giả chính (First Author)', score: 2 },
  { authorRole: 'Tác giả liên hệ (Corresponding Author)', score: 2 },
  { authorRole: 'Đồng tác giả (Co-Author)', score: 1 },
  { authorRole: 'Thành viên nhóm nghiên cứu', score: 0.5 },
];

export const PUBLICATION_TYPE_SUGGESTIONS = [
  'Tạp chí ISI/Scopus (Q1)',
  'Tạp chí ISI/Scopus (Q2)',
  'Tạp chí ISI/Scopus (Q3/Q4)',
  'Tạp chí Quốc tế khác',
  'Tạp chí Trong nước (HĐGSCD)',
  'Hội thảo Quốc tế (Scopus/IEEE)',
  'Hội thảo Quốc gia',
];

export const PUBLICATION_STATUS_SUGGESTIONS = [
  'Đã xuất bản (Published)',
  'Đã nhận đăng (Accepted)',
];

export const AUTHOR_ROLE_SUGGESTIONS = [
  'Tác giả chính (First Author)',
  'Tác giả liên hệ (Corresponding Author)',
  'Đồng tác giả (Co-Author)',
  'Thành viên nhóm nghiên cứu',
];

function encodePublicationCondition(publicationType: string, publicationStatus: string): string {
  return JSON.stringify([publicationType, publicationStatus]);
}

function decodePublicationCondition(
  value?: string,
): Pick<BaseScoreRow, 'publicationType' | 'publicationStatus'> {
  try {
    const parsed = JSON.parse(value ?? '');
    if (Array.isArray(parsed) && typeof parsed[0] === 'string' && typeof parsed[1] === 'string') {
      return { publicationType: parsed[0], publicationStatus: parsed[1] };
    }
  } catch {
    // Legacy rules are intentionally not interpreted as a type/status pair.
  }
  return { publicationType: '', publicationStatus: '' };
}

export function getPublicationBaseRows(rules: ScoringRuleInput[]): BaseScoreRow[] {
  return rules
    .filter((rule) => rule.metricCode === BASE_SCORE_METRIC)
    .map((rule) => ({
      ...decodePublicationCondition(rule.categoryValue),
      score: rule.convertedScore,
    }));
}

export function getPublicationAuthorRoleRows(rules: ScoringRuleInput[]): AuthorRoleRow[] {
  return rules
    .filter((rule) => rule.metricCode === AUTHOR_ROLE_METRIC)
    .map((rule) => ({ authorRole: rule.categoryValue ?? '', score: rule.convertedScore }));
}

export function withScientificPublicationConfig(
  value: CriterionInput,
  baseRows = getPublicationBaseRows(value.rules),
  authorRoleRows = getPublicationAuthorRoleRows(value.rules),
): CriterionInput {
  const baseRules: ScoringRuleInput[] = baseRows.map((row) => ({
    ruleType: 'CATEGORY_MATCH',
    metricCode: BASE_SCORE_METRIC,
    categoryValue: encodePublicationCondition(row.publicationType, row.publicationStatus),
    convertedScore: row.score,
  }));
  const authorRoleRules: ScoringRuleInput[] = authorRoleRows.map((row) => ({
    ruleType: 'CATEGORY_MATCH',
    metricCode: AUTHOR_ROLE_METRIC,
    categoryValue: row.authorRole,
    convertedScore: row.score,
  }));
  const maximumBaseScore = Math.max(
    0,
    ...baseRows.map((row) => (Number.isFinite(row.score) ? row.score : 0)),
  );
  const maximumAuthorRoleScore = Math.max(
    0,
    ...authorRoleRows.map((row) => (Number.isFinite(row.score) ? row.score : 0)),
  );

  return {
    ...value,
    maxScore: maximumBaseScore + maximumAuthorRoleScore,
    fallbackScore: 0,
    gpaConfig: undefined,
    creditConfig: undefined,
    professionalTrainingConfig: undefined,
    rules: [...baseRules, ...authorRoleRules],
  };
}

export function validateScientificPublicationConfig(value: CriterionInput): string[] {
  const issues: string[] = [];
  const baseRows = getPublicationBaseRows(value.rules);
  const authorRoleRows = getPublicationAuthorRoleRows(value.rules);
  if (!baseRows.length) {
    issues.push('Vui lòng thêm ít nhất một mức điểm theo loại và trạng thái công bố.');
  }
  if (!authorRoleRows.length) {
    issues.push('Vui lòng thêm ít nhất một mức điểm cộng theo vai trò tác giả.');
  }

  const baseKeys = new Set<string>();
  baseRows.forEach((row, index) => {
    if (!row.publicationType.trim() || !row.publicationStatus.trim()) {
      issues.push(`Mức công bố ${index + 1} phải có đủ loại công bố và trạng thái.`);
    }
    if (!Number.isFinite(row.score) || row.score < 0) {
      issues.push(`Điểm cơ bản ở mức công bố ${index + 1} phải là số không âm.`);
    }
    const key = `${row.publicationType.trim().toLocaleUpperCase('vi')}::${row.publicationStatus.trim().toLocaleUpperCase('vi')}`;
    if (baseKeys.has(key)) {
      issues.push(`Mức công bố ${index + 1} bị trùng loại và trạng thái với một mức đã có.`);
    }
    baseKeys.add(key);
  });

  const roleKeys = new Set<string>();
  authorRoleRows.forEach((row, index) => {
    if (!row.authorRole.trim()) {
      issues.push(`Mức vai trò tác giả ${index + 1} phải có tên vai trò.`);
    }
    if (!Number.isFinite(row.score) || row.score < 0) {
      issues.push(`Điểm cộng ở mức vai trò tác giả ${index + 1} phải là số không âm.`);
    }
    const key = row.authorRole.trim().toLocaleUpperCase('vi');
    if (roleKeys.has(key)) {
      issues.push(`Vai trò tác giả ở dòng ${index + 1} bị trùng.`);
    }
    roleKeys.add(key);
  });
  return issues;
}

export function ScientificPublicationConfiguration({
  onChange,
  value,
}: {
  onChange: (value: CriterionInput) => void;
  value: CriterionInput;
}) {
  const pubListId = useId();
  const statusListId = useId();
  const roleListId = useId();

  const baseRows = getPublicationBaseRows(value.rules);
  const authorRoleRows = getPublicationAuthorRoleRows(value.rules);

  const maxBase = Math.max(
    0,
    ...baseRows.map((row) => (Number.isFinite(row.score) ? row.score : 0)),
  );
  const maxAuthorRole = Math.max(
    0,
    ...authorRoleRows.map((row) => (Number.isFinite(row.score) ? row.score : 0)),
  );
  const totalMaxScore = maxBase + maxAuthorRole;

  // Simulator State
  const [selectedSimBaseIndex, setSelectedSimBaseIndex] = useState<number>(0);
  const [selectedSimRoleIndex, setSelectedSimRoleIndex] = useState<number>(0);

  const updateBaseRows = (nextRows: BaseScoreRow[]) =>
    onChange(withScientificPublicationConfig(value, nextRows, authorRoleRows));

  const updateAuthorRoleRows = (nextRows: AuthorRoleRow[]) =>
    onChange(withScientificPublicationConfig(value, baseRows, nextRows));

  const loadStandardPresets = () => {
    onChange(
      withScientificPublicationConfig(value, DEFAULT_BASE_PRESETS, DEFAULT_AUTHOR_ROLE_PRESETS),
    );
  };

  // Find duplicate keys for visual feedback
  const baseDuplicateIndices = new Set<number>();
  const baseSeenKeys = new Map<string, number>();
  baseRows.forEach((row, idx) => {
    const key = `${row.publicationType.trim().toUpperCase()}::${row.publicationStatus.trim().toUpperCase()}`;
    if (key !== '::') {
      if (baseSeenKeys.has(key)) {
        baseDuplicateIndices.add(idx);
        baseDuplicateIndices.add(baseSeenKeys.get(key)!);
      } else {
        baseSeenKeys.set(key, idx);
      }
    }
  });

  const roleDuplicateIndices = new Set<number>();
  const roleSeenKeys = new Map<string, number>();
  authorRoleRows.forEach((row, idx) => {
    const key = row.authorRole.trim().toUpperCase();
    if (key !== '') {
      if (roleSeenKeys.has(key)) {
        roleDuplicateIndices.add(idx);
        roleDuplicateIndices.add(roleSeenKeys.get(key)!);
      } else {
        roleSeenKeys.set(key, idx);
      }
    }
  });

  // Simulator calculation
  const simBaseRow = baseRows[selectedSimBaseIndex] ?? baseRows[0];
  const simRoleRow = authorRoleRows[selectedSimRoleIndex] ?? authorRoleRows[0];
  const simBaseScore = simBaseRow && Number.isFinite(simBaseRow.score) ? simBaseRow.score : 0;
  const simRoleScore = simRoleRow && Number.isFinite(simRoleRow.score) ? simRoleRow.score : 0;
  const simTotal = simBaseScore + simRoleScore;
  const weight = Number.isFinite(value.weight) && value.weight > 0 ? value.weight : 1;
  const simFinalWeighted = simTotal * weight;

  return (
    <section
      aria-labelledby="scientific-publication-config-title"
      className="space-y-6 border-t border-[#e0e3e6] pt-6"
    >
      {/* HTML Datalists for Autocomplete */}
      <datalist id={pubListId}>
        {PUBLICATION_TYPE_SUGGESTIONS.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
      <datalist id={statusListId}>
        {PUBLICATION_STATUS_SUGGESTIONS.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
      <datalist id={roleListId}>
        {AUTHOR_ROLE_SUGGESTIONS.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>

      {/* Header & Quick Action */}
      <div className="rounded-2xl border border-[#dce2f0] bg-gradient-to-r from-[#f8faff] via-white to-[#f4f7ff] p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-lg bg-[#002b6b] text-white shadow-sm">
                <FileText className="size-4.5" />
              </span>
              <h3
                id="scientific-publication-config-title"
                className="text-lg font-bold text-[#002b6b]"
              >
                2. Cấu hình điểm bài báo khoa học
              </h3>
            </div>
            <p className="pl-10 text-xs leading-relaxed text-[#52596c]">
              Điểm của một bài báo ={' '}
              <span className="font-semibold text-[#002b6b]">
                Điểm cơ bản theo loại & trạng thái
              </span>{' '}
              + <span className="font-semibold text-[#002b6b]">Điểm cộng theo vai trò tác giả</span>
              .
            </p>
          </div>

          <button
            type="button"
            onClick={loadStandardPresets}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#b3c5ff] bg-white px-3.5 py-2 text-xs font-semibold text-[#002b6b] shadow-sm transition-all hover:border-[#395ca5] hover:bg-[#edf2ff] active:scale-[0.98]"
          >
            <Sparkles className="size-4 text-[#002b6b]" />
            Nạp bộ quy tắc mẫu (Quy mô bài báo & Vai trò)
          </button>
        </div>
      </div>

      {/* Important Policy Notice Banner */}
      <div className="flex items-start gap-3 rounded-xl border border-[#c6d7ff] bg-[#f0f4ff] p-3.5 text-xs text-[#133568]">
        <Info className="mt-0.5 size-4.5 shrink-0 text-[#002b6b]" />
        <div className="leading-relaxed">
          <span className="font-semibold">Điều kiện công nhận minh chứng: </span>
          Chỉ minh chứng đã được duyệt, xác định rõ loại công bố, trạng thái công bố và có tên sinh
          viên trong danh sách tác giả mới được tính điểm. Các trường hợp không thỏa điều kiện nhận{' '}
          <span className="font-bold text-[#93000a]">0 điểm</span>.
        </div>
      </div>

      {/* SECTION A: BASE SCORE TABLE */}
      <RuleSection
        title="A. Điểm cơ bản theo loại công bố và trạng thái"
        description="Mỗi hàng định nghĩa điểm cơ bản cho một tổ hợp độc lập giữa loại bài báo và trạng thái công bố."
        icon={Layers}
        columns={['Loại công bố', 'Trạng thái công bố', 'Điểm cơ bản']}
        count={baseRows.length}
        onAdd={() =>
          updateBaseRows([
            ...baseRows,
            {
              publicationType: '',
              publicationStatus: 'Đã xuất bản (Published)',
              score: Number.NaN,
            },
          ])
        }
      >
        {baseRows.length === 0 ? (
          <EmptyTableState
            message="Chưa có quy tắc điểm cơ bản nào."
            onAdd={() =>
              updateBaseRows([
                ...baseRows,
                {
                  publicationType: 'Tạp chí Quốc tế (Q1)',
                  publicationStatus: 'Đã xuất bản (Published)',
                  score: 10,
                },
              ])
            }
            onLoadPresets={loadStandardPresets}
          />
        ) : (
          baseRows.map((row, index) => {
            const isDuplicate = baseDuplicateIndices.has(index);
            const isIncomplete = !row.publicationType.trim() || !row.publicationStatus.trim();
            const hasError = isDuplicate || isIncomplete;

            return (
              <tr
                key={index}
                className={`border-t border-[#e0e3e6] transition-colors ${
                  hasError ? 'bg-[#fff8f7]' : 'hover:bg-[#f8fafc]'
                }`}
              >
                <td className="p-2.5">
                  <div className="space-y-1">
                    <input
                      list={pubListId}
                      value={row.publicationType}
                      onChange={(e) =>
                        updateBaseRows(
                          baseRows.map((item, i) =>
                            i === index ? { ...item, publicationType: e.target.value } : item,
                          ),
                        )
                      }
                      maxLength={100}
                      placeholder="Gõ hoặc chọn loại công bố..."
                      className={`${fieldClass} ${!row.publicationType.trim() ? 'border-[#ffb4ab] bg-[#fff8f7]' : ''}`}
                    />
                    {/* Quick Suggestion Pills */}
                    {!row.publicationType && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {PUBLICATION_TYPE_SUGGESTIONS.slice(0, 3).map((sugg) => (
                          <button
                            key={sugg}
                            type="button"
                            onClick={() =>
                              updateBaseRows(
                                baseRows.map((item, i) =>
                                  i === index ? { ...item, publicationType: sugg } : item,
                                ),
                              )
                            }
                            className="rounded-md border border-[#d0d5dd] bg-white px-2 py-0.5 text-[11px] font-medium text-[#475467] hover:bg-[#f2f4f7] hover:text-[#101828]"
                          >
                            + {sugg}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </td>

                <td className="p-2.5">
                  <div className="space-y-1">
                    <input
                      list={statusListId}
                      value={row.publicationStatus}
                      onChange={(e) =>
                        updateBaseRows(
                          baseRows.map((item, i) =>
                            i === index ? { ...item, publicationStatus: e.target.value } : item,
                          ),
                        )
                      }
                      maxLength={100}
                      placeholder="Gõ hoặc chọn trạng thái..."
                      className={`${fieldClass} ${!row.publicationStatus.trim() ? 'border-[#ffb4ab] bg-[#fff8f7]' : ''}`}
                    />
                    {!row.publicationStatus && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {PUBLICATION_STATUS_SUGGESTIONS.map((sugg) => (
                          <button
                            key={sugg}
                            type="button"
                            onClick={() =>
                              updateBaseRows(
                                baseRows.map((item, i) =>
                                  i === index ? { ...item, publicationStatus: sugg } : item,
                                ),
                              )
                            }
                            className="rounded-md border border-[#d0d5dd] bg-white px-2 py-0.5 text-[11px] font-medium text-[#475467] hover:bg-[#f2f4f7] hover:text-[#101828]"
                          >
                            + {sugg}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </td>

                <td className="w-36 p-2.5">
                  <NumberInput
                    value={row.score}
                    onChange={(score) =>
                      updateBaseRows(
                        baseRows.map((item, i) => (i === index ? { ...item, score } : item)),
                      )
                    }
                    placeholder="Điểm"
                  />
                </td>

                <td className="w-14 p-2.5 text-right">
                  <DeleteRow
                    label={`Xóa mức công bố ${index + 1}`}
                    onClick={() => updateBaseRows(baseRows.filter((_, i) => i !== index))}
                  />
                </td>
              </tr>
            );
          })
        )}
      </RuleSection>

      {/* SECTION B: AUTHOR ROLE BONUS TABLE */}
      <RuleSection
        title="B. Điểm cộng theo vai trò tác giả"
        description="Hệ thống tự động xác định vai trò cao nhất của sinh viên trong bài báo để cộng thêm vào điểm cơ bản."
        icon={UserCheck}
        columns={['Vai trò tác giả trong bài báo', 'Điểm cộng thêm']}
        count={authorRoleRows.length}
        onAdd={() =>
          updateAuthorRoleRows([...authorRoleRows, { authorRole: '', score: Number.NaN }])
        }
      >
        {authorRoleRows.length === 0 ? (
          <EmptyTableState
            message="Chưa có quy tắc điểm cộng vai trò tác giả nào."
            onAdd={() =>
              updateAuthorRoleRows([
                ...authorRoleRows,
                { authorRole: 'Tác giả chính (First Author)', score: 2 },
              ])
            }
            onLoadPresets={loadStandardPresets}
          />
        ) : (
          authorRoleRows.map((row, index) => {
            const isDuplicate = roleDuplicateIndices.has(index);
            const isIncomplete = !row.authorRole.trim();
            const hasError = isDuplicate || isIncomplete;

            return (
              <tr
                key={index}
                className={`border-t border-[#e0e3e6] transition-colors ${
                  hasError ? 'bg-[#fff8f7]' : 'hover:bg-[#f8fafc]'
                }`}
              >
                <td className="p-2.5">
                  <div className="space-y-1">
                    <input
                      list={roleListId}
                      value={row.authorRole}
                      onChange={(e) =>
                        updateAuthorRoleRows(
                          authorRoleRows.map((item, i) =>
                            i === index ? { ...item, authorRole: e.target.value } : item,
                          ),
                        )
                      }
                      maxLength={120}
                      placeholder="Gõ hoặc chọn vai trò..."
                      className={`${fieldClass} ${!row.authorRole.trim() ? 'border-[#ffb4ab] bg-[#fff8f7]' : ''}`}
                    />
                    {!row.authorRole && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {AUTHOR_ROLE_SUGGESTIONS.slice(0, 3).map((sugg) => (
                          <button
                            key={sugg}
                            type="button"
                            onClick={() =>
                              updateAuthorRoleRows(
                                authorRoleRows.map((item, i) =>
                                  i === index ? { ...item, authorRole: sugg } : item,
                                ),
                              )
                            }
                            className="rounded-md border border-[#d0d5dd] bg-white px-2 py-0.5 text-[11px] font-medium text-[#475467] hover:bg-[#f2f4f7] hover:text-[#101828]"
                          >
                            + {sugg}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </td>

                <td className="w-44 p-2.5">
                  <NumberInput
                    value={row.score}
                    onChange={(score) =>
                      updateAuthorRoleRows(
                        authorRoleRows.map((item, i) => (i === index ? { ...item, score } : item)),
                      )
                    }
                    placeholder="Điểm cộng"
                  />
                </td>

                <td className="w-14 p-2.5 text-right">
                  <DeleteRow
                    label={`Xóa mức vai trò tác giả ${index + 1}`}
                    onClick={() =>
                      updateAuthorRoleRows(authorRoleRows.filter((_, i) => i !== index))
                    }
                  />
                </td>
              </tr>
            );
          })
        )}
      </RuleSection>

      {/* CRITERION WEIGHT FIELD */}
      <div className="max-w-xs rounded-xl border border-[#dce2f0] bg-white p-4 shadow-xs">
        <WeightField value={value.weight} onChange={(w) => onChange({ ...value, weight: w })} />
      </div>

      {/* LIVE SCORE SIMULATOR & BREAKDOWN */}
      {baseRows.length > 0 && authorRoleRows.length > 0 && (
        <section
          aria-label="Mô phỏng chấm điểm bài báo"
          className="space-y-4 rounded-2xl border border-[#c9d8f6] bg-[#f5f8ff] p-5 shadow-sm"
        >
          <div className="flex items-center justify-between border-b border-[#d4e1fa] pb-3">
            <div className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded-md bg-[#002b6b] text-white">
                <Calculator className="size-4" />
              </span>
              <h4 className="text-sm font-bold text-[#002b6b]">
                Mô phỏng tính điểm bài báo thực tế
              </h4>
            </div>
            <span className="rounded-full bg-[#e0ebff] px-2.5 py-0.5 text-[11px] font-semibold text-[#002b6b]">
              Thử nghiệm trực quan
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#344054]">
                1. Chọn loại & trạng thái bài báo:
              </label>
              <select
                value={selectedSimBaseIndex}
                onChange={(e) => setSelectedSimBaseIndex(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-xs text-[#1d2939] focus:border-[#002b6b] focus:outline-none"
              >
                {baseRows.map((r, i) => (
                  <option key={i} value={i}>
                    {r.publicationType || '(Chưa đặt loại)'} -{' '}
                    {r.publicationStatus || '(Chưa đặt trạng thái)'} ({r.score ?? 0} đ)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#344054]">
                2. Chọn vai trò sinh viên:
              </label>
              <select
                value={selectedSimRoleIndex}
                onChange={(e) => setSelectedSimRoleIndex(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-xs text-[#1d2939] focus:border-[#002b6b] focus:outline-none"
              >
                {authorRoleRows.map((r, i) => (
                  <option key={i} value={i}>
                    {r.authorRole || '(Chưa đặt vai trò)'} (+{r.score ?? 0} đ)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Result Calculation Output */}
          <div className="rounded-xl border border-[#b8cefb] bg-white p-3.5 text-xs">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="size-5 shrink-0 text-[#002b6b]" />
                <div>
                  <span className="font-semibold text-[#101828]">Công thức kết quả: </span>
                  <span className="text-[#344054]">
                    {simBaseScore} đ (Cơ bản) + {simRoleScore} đ (Vai trò) ={' '}
                    <span className="font-bold text-[#002b6b]">{simTotal} điểm</span>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-[#d0e0fc] bg-[#f0f4fe] px-3 py-1.5">
                <span className="font-medium text-[#475467]">Sau trọng số (x{weight}):</span>
                <span className="text-sm font-extrabold text-[#002b6b]">
                  {simFinalWeighted} điểm
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SUMMARY EXPLANATION CARD */}
      <aside
        aria-live="polite"
        className="rounded-2xl border border-[#d9e2ff] bg-[#f4f7ff] p-5 shadow-sm"
      >
        <div className="flex items-start gap-3.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#d9e2ff] text-[#002b6b]">
            <BookOpenCheck aria-hidden="true" className="size-5" />
          </span>
          <div className="w-full space-y-2">
            <div>
              <h4 className="text-sm font-bold text-[#002b6b]">Cách hệ thống giải thích điểm</h4>
              <p className="mt-0.5 text-xs text-[#273142]">
                Khi chấm điểm minh chứng, hệ thống sẽ đối chiếu quy tắc loại/trạng thái công bố và
                cộng thêm điểm cho vai trò của sinh viên.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-[#d5e0fc] pt-1">
              <div className="flex items-center gap-1.5 text-xs text-[#173a75]">
                <span className="font-medium text-[#475467]">Cơ bản cao nhất:</span>
                <span className="font-bold text-[#002b6b]">{maxBase} đ</span>
              </div>
              <span className="text-gray-300">•</span>
              <div className="flex items-center gap-1.5 text-xs text-[#173a75]">
                <span className="font-medium text-[#475467]">Thưởng vai trò cao nhất:</span>
                <span className="font-bold text-[#002b6b]">+{maxAuthorRole} đ</span>
              </div>
              <span className="text-gray-300">•</span>
              <div className="flex items-center gap-1.5 text-xs text-[#173a75]">
                <span className="font-medium text-[#475467]">Tối đa tự tính:</span>
                <span className="font-extrabold text-[#002b6b]">{totalMaxScore} điểm</span>
                {weight !== 1 && (
                  <span className="font-semibold text-[#002b6b]">
                    (Quy đổi trọng số: {totalMaxScore * weight} điểm)
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </aside>
    </section>
  );
}

export { ScientificPublicationConfiguration as ScientificPublicationEditor };

function RuleSection({
  children,
  columns,
  count,
  description,
  icon: Icon,
  onAdd,
  title,
}: {
  children: React.ReactNode;
  columns: string[];
  count: number;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  onAdd: () => void;
  title: string;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-[#d5d8df] bg-white shadow-xs">
      <div className="flex flex-col gap-3 border-b border-[#e0e3e6] bg-[#f8fafc] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Icon className="size-4 text-[#002b6b]" />
            <h4 className="text-sm font-bold text-[#191c1e]">{title}</h4>
            <span className="rounded-full bg-[#e8edf5] px-2 py-0.5 text-[11px] font-semibold text-[#002b6b]">
              {count} quy tắc
            </span>
          </div>
          <p className="text-xs text-[#62656f]">{description}</p>
        </div>

        <button
          type="button"
          onClick={onAdd}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#002b6b] bg-[#002b6b] px-3.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-[#001d4a] active:scale-[0.98]"
        >
          <Plus aria-hidden="true" className="size-4" /> Thêm mức điểm
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="bg-[#f1f4f9] text-xs font-semibold text-[#434651]">
            <tr>
              {columns.map((column) => (
                <th key={column} className="px-3 py-2.5 first:pl-4">
                  {column}
                </th>
              ))}
              <th className="w-14 px-2 py-2.5 text-right" aria-label="Thao tác" />
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    </section>
  );
}

function EmptyTableState({
  message,
  onAdd,
  onLoadPresets,
}: {
  message: string;
  onAdd: () => void;
  onLoadPresets: () => void;
}) {
  return (
    <tr>
      <td colSpan={4} className="bg-[#fafbfc] p-8 text-center">
        <div className="mx-auto flex max-w-sm flex-col items-center justify-center space-y-3">
          <div className="grid size-12 place-items-center rounded-2xl bg-[#eef3ff] text-[#002b6b]">
            <BookOpenCheck className="size-6" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#1d2939]">{message}</p>
            <p className="text-[11px] text-[#667085]">
              Bắt đầu bằng cách thêm dòng mới hoặc nạp sẵn các quy tắc chuẩn.
            </p>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d0d5dd] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] shadow-xs hover:bg-[#f9fafb]"
            >
              <Plus className="size-3.5" /> Thêm dòng thủ công
            </button>
            <button
              type="button"
              onClick={onLoadPresets}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#b3c5ff] bg-[#f0f4ff] px-3 py-1.5 text-xs font-semibold text-[#002b6b] hover:bg-[#e0ebff]"
            >
              <Sparkles className="size-3.5 text-[#002b6b]" /> Nạp quy tắc chuẩn
            </button>
          </div>
        </div>
      </td>
    </tr>
  );
}

function DeleteRow({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-8 place-items-center rounded-lg text-[#93000a] transition-colors hover:bg-[#ffdad6] active:scale-95"
    >
      <Trash2 aria-hidden="true" className="size-4" />
    </button>
  );
}
