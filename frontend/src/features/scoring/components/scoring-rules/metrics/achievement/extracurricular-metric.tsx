import {
  Activity,
  Award,
  BookOpen,
  CheckSquare,
  Dumbbell,
  HeartHandshake,
  Info,
  Square,
  Users,
} from 'lucide-react';
import { useState } from 'react';

import type { CriterionInput, ScoringRuleInput } from '@/features/scoring/types/scoring.types';

import { Field, NumberInput, WeightField } from '../../shared/scoring-rule-fields';

export interface ExtracurricularActivityDefinition {
  id: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const EXTRACURRICULAR_ACTIVITIES: ExtracurricularActivityDefinition[] = [
  {
    id: 'volunteer',
    label: 'Hoạt động Tình nguyện / Công tác xã hội',
    description: 'Mùa hè xanh, Tiếp sức mùa thi, Xuân tình nguyện, hiến máu...',
    icon: HeartHandshake,
  },
  {
    id: 'youth_union',
    label: 'Cán bộ Đoàn / Hội Sinh viên / Lớp',
    description: 'Bí thư, Lớp trưởng, Ban chấp hành Đoàn, Hội các cấp...',
    icon: Users,
  },
  {
    id: 'academic_club',
    label: 'Hoạt động Câu lạc bộ học thuật',
    description: 'Thành viên ban điều hành hoặc tham gia CLB chuyên môn...',
    icon: BookOpen,
  },
  {
    id: 'sports_arts',
    label: 'Hoạt động Văn thể mỹ / Thể thao',
    description: 'Giải thể thao, đội văn nghệ cấp trường/khoa trở lên...',
    icon: Dumbbell,
  },
  {
    id: 'community_service',
    label: 'Đóng góp cộng đồng / Thiện nguyện khác',
    description: 'Hoạt động nhân đạo, bảo vệ môi trường, cộng đồng...',
    icon: Activity,
  },
];

export function getExtracurricularScores(rules: ScoringRuleInput[]): Record<string, number> {
  const scores: Record<string, number> = {};
  rules.forEach((rule) => {
    if (rule.metricCode !== 'EXTRACURRICULAR_ACTIVITY_TYPE' || !rule.categoryValue) {
      return;
    }
    const catVal = rule.categoryValue.trim().toLowerCase();
    EXTRACURRICULAR_ACTIVITIES.forEach((activity) => {
      if (catVal === activity.id.toLowerCase() || catVal === activity.label.toLowerCase()) {
        scores[activity.id] = rule.convertedScore;
      }
    });
  });
  return scores;
}

export function withExtracurricularConfig(
  value: CriterionInput,
  scores: Record<string, number>,
  customMaxScore?: number,
): CriterionInput {
  const newRules: ScoringRuleInput[] = [];
  let sumScores = 0;

  EXTRACURRICULAR_ACTIVITIES.forEach((activity) => {
    const score = scores[activity.id];
    if (score !== undefined && Number.isFinite(score) && !Number.isNaN(score) && score >= 0) {
      newRules.push({
        ruleType: 'CATEGORY_MATCH',
        metricCode: 'EXTRACURRICULAR_ACTIVITY_TYPE',
        categoryValue: activity.label,
        convertedScore: score,
      });
      sumScores += score;
    }
  });

  const finalMaxScore =
    customMaxScore !== undefined && Number.isFinite(customMaxScore) && !Number.isNaN(customMaxScore)
      ? customMaxScore
      : sumScores > 0
        ? sumScores
        : 10;

  return {
    ...value,
    maxScore: finalMaxScore,
    fallbackScore: 0,
    gpaConfig: undefined,
    creditConfig: undefined,
    professionalTrainingConfig: undefined,
    rules: newRules,
  };
}

export function validateExtracurricularConfig(value: CriterionInput): string[] {
  const issues: string[] = [];
  const validRules = value.rules.filter(
    (rule) =>
      rule.metricCode === 'EXTRACURRICULAR_ACTIVITY_TYPE' &&
      Number.isFinite(rule.convertedScore) &&
      rule.convertedScore >= 0,
  );

  if (validRules.length === 0) {
    issues.push('Vui lòng chọn và nhập điểm cho ít nhất một hoạt động ngoại khóa.');
  }

  value.rules.forEach((rule, idx) => {
    if (Number.isFinite(rule.convertedScore) && rule.convertedScore < 0) {
      issues.push(
        `Điểm cho hoạt động "${rule.categoryValue || `Hoạt động ${idx + 1}`}" không được âm.`,
      );
    }
  });

  if (Number.isFinite(value.maxScore) && value.maxScore <= 0) {
    issues.push('Điểm tối đa của tiêu chí phải lớn hơn 0.');
  }

  return issues;
}

export function ExtracurricularActivityConfiguration({
  onChange,
  value,
}: {
  onChange: (value: CriterionInput) => void;
  value: CriterionInput;
}) {
  const scores = getExtracurricularScores(value.rules);
  const [customMaxScore, setCustomMaxScore] = useState<number | undefined>(() => {
    // If maxScore differs from sum of scores, preserve it as custom
    let sum = 0;
    Object.values(scores).forEach((val) => {
      if (Number.isFinite(val)) {
        sum += val;
      }
    });
    return value.maxScore !== sum ? value.maxScore : undefined;
  });

  const handleToggleActivity = (activityId: string, checked: boolean) => {
    const nextScores = { ...scores };
    if (checked) {
      nextScores[activityId] = scores[activityId] ?? 5; // Default to 5 points
    } else {
      delete nextScores[activityId];
    }

    // Recalculate sum of scores for default maxScore
    let newSum = 0;
    Object.values(nextScores).forEach((val) => {
      if (Number.isFinite(val)) {
        newSum += val;
      }
    });

    onChange(withExtracurricularConfig(value, nextScores, customMaxScore ?? newSum));
  };

  const handleScoreChange = (activityId: string, score: number) => {
    const nextScores = {
      ...scores,
      [activityId]: score,
    };

    let newSum = 0;
    Object.values(nextScores).forEach((val) => {
      if (Number.isFinite(val)) {
        newSum += val;
      }
    });

    onChange(withExtracurricularConfig(value, nextScores, customMaxScore ?? newSum));
  };

  const handleMaxScoreChange = (val: number) => {
    setCustomMaxScore(Number.isFinite(val) ? val : undefined);
    onChange(withExtracurricularConfig(value, scores, val));
  };

  const weight = Number.isFinite(value.weight) ? value.weight : 1;
  let currentSum = 0;
  Object.values(scores).forEach((val) => {
    if (Number.isFinite(val)) {
      currentSum += val;
    }
  });

  const isAllSelected = EXTRACURRICULAR_ACTIVITIES.every(
    (activity) => scores[activity.id] !== undefined,
  );

  const handleSelectAll = () => {
    const nextScores: Record<string, number> = {};
    if (!isAllSelected) {
      EXTRACURRICULAR_ACTIVITIES.forEach((activity) => {
        nextScores[activity.id] = scores[activity.id] ?? 5;
      });
    }

    let newSum = 0;
    Object.values(nextScores).forEach((val) => {
      if (Number.isFinite(val)) {
        newSum += val;
      }
    });

    onChange(withExtracurricularConfig(value, nextScores, customMaxScore ?? newSum));
  };

  return (
    <section
      aria-labelledby="extracurricular-config-title"
      className="border-t border-[#e0e3e6] pt-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 id="extracurricular-config-title" className="text-base font-semibold text-[#002b6b]">
            2. Cấu hình quy đổi điểm Hoạt động ngoại khóa
          </h3>
          <p className="mt-1 text-[13px] text-[#62656f]">
            Tick chọn các hoạt động ngoại khóa được chấp nhận và thiết lập điểm quy đổi tương ứng
            cho từng hoạt động.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSelectAll}
          className="shrink-0 self-start rounded-lg bg-[#f0f4fc] px-3 py-1.5 text-xs font-semibold text-[#395ca5] transition-colors hover:bg-[#e1ecfa] hover:text-[#002b6b] sm:self-center"
        >
          {isAllSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
        </button>
      </div>

      <div className="mt-5 space-y-3">
        {EXTRACURRICULAR_ACTIVITIES.map((activity) => {
          const isChecked = scores[activity.id] !== undefined;
          const scoreVal = scores[activity.id] ?? Number.NaN;
          const Icon = activity.icon;

          return (
            <div
              key={activity.id}
              className={`flex flex-col justify-between gap-4 rounded-xl border p-4 transition-all duration-200 sm:flex-row sm:items-center ${
                isChecked
                  ? 'border-[#395ca5] bg-[#f4f7ff] shadow-sm'
                  : 'border-[#e2e8f0] bg-white hover:border-[#cbd5e1]'
              }`}
            >
              <div
                className="flex flex-1 cursor-pointer items-start gap-3 select-none"
                onClick={() => handleToggleActivity(activity.id, !isChecked)}
              >
                <div className="mt-1 shrink-0">
                  {isChecked ? (
                    <CheckSquare className="size-5 text-[#395ca5]" />
                  ) : (
                    <Square className="size-5 text-[#94a3b8]" />
                  )}
                </div>
                <div className="flex gap-2.5">
                  <div
                    className={`shrink-0 rounded-lg p-2 ${isChecked ? 'bg-white text-[#395ca5] shadow-xs' : 'bg-[#f8fafc] text-[#64748b]'}`}
                  >
                    <Icon className="size-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-[#1e293b]">{activity.label}</h4>
                    <p className="mt-0.5 text-xs text-[#64748b]">{activity.description}</p>
                  </div>
                </div>
              </div>

              {isChecked && (
                <div className="animate-in fade-in flex shrink-0 items-center gap-3 self-end pl-8 duration-200 sm:self-center sm:pl-0">
                  <label
                    htmlFor={`score-${activity.id}`}
                    className="text-xs font-semibold text-[#475569]"
                  >
                    Điểm cộng:
                  </label>
                  <div className="w-24">
                    <NumberInput
                      id={`score-${activity.id}`}
                      value={scoreVal}
                      onChange={(val) => handleScoreChange(activity.id, val)}
                      placeholder="Điểm"
                    />
                  </div>
                  <span className="text-xs font-semibold text-[#002b6b]">đ</span>
                  {Number.isFinite(scoreVal) && (
                    <span className="hidden text-[10px] font-normal whitespace-nowrap text-[#64748b] lg:inline">
                      (×{weight} = {scoreVal * weight}đ)
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-6 rounded-xl border border-[#cbd5e1] bg-[#f8fafc] p-4">
        <h4 className="flex items-center gap-2 border-b border-[#cbd5e1]/45 pb-3 text-sm font-semibold text-[#002b6b]">
          <Award className="size-4 text-[#395ca5]" />
          Giới hạn & Trọng số cho tiêu chí ngoại khóa
        </h4>
        <div className="mt-4 grid gap-5 sm:grid-cols-3">
          <Field
            label="ĐIỂM TỐI ĐA (Bắt buộc)"
            explanation="Tổng điểm quy đổi tối đa cho tiêu chí này. Có thể tự cấu hình hoặc mặc định bằng tổng điểm các hoạt động."
            helper={`Tổng điểm các hoạt động đã chọn: ${currentSum}đ.`}
          >
            <NumberInput
              value={customMaxScore ?? currentSum}
              onChange={handleMaxScoreChange}
              placeholder="Ví dụ: 10"
            />
          </Field>
          <WeightField
            value={value.weight}
            onChange={(weightVal) => onChange({ ...value, weight: weightVal })}
          />
          <div className="flex flex-col justify-center rounded-lg border border-[#cbd5e1] bg-white p-3.5">
            <span className="text-[11px] font-bold tracking-wide text-[#64748b] uppercase">
              Điểm tối đa thực tế
            </span>
            <span className="mt-1 text-xl font-bold text-[#002b6b]">
              {(customMaxScore ?? currentSum) * weight}đ
            </span>
            <span className="mt-0.5 text-[10px] text-[#64748b]">
              = {customMaxScore ?? currentSum}đ × trọng số {weight}
            </span>
          </div>
        </div>
      </div>

      {currentSum > 0 ? (
        <aside
          className="animate-in slide-in-from-bottom-2 mt-5 rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-4 duration-300"
          aria-live="polite"
        >
          <h4 className="flex items-center gap-2 text-sm font-semibold text-[#002b6b]">
            <Info className="size-4 text-[#395ca5]" />
            Cách tính điểm chi tiết
          </h4>
          <div className="mt-3 space-y-2 text-xs leading-relaxed text-[#334155]">
            <p>
              Sinh viên tham gia hoạt động nào được cộng điểm hoạt động đó. Tổng điểm được cộng dồn
              nhưng không vượt quá điểm tối đa <strong>{customMaxScore ?? currentSum}đ</strong>.
            </p>
            <div className="space-y-1.5 rounded-lg border border-[#cbd5e1]/50 bg-white p-3 font-medium">
              {Object.entries(scores).map(([actId, score]) => {
                const act = EXTRACURRICULAR_ACTIVITIES.find((a) => a.id === actId);
                return (
                  <div key={actId} className="flex items-center justify-between text-[#475569]">
                    <span>• {act?.label}</span>
                    <span className="shrink-0 pl-4 font-bold text-[#002b6b]">{score}đ</span>
                  </div>
                );
              })}
              <div className="mt-1.5 flex items-center justify-between border-t border-[#cbd5e1] pt-1.5 font-bold text-[#002b6b]">
                <span>Tổng cộng điểm tối đa cấu hình:</span>
                <span>{customMaxScore ?? currentSum}đ</span>
              </div>
            </div>
          </div>
        </aside>
      ) : null}
    </section>
  );
}

export { ExtracurricularActivityConfiguration as ExtracurricularEditor };
