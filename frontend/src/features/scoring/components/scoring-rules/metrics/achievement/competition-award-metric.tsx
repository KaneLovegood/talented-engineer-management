import { Award, Medal, Sparkles, Trophy } from 'lucide-react';
import { useState } from 'react';

import type { CriterionInput, ScoringRuleInput } from '@/features/scoring/types/scoring.types';

import { NumberInput } from '../../shared/scoring-rule-fields';

export interface AwardRankDefinition {
  id: string;
  label: string;
  group: 'PRIZE' | 'MEDAL';
}

export const AWARD_RANKS: AwardRankDefinition[] = [
  { id: 'first_prize', label: 'Giải Nhất', group: 'PRIZE' },
  { id: 'second_prize', label: 'Giải Nhì', group: 'PRIZE' },
  { id: 'third_prize', label: 'Giải Ba', group: 'PRIZE' },
  { id: 'consolation_prize', label: 'Giải Khuyến khích', group: 'PRIZE' },
  { id: 'gold_medal', label: 'Huy chương Vàng', group: 'MEDAL' },
  { id: 'silver_medal', label: 'Huy chương Bạc', group: 'MEDAL' },
  { id: 'bronze_medal', label: 'Huy chương Đồng', group: 'MEDAL' },
];

export function getAwardRankIndex(categoryValue?: string): number {
  if (!categoryValue) {
    return 999;
  }
  const val = categoryValue.toLowerCase();
  const index = AWARD_RANKS.findIndex((r) => val.includes(r.label.toLowerCase()));
  return index !== -1 ? index : 999;
}

export interface AwardLevelDefinition {
  code: string;
  label: string;
  description: string;
}

export const AWARD_LEVELS: AwardLevelDefinition[] = [
  { code: 'school', label: 'Cấp trường', description: 'Cuộc thi cấp Trường / Khoa' },
  {
    code: 'provincial',
    label: 'Cấp tỉnh/TP',
    description: 'Cuộc thi cấp Tỉnh / Thành phố trực thuộc Trung ương',
  },
  {
    code: 'national',
    label: 'Cấp quốc gia',
    description: 'Cuộc thi toàn quốc hoặc bộ/ngành cấp quốc gia',
  },
  { code: 'international', label: 'Cấp quốc tế', description: 'Cuộc thi quốc tế được công nhận' },
];

const QUICK_FILL_BASE_SCORES: Record<string, number> = {
  first_prize: 10,
  second_prize: 5,
  third_prize: 3,
  consolation_prize: 1,
  gold_medal: 10,
  silver_medal: 5,
  bronze_medal: 3,
};

function getQuickFillCompetitionAwardScores(): Record<string, Record<string, number>> {
  return Object.fromEntries(
    AWARD_LEVELS.map((level, levelIndex) => [
      level.code,
      Object.fromEntries(
        AWARD_RANKS.map((rank) => [rank.id, QUICK_FILL_BASE_SCORES[rank.id] + levelIndex * 5]),
      ),
    ]),
  );
}

/**
 * Parses existing rules into a level -> rankId -> score mapping
 */
export function getCompetitionAwardScores(
  rules: ScoringRuleInput[],
): Record<string, Record<string, number>> {
  const scores: Record<string, Record<string, number>> = {};
  AWARD_LEVELS.forEach((level) => {
    scores[level.code] = {};
  });

  rules.forEach((rule) => {
    if (rule.metricCode !== 'COMPETITION_AWARD_LEVEL' || !rule.categoryValue) {
      return;
    }
    const catVal = rule.categoryValue.trim();

    AWARD_LEVELS.forEach((level) => {
      AWARD_RANKS.forEach((rank) => {
        const expectedPattern = `${level.label} - ${rank.label}`;
        if (
          catVal.toLowerCase() === expectedPattern.toLowerCase() ||
          catVal.toLowerCase() === `${rank.label} (${level.label})`.toLowerCase()
        ) {
          scores[level.code][rank.id] = rule.convertedScore;
        }
      });
    });
  });

  return scores;
}

export function withCompetitionAwardConfig(
  value: CriterionInput,
  scores: Record<string, Record<string, number>>,
): CriterionInput {
  const newRules: ScoringRuleInput[] = [];
  let maxScoreCalculated = 0;

  AWARD_LEVELS.forEach((level) => {
    const levelScores = scores[level.code] || {};
    AWARD_RANKS.forEach((rank) => {
      const score = levelScores[rank.id];
      if (score !== undefined && Number.isFinite(score) && !Number.isNaN(score) && score >= 0) {
        newRules.push({
          ruleType: 'CATEGORY_MATCH',
          metricCode: 'COMPETITION_AWARD_LEVEL',
          categoryValue: `${level.label} - ${rank.label}`,
          convertedScore: score,
        });
        if (score > maxScoreCalculated) {
          maxScoreCalculated = score;
        }
      }
    });
  });

  return {
    ...value,
    maxScore: maxScoreCalculated > 0 ? maxScoreCalculated : value.maxScore || 10,
    fallbackScore: 0,
    gpaConfig: undefined,
    creditConfig: undefined,
    professionalTrainingConfig: undefined,
    rules: newRules,
  };
}

export function validateCompetitionAwardConfig(value: CriterionInput): string[] {
  const issues: string[] = [];
  const validRules = value.rules.filter(
    (rule) =>
      rule.metricCode === 'COMPETITION_AWARD_LEVEL' &&
      Number.isFinite(rule.convertedScore) &&
      rule.convertedScore >= 0,
  );

  if (validRules.length === 0) {
    issues.push('Vui lòng nhập điểm quy đổi cho ít nhất một giải thưởng thuộc bất kỳ cấp nào.');
  }

  value.rules.forEach((rule, idx) => {
    if (Number.isFinite(rule.convertedScore) && rule.convertedScore < 0) {
      issues.push(`Điểm cho quy tắc "${rule.categoryValue || `Mức ${idx + 1}`}" không được âm.`);
    }
  });

  return issues;
}

export function CompetitionAwardConfiguration({
  onChange,
  value,
}: {
  onChange: (value: CriterionInput) => void;
  value: CriterionInput;
}) {
  const [activeLevelCode, setActiveLevelCode] = useState<string>('school');
  const scores = getCompetitionAwardScores(value.rules);

  const handleScoreChange = (levelCode: string, rankId: string, score: number) => {
    const nextScores = {
      ...scores,
      [levelCode]: {
        ...scores[levelCode],
        [rankId]: score,
      },
    };
    onChange(withCompetitionAwardConfig(value, nextScores));
  };

  const handleQuickFill = () => {
    onChange(withCompetitionAwardConfig(value, getQuickFillCompetitionAwardScores()));
  };

  const currentLevel = AWARD_LEVELS.find((lvl) => lvl.code === activeLevelCode) ?? AWARD_LEVELS[0];
  const currentScores = scores[currentLevel.code] || {};
  const weight = Number.isFinite(value.weight) ? value.weight : 1;

  const prizeRanks = AWARD_RANKS.filter((r) => r.group === 'PRIZE');
  const medalRanks = AWARD_RANKS.filter((r) => r.group === 'MEDAL');

  return (
    <section
      aria-labelledby="competition-award-config-title"
      className="border-t border-[#e0e3e6] pt-5"
    >
      <div>
        <h3 id="competition-award-config-title" className="text-base font-semibold text-[#002b6b]">
          2. Cấu hình quy đổi điểm Giải thưởng cuộc thi
        </h3>
        <p className="mt-1 text-[13px] text-[#62656f]">
          Quy định số điểm đạt được theo cấp tổ chức cuộc thi và hạng giải thưởng/huy chương tương
          ứng.
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-b border-[#e0e3e6] pb-3">
        <div className="flex flex-wrap gap-2">
          {AWARD_LEVELS.map((level) => {
            const active = level.code === activeLevelCode;
            const levelConfiguredCount = Object.values(scores[level.code] || {}).filter(
              (val) => Number.isFinite(val) && val >= 0,
            ).length;

            return (
              <button
                key={level.code}
                type="button"
                onClick={() => setActiveLevelCode(level.code)}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#002b6b] text-white shadow-sm'
                    : 'bg-[#f2f4f7] text-[#434651] hover:bg-[#e4e7ec]'
                }`}
              >
                <Trophy className={`size-3.5 ${active ? 'text-yellow-300' : 'text-[#62656f]'}`} />
                <span>{level.label}</span>
                {levelConfiguredCount > 0 ? (
                  <span
                    className={`py-0.2 ml-1 rounded-full px-1.5 text-[10px] ${
                      active ? 'bg-white/20 text-white' : 'bg-[#d0d5dd] text-[#344054]'
                    }`}
                  >
                    {levelConfiguredCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={handleQuickFill}
          className="ml-auto flex items-center gap-1.5 rounded-lg border border-[#b9cdf6] bg-[#f4f7ff] px-3 py-2 text-xs font-semibold text-[#002b6b] transition-colors hover:bg-[#e8efff]"
          title="Điền điểm cho tất cả cấp: cấp trường 10–5–3–1, mỗi cấp tiếp theo tăng 5 điểm"
        >
          <Sparkles className="size-3.5" />
          Điền nhanh
        </button>
      </div>

      <div className="mt-4 rounded-xl border border-[#d5d8df] bg-[#f8fafc] p-4">
        <div className="flex flex-col gap-4 border-b border-[#e2e8f0] pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h4 className="flex items-center gap-2 text-sm font-semibold text-[#002b6b]">
              <Trophy className="size-4 text-amber-500" />
              {currentLevel.label}
            </h4>
            <p className="mt-0.5 text-xs text-[#62656f]">{currentLevel.description}</p>
          </div>
          <div className="flex shrink-0 items-center gap-3 self-start rounded-lg border border-[#cbd5e1] bg-white px-3 py-1.5 shadow-sm sm:self-center">
            <label
              htmlFor="criterion-weight-inline"
              className="text-xs font-bold tracking-wide text-[#434651] uppercase"
            >
              Trọng số tiêu chí:
            </label>
            <div className="w-24">
              <NumberInput
                id="criterion-weight-inline"
                value={value.weight}
                onChange={(weightValue) => onChange({ ...value, weight: weightValue })}
                placeholder="1"
                step="0.1"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-6 md:grid-cols-2">
          {/* Nhóm Hạng giải */}
          <div className="space-y-3 rounded-lg border border-[#e2e8f0] bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 border-b border-[#f1f5f9] pb-2">
              <Award className="size-4 text-[#2563eb]" />
              <h5 className="text-xs font-bold tracking-wide text-[#1e293b] uppercase">
                Hạng giải (Nhất, Nhì, Ba, KK)
              </h5>
            </div>
            <div className="space-y-3">
              {prizeRanks.map((rank) => {
                const scoreVal = currentScores[rank.id];

                return (
                  <div key={rank.id} className="flex items-center justify-between gap-3">
                    <label className="text-xs font-medium text-[#334155]">{rank.label}</label>
                    <div className="w-28 sm:w-36">
                      <NumberInput
                        value={scoreVal}
                        onChange={(val) => handleScoreChange(currentLevel.code, rank.id, val)}
                        placeholder="Điểm"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Nhóm Huy chương */}
          <div className="space-y-3 rounded-lg border border-[#e2e8f0] bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 border-b border-[#f1f5f9] pb-2">
              <Medal className="size-4 text-[#d97706]" />
              <h5 className="text-xs font-bold tracking-wide text-[#1e293b] uppercase">
                Huy chương (Vàng, Bạc, Đồng)
              </h5>
            </div>
            <div className="space-y-3">
              {medalRanks.map((rank) => {
                const scoreVal = currentScores[rank.id];

                return (
                  <div key={rank.id} className="flex items-center justify-between gap-3">
                    <label className="text-xs font-medium text-[#334155]">{rank.label}</label>
                    <div className="w-28 sm:w-36">
                      <NumberInput
                        value={scoreVal}
                        onChange={(val) => handleScoreChange(currentLevel.code, rank.id, val)}
                        placeholder="Điểm"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Summary filtered by active level */}
      {(() => {
        const filteredRules = value.rules.filter((rule) => {
          if (!rule.categoryValue) {
            return false;
          }
          const prefix = `${currentLevel.label} -`;
          const suffix = `(${currentLevel.label})`;
          const val = rule.categoryValue.trim().toLowerCase();
          return val.startsWith(prefix.toLowerCase()) || val.endsWith(suffix.toLowerCase());
        });

        const prizeRules = filteredRules
          .filter((rule) => {
            const matchingRank = AWARD_RANKS.find(
              (r) =>
                r.group === 'PRIZE' &&
                rule.categoryValue?.toLowerCase().includes(r.label.toLowerCase()),
            );
            return !!matchingRank;
          })
          .sort((a, b) => {
            const rankDiff =
              getAwardRankIndex(a.categoryValue) - getAwardRankIndex(b.categoryValue);
            if (rankDiff !== 0) {
              return rankDiff;
            }
            return b.convertedScore - a.convertedScore;
          });

        const medalRules = filteredRules
          .filter((rule) => {
            const matchingRank = AWARD_RANKS.find(
              (r) =>
                r.group === 'MEDAL' &&
                rule.categoryValue?.toLowerCase().includes(r.label.toLowerCase()),
            );
            return !!matchingRank;
          })
          .sort((a, b) => {
            const rankDiff =
              getAwardRankIndex(a.categoryValue) - getAwardRankIndex(b.categoryValue);
            if (rankDiff !== 0) {
              return rankDiff;
            }
            return b.convertedScore - a.convertedScore;
          });

        return (
          <aside
            aria-live="polite"
            className="mt-5 rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-4"
          >
            <h4 className="flex items-center gap-2 text-sm font-semibold text-[#002b6b]">
              <Trophy className="size-4 text-[#002b6b]" />
              Tóm tắt quy tắc đã cấu hình — {currentLevel.label} ({filteredRules.length} giải
              thưởng)
            </h4>

            {filteredRules.length > 0 ? (
              <div className="mt-4 grid gap-6 md:grid-cols-2">
                {/* Cột Giải thưởng */}
                <div className="space-y-3">
                  <h5 className="flex items-center gap-1.5 border-b border-[#cbd5e1]/45 pb-1.5 text-xs font-bold tracking-wide text-[#2563eb] uppercase">
                    <Award className="size-4" />
                    Giải thưởng ({prizeRules.length})
                  </h5>
                  {prizeRules.length > 0 ? (
                    <div className="space-y-2">
                      {prizeRules.map((rule, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between rounded-lg border border-[#cbd5e1] bg-white px-3 py-2 shadow-sm"
                        >
                          <span className="font-medium text-[#334155]">{rule.categoryValue}</span>
                          <span className="ml-2 shrink-0 font-bold text-[#002b6b]">
                            {rule.convertedScore}đ{' '}
                            <span className="text-[10px] font-normal text-[#64748b]">
                              (×{weight} = {rule.convertedScore * weight}đ)
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="pl-1 text-xs text-[#94a3b8] italic">
                      Chưa có giải thưởng nào được cấu hình.
                    </p>
                  )}
                </div>

                {/* Cột Huy chương */}
                <div className="space-y-3">
                  <h5 className="flex items-center gap-1.5 border-b border-[#cbd5e1]/45 pb-1.5 text-xs font-bold tracking-wide text-[#d97706] uppercase">
                    <Medal className="size-4" />
                    Huy chương ({medalRules.length})
                  </h5>
                  {medalRules.length > 0 ? (
                    <div className="space-y-2">
                      {medalRules.map((rule, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between rounded-lg border border-[#cbd5e1] bg-white px-3 py-2 shadow-sm"
                        >
                          <span className="font-medium text-[#334155]">{rule.categoryValue}</span>
                          <span className="ml-2 shrink-0 font-bold text-[#002b6b]">
                            {rule.convertedScore}đ{' '}
                            <span className="text-[10px] font-normal text-[#64748b]">
                              (×{weight} = {rule.convertedScore * weight}đ)
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="pl-1 text-xs text-[#94a3b8] italic">
                      Chưa có huy chương nào được cấu hình.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p className="mt-2 text-xs text-[#64748b]">
                Chưa có giải thưởng nào được nhập điểm quy đổi cho {currentLevel.label}. Vui lòng
                điền điểm số cho các hạng mục ở trên.
              </p>
            )}
          </aside>
        );
      })()}
    </section>
  );
}

export { CompetitionAwardConfiguration as CompetitionAwardEditor };
