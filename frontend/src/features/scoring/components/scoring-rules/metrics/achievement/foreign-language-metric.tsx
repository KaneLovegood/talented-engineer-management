import { useQuery } from '@tanstack/react-query';
import {
  Award,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Globe,
  Info,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { getLanguageCertificates } from '@/features/achievements/api/language-normalization.api';
import { LanguageConversionCalculatorModal } from '@/features/achievements/components/workspaces/language-certificate-workspace/components/language-conversion-calculator-modal';
import type { CriterionInput, ScoringRuleInput } from '@/features/scoring/types/scoring.types';

import { fieldClass, NumberInput, WeightField } from '../../shared/scoring-rule-fields';

const LANGUAGE_RULE_METRIC = 'LANGUAGE_CERTIFICATE_LEVEL';
const LANGUAGE_BONUS_METRIC = 'LANGUAGE_CERTIFICATE_BONUS';

const NUMERIC_SCORE_CERTIFICATE_IDS = new Set([
  'IELTS',
  'TOEIC_LR',
  'TOEIC_2K',
  'TOEFL_IBT',
  'TOEFL_ITP',
  'VSTEP',
]);

const TOEIC_4K_SCORE_FIELDS = [
  { key: 'listening', label: 'Nghe', maximum: 495 },
  { key: 'reading', label: 'Đọc', maximum: 495 },
  { key: 'speaking', label: 'Nói', maximum: 200 },
  { key: 'writing', label: 'Viết', maximum: 200 },
] as const;

type Toeic4kScoreKey = (typeof TOEIC_4K_SCORE_FIELDS)[number]['key'];
type Toeic4kScores = Partial<Record<Toeic4kScoreKey, number>>;

export function isNumericLanguageScoreCertificate(certTypeId: string): boolean {
  return NUMERIC_SCORE_CERTIFICATE_IDS.has(certTypeId);
}

export function parseToeic4kScores(value: string): Toeic4kScores {
  const values = value.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  return TOEIC_4K_SCORE_FIELDS.reduce<Toeic4kScores>((result, field, index) => {
    const score = values[index];
    if (Number.isFinite(score)) {
      result[field.key] = score;
    }
    return result;
  }, {});
}

export function formatToeic4kScores(scores: Toeic4kScores): string {
  return TOEIC_4K_SCORE_FIELDS.map((field) =>
    `${field.label} ${scores[field.key] ?? ''}`.trim(),
  ).join(', ');
}

function languageScoreRequirementIssue(certTypeId: string, value: string): string | null {
  if (certTypeId === 'TOEIC_4K') {
    const scores = parseToeic4kScores(value);
    const isComplete = TOEIC_4K_SCORE_FIELDS.every((field) => {
      const score = scores[field.key];
      return Number.isFinite(score) && score! >= 0 && score! <= field.maximum;
    });
    return isComplete
      ? null
      : 'phải nhập đủ điểm Nghe, Đọc, Nói và Viết TOEIC trong giới hạn thang điểm';
  }

  return isNumericLanguageScoreCertificate(certTypeId) && !Number.isFinite(Number(value))
    ? 'phải là số'
    : null;
}

export interface CertificatePresetLevel {
  level: string; // e.g. "C1 (Bậc 5)"
  minScoreText: string; // e.g. "6.5" or "Nghe: 490, Đọc: 455..."
  defaultScore: number; // e.g. 10
}

export interface CertificateOption {
  id: string;
  label: string;
  description: string;
  presetLevels: CertificatePresetLevel[];
}

export const CERTIFICATE_OPTIONS: CertificateOption[] = [
  {
    id: 'IELTS',
    label: 'IELTS Academic',
    description: 'Hệ thống kiểm tra tiếng Anh quốc tế (Academic / General - Thang điểm 0 - 9.0)',
    presetLevels: [
      { level: 'C1 (Bậc 5)', minScoreText: '6.5', defaultScore: 10 },
      { level: 'B2 (Bậc 4)', minScoreText: '5.5', defaultScore: 8 },
      { level: 'B1 (Bậc 3)', minScoreText: '4.0', defaultScore: 5 },
    ],
  },
  {
    id: 'TOEIC_LR',
    label: 'TOEIC (Nghe & Đọc)',
    description: 'TOEIC Listening & Reading (Thang điểm 10 - 990)',
    presetLevels: [
      { level: 'C1 (Bậc 5)', minScoreText: '945', defaultScore: 10 },
      { level: 'B2 (Bậc 4)', minScoreText: '785', defaultScore: 8 },
      { level: 'B1 (Bậc 3)', minScoreText: '550', defaultScore: 5 },
    ],
  },
  {
    id: 'TOEIC_4K',
    label: 'TOEIC (4 kỹ năng)',
    description: 'TOEIC Listening, Reading, Speaking & Writing',
    presetLevels: [
      {
        level: 'C1 (Bậc 5)',
        minScoreText: 'Nghe 490, Đọc 455, Nói 180, Viết 180',
        defaultScore: 10,
      },
      {
        level: 'B2 (Bậc 4)',
        minScoreText: 'Nghe 400, Đọc 385, Nói 160, Viết 150',
        defaultScore: 8,
      },
      {
        level: 'B1 (Bậc 3)',
        minScoreText: 'Nghe 275, Đọc 275, Nói 120, Viết 120',
        defaultScore: 5,
      },
    ],
  },
  {
    id: 'TOEIC_2K',
    label: 'TOEIC (2 kỹ năng)',
    description: 'TOEIC Listening & Reading (Thang điểm 990)',
    presetLevels: [
      { level: 'C1 (Bậc 5)', minScoreText: '945', defaultScore: 10 },
      { level: 'B2 (Bậc 4)', minScoreText: '785', defaultScore: 8 },
      { level: 'B1 (Bậc 3)', minScoreText: '550', defaultScore: 5 },
    ],
  },
  {
    id: 'TOEFL_IBT',
    label: 'TOEFL iBT',
    description: 'Bài thi TOEFL Internet-based Test (Thang điểm 0 - 120)',
    presetLevels: [
      { level: 'C1 (Bậc 5)', minScoreText: '94', defaultScore: 10 },
      { level: 'B2 (Bậc 4)', minScoreText: '46', defaultScore: 8 },
      { level: 'B1 (Bậc 3)', minScoreText: '30', defaultScore: 5 },
    ],
  },
  {
    id: 'TOEFL_ITP',
    label: 'TOEFL ITP',
    description: 'Bài thi TOEFL Institutional Testing Program (Thang 310 - 677)',
    presetLevels: [
      { level: 'C1 (Bậc 5)', minScoreText: '627', defaultScore: 10 },
      { level: 'B2 (Bậc 4)', minScoreText: '543', defaultScore: 8 },
      { level: 'B1 (Bậc 3)', minScoreText: '450', defaultScore: 5 },
    ],
  },
  {
    id: 'VSTEP',
    label: 'VSTEP (Khung 6 Bậc VN)',
    description: 'Đánh giá năng lực ngoại ngữ theo Khung 6 bậc Việt Nam (Thang điểm 0 - 10)',
    presetLevels: [
      { level: 'C1 (Bậc 5)', minScoreText: '8.5', defaultScore: 10 },
      { level: 'B2 (Bậc 4)', minScoreText: '6.0', defaultScore: 8 },
      { level: 'B1 (Bậc 3)', minScoreText: '4.0', defaultScore: 5 },
    ],
  },
  {
    id: 'CAMBRIDGE',
    label: 'Cambridge Assessment English',
    description: 'Chứng chỉ Cambridge (KET, PET, FCE, CAE, CPE - Thang điểm 80 - 230)',
    presetLevels: [
      { level: 'C1 (Bậc 5)', minScoreText: 'C1 Advanced / CAE (180)', defaultScore: 10 },
      {
        level: 'B2 (Bậc 4)',
        minScoreText: 'B2 First / B2 Business Vantage (160)',
        defaultScore: 8,
      },
      { level: 'B1 (Bậc 3)', minScoreText: 'B1 Preliminary / B1 Business (140)', defaultScore: 5 },
    ],
  },
  {
    id: 'HSK',
    label: 'HSK (Tiếng Trung)',
    description: 'Kỳ thi Năng lực Hán ngữ (HSK Cấp 1 - 6)',
    presetLevels: [
      { level: 'C1 (Bậc 5)', minScoreText: 'HSK Cấp 5 (210 điểm)', defaultScore: 10 },
      { level: 'B2 (Bậc 4)', minScoreText: 'HSK Cấp 4 (195 điểm)', defaultScore: 8 },
      { level: 'B1 (Bậc 3)', minScoreText: 'HSK Cấp 3 (180 điểm)', defaultScore: 5 },
    ],
  },
  {
    id: 'JLPT',
    label: 'JLPT (Tiếng Nhật)',
    description: 'Kỳ thi Năng lực Nhật ngữ (Cấp độ N5 - N1)',
    presetLevels: [
      { level: 'C1 (Bậc 5)', minScoreText: 'N1 (100 điểm)', defaultScore: 10 },
      { level: 'B2 (Bậc 4)', minScoreText: 'N2 (90 điểm)', defaultScore: 8 },
      { level: 'B1 (Bậc 3)', minScoreText: 'N3 (95 điểm)', defaultScore: 5 },
    ],
  },
  {
    id: 'TOPIK',
    label: 'TOPIK (Tiếng Hàn)',
    description: 'Kỳ thi Năng lực tiếng Hàn (Cấp độ TOPIK I - II, Level 1 - 6)',
    presetLevels: [
      { level: 'C1 (Bậc 5)', minScoreText: 'TOPIK Level 5 (190 điểm)', defaultScore: 10 },
      { level: 'B2 (Bậc 4)', minScoreText: 'TOPIK Level 4 (150 điểm)', defaultScore: 8 },
      { level: 'B1 (Bậc 3)', minScoreText: 'TOPIK Level 3 (120 điểm)', defaultScore: 5 },
    ],
  },
  {
    id: 'TORFL',
    label: 'TORFL / TRKI (Tiếng Nga)',
    description: 'Chứng chỉ tiếng Nga chuẩn quốc tế (TORFL-I, II, III, IV)',
    presetLevels: [
      { level: 'C1 (Bậc 5)', minScoreText: 'TORFL-III (C1)', defaultScore: 10 },
      { level: 'B2 (Bậc 4)', minScoreText: 'TORFL-II (B2)', defaultScore: 8 },
      { level: 'B1 (Bậc 3)', minScoreText: 'TORFL-I (B1)', defaultScore: 5 },
    ],
  },
  {
    id: 'DELF_DALF',
    label: 'DELF / DALF (Tiếng Pháp)',
    description: 'Văn bằng tiếng Pháp của Bộ Giáo dục Pháp (DELF A1-B2, DALF C1-C2)',
    presetLevels: [
      { level: 'C1 (Bậc 5)', minScoreText: 'DALF C1 (50 điểm)', defaultScore: 10 },
      { level: 'B2 (Bậc 4)', minScoreText: 'DELF B2 (50 điểm)', defaultScore: 8 },
      { level: 'B1 (Bậc 3)', minScoreText: 'DELF B1 (50 điểm)', defaultScore: 5 },
    ],
  },
  {
    id: 'CEFR_NNVN',
    label: 'Khung CEFR / Khung NNVN',
    description: 'Quy chuẩn khung tham chiếu Châu Âu (A2, B1, B2, C1, C2) hoặc 6 Bậc VN',
    presetLevels: [
      { level: 'C1 (Bậc 5)', minScoreText: 'Bậc 5 / C1', defaultScore: 10 },
      { level: 'B2 (Bậc 4)', minScoreText: 'Bậc 4 / B2', defaultScore: 8 },
      { level: 'B1 (Bậc 3)', minScoreText: 'Bậc 3 / B1', defaultScore: 5 },
    ],
  },
  {
    id: 'CUSTOM',
    label: 'Tự nhập loại chứng chỉ khác...',
    description: 'Tự định nghĩa loại chứng chỉ khác (Aptis, TEF, TestDaF...)',
    presetLevels: [],
  },
];

export interface LanguageRuleRowState {
  id: string;
  certTypeId: string;
  customCertName?: string;
  minScoreText: string;
  convertedScore: number;
  levelBadge?: string;
}

export interface LanguageBonusRowState extends LanguageRuleRowState {}

export function LanguageMinimumScoreField({
  ariaLabel,
  certTypeId,
  onChange,
  value,
}: {
  ariaLabel: string;
  certTypeId: string;
  onChange: (value: string) => void;
  value: string;
}) {
  if (certTypeId === 'TOEIC_4K') {
    const scores = parseToeic4kScores(value);
    return (
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        {TOEIC_4K_SCORE_FIELDS.map((field) => (
          <label
            key={field.key}
            className="flex h-10 overflow-hidden rounded-lg border border-[#c4c6d2] bg-white focus-within:border-[#002b6b] focus-within:ring-3 focus-within:ring-[#395ca5]/20"
          >
            <span className="flex w-14 items-center border-r border-[#d9dce5] bg-[#f7f8fb] px-2 text-[11px] font-semibold text-[#434651]">
              {field.label}
            </span>
            <input
              aria-label={`${ariaLabel}: ${field.label}`}
              type="number"
              min="0"
              max={field.maximum}
              step="1"
              inputMode="numeric"
              value={scores[field.key] ?? ''}
              onChange={(event) => {
                const nextScores = {
                  ...scores,
                  [field.key]: event.target.value === '' ? undefined : Number(event.target.value),
                };
                onChange(formatToeic4kScores(nextScores));
              }}
              className="min-w-0 flex-1 bg-white px-2 text-sm outline-none"
            />
            <span className="flex items-center border-l border-[#d9dce5] bg-[#f7f8fb] px-2 text-[11px] font-semibold text-[#434651]">
              /{field.maximum}
            </span>
          </label>
        ))}
      </div>
    );
  }

  if (isNumericLanguageScoreCertificate(certTypeId)) {
    return (
      <input
        aria-label={ariaLabel}
        type="number"
        min="0"
        step="any"
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Nhập điểm"
        className={fieldClass}
      />
    );
  }

  return (
    <input
      aria-label={ariaLabel}
      type="text"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder="Ví dụ: Bậc 5 / C1"
      className={fieldClass}
    />
  );
}

export const LANGUAGE_BONUS_PRESETS: Array<Omit<LanguageBonusRowState, 'id'>> =
  CERTIFICATE_OPTIONS.flatMap((certificate) => {
    const b2Level = certificate.presetLevels.find((level) => level.level.startsWith('B2'));
    return b2Level
      ? [
          {
            certTypeId: certificate.id,
            minScoreText: b2Level.minScoreText,
            levelBadge: b2Level.level,
            convertedScore: 2,
          },
        ]
      : [];
  });

function bonusMilestoneKey(
  row: Pick<LanguageBonusRowState, 'certTypeId' | 'minScoreText' | 'levelBadge'>,
): string {
  return [row.certTypeId, row.minScoreText.trim(), row.levelBadge?.trim() ?? '']
    .map((part) => part.toLocaleUpperCase('vi'))
    .join('::');
}

type EncodedLanguageCondition = [
  certTypeId: string,
  customCertName: string,
  minScoreText: string,
  levelBadge: string,
];

function encodeLanguageCondition(row: LanguageRuleRowState): string {
  return JSON.stringify([
    row.certTypeId,
    row.customCertName?.trim() ?? '',
    row.minScoreText.trim(),
    row.levelBadge?.trim() ?? '',
  ] satisfies EncodedLanguageCondition);
}

export function decodeLanguageCondition(
  value?: string,
): Omit<LanguageRuleRowState, 'id' | 'convertedScore'> | null {
  try {
    const parsed: unknown = JSON.parse(value ?? '');
    if (
      Array.isArray(parsed) &&
      parsed.length === 4 &&
      parsed.every((item) => typeof item === 'string') &&
      Boolean(parsed[0])
    ) {
      const [certTypeId, customCertName, minScoreText, levelBadge] =
        parsed as EncodedLanguageCondition;
      return { certTypeId, customCertName, minScoreText, levelBadge };
    }
  } catch {
    // Rules created by the previous form are parsed by the legacy fallback below.
  }
  return null;
}

export function formatLanguageRuleCondition(value?: string): string {
  const condition = decodeLanguageCondition(value);
  if (!condition) {
    return value?.trim() || 'Chưa cấu hình';
  }

  const certificateName =
    condition.certTypeId === 'CUSTOM'
      ? condition.customCertName?.trim() || 'Chứng chỉ tự nhập'
      : (CERTIFICATE_OPTIONS.find((option) => option.id === condition.certTypeId)?.label ??
        condition.certTypeId);
  const level = condition.levelBadge?.trim() ? ` [${condition.levelBadge.trim()}]` : '';
  return `${certificateName}${level}: từ ${condition.minScoreText.trim()}`;
}

export function parseRulesToLanguageRows(rules: ScoringRuleInput[]): LanguageRuleRowState[] {
  const baseRules = rules.filter(
    (rule) =>
      rule.metricCode === LANGUAGE_RULE_METRIC || rule.metricCode === 'LANGUAGE_CERTIFICATE_SCORE',
  );
  if (baseRules.length === 0) {
    return [];
  }

  return baseRules.map((rule, idx) => {
    const rawVal = rule.categoryValue || '';
    const encodedCondition = decodeLanguageCondition(rawVal);
    if (encodedCondition) {
      return {
        id: `rule-${idx}-${Date.now()}`,
        ...encodedCondition,
        convertedScore: rule.convertedScore,
      };
    }

    let certTypeId = 'CUSTOM';
    let customCertName = '';
    let minScoreText = rawVal;
    let levelBadge = '';

    const matchedCert = CERTIFICATE_OPTIONS.find(
      (c) => c.id !== 'CUSTOM' && rawVal.toLowerCase().startsWith(c.label.toLowerCase()),
    );

    if (matchedCert) {
      certTypeId = matchedCert.id;
      const rest = rawVal.slice(matchedCert.label.length).trim();

      const badgeMatch = rest.match(/^\[(.*?)\]/);
      if (badgeMatch) {
        levelBadge = badgeMatch[1];
        const afterBadge = rest.slice(badgeMatch[0].length).trim();
        minScoreText = afterBadge.replace(/^:\s*(từ\s*)?/, '').trim();
      } else {
        minScoreText = rest.replace(/^:\s*(từ\s*)?/, '').trim();
      }
    } else {
      const colIdx = rawVal.indexOf(':');
      if (colIdx !== -1) {
        customCertName = rawVal.slice(0, colIdx).trim();
        minScoreText = rawVal
          .slice(colIdx + 1)
          .replace(/^(\s*từ\s*)?/, '')
          .trim();
      } else {
        customCertName = rawVal;
        minScoreText = '';
      }
    }

    return {
      id: `rule-${idx}-${Date.now()}`,
      certTypeId,
      customCertName,
      minScoreText,
      convertedScore: rule.convertedScore,
      levelBadge,
    };
  });
}

export function buildLanguageRulesFromRows(rows: LanguageRuleRowState[]): ScoringRuleInput[] {
  return rows.map((row) => ({
    // The condition is composite (certificate type + minimum score/recognized
    // level), so it must stay together instead of becoming an incomplete
    // NUMERIC_RANGE that loses the certificate discriminator.
    ruleType: 'CATEGORY_MATCH',
    metricCode: LANGUAGE_RULE_METRIC,
    categoryValue: encodeLanguageCondition(row),
    convertedScore: Number.isFinite(row.convertedScore) ? row.convertedScore : 0,
  }));
}

export function parseRulesToLanguageBonusRows(rules: ScoringRuleInput[]): LanguageBonusRowState[] {
  return rules
    .filter((rule) => rule.metricCode === LANGUAGE_BONUS_METRIC)
    .map((rule, idx) => {
      const decoded = decodeLanguageCondition(rule.categoryValue);
      if (decoded) {
        return {
          id: `bonus-${idx}-${Date.now()}`,
          ...decoded,
          convertedScore: rule.convertedScore,
        };
      }

      return {
        id: `bonus-${idx}-${Date.now()}`,
        certTypeId: 'CUSTOM',
        customCertName: '',
        minScoreText: rule.categoryValue ?? '',
        levelBadge: '',
        convertedScore: rule.convertedScore,
      };
    });
}

export function buildLanguageBonusRulesFromRows(rows: LanguageBonusRowState[]): ScoringRuleInput[] {
  return rows.map((row) => ({
    ruleType: 'CATEGORY_MATCH',
    metricCode: LANGUAGE_BONUS_METRIC,
    categoryValue: encodeLanguageCondition(row),
    convertedScore: Number.isFinite(row.convertedScore) ? row.convertedScore : 0,
  }));
}

export function withForeignLanguageConfig(
  value: CriterionInput,
  rows: LanguageRuleRowState[],
  bonusRows = parseRulesToLanguageBonusRows(value.rules),
): CriterionInput {
  const newRules = [
    ...buildLanguageRulesFromRows(rows),
    ...buildLanguageBonusRulesFromRows(bonusRows),
  ];
  const highestBaseScore = Math.max(
    0,
    ...rows.map((row) => (Number.isFinite(row.convertedScore) ? row.convertedScore : 0)),
  );
  // Bonus milestones are alternatives, not an implicitly cumulative ladder.
  // The highest configured bonus is therefore the maximum attainable addition.
  const highestBonusScore = Math.max(
    0,
    ...bonusRows.map((row) => (Number.isFinite(row.convertedScore) ? row.convertedScore : 0)),
  );
  const maxScore = highestBaseScore + highestBonusScore || 10;

  return {
    ...value,
    maxScore,
    fallbackScore: 0,
    gpaConfig: undefined,
    creditConfig: undefined,
    professionalTrainingConfig: undefined,
    rules: newRules,
  };
}

export function validateForeignLanguageConfig(value: CriterionInput): string[] {
  const issues: string[] = [];

  const langRules = value.rules.filter(
    (rule) =>
      rule.metricCode === LANGUAGE_RULE_METRIC || rule.metricCode === 'LANGUAGE_CERTIFICATE_SCORE',
  );
  const bonusRows = parseRulesToLanguageBonusRows(value.rules);

  if (langRules.length === 0) {
    issues.push('Vui lòng thêm ít nhất một quy tắc quy đổi chứng chỉ ngoại ngữ.');
  }

  const duplicateKeys = new Set<string>();
  parseRulesToLanguageRows(langRules).forEach((row, idx) => {
    const certificateName =
      row.certTypeId === 'CUSTOM'
        ? (row.customCertName?.trim() ?? '')
        : (CERTIFICATE_OPTIONS.find((option) => option.id === row.certTypeId)?.label ?? '');
    if (!certificateName || !row.minScoreText.trim()) {
      issues.push(`Vui lòng nhập tên chứng chỉ và mốc điểm cho Quy tắc ${idx + 1}.`);
    }
    if (row.certTypeId === 'TOEIC_4K') {
      const scores = parseToeic4kScores(row.minScoreText);
      const isComplete = TOEIC_4K_SCORE_FIELDS.every((field) => {
        const score = scores[field.key];
        return Number.isFinite(score) && score! >= 0 && score! <= field.maximum;
      });
      if (!isComplete) {
        issues.push(
          `Quy tắc ${idx + 1} phải nhập đủ điểm Nghe, Đọc, Nói và Viết TOEIC trong giới hạn thang điểm.`,
        );
      }
    } else if (
      isNumericLanguageScoreCertificate(row.certTypeId) &&
      !Number.isFinite(Number(row.minScoreText))
    ) {
      issues.push(`Mốc điểm của Quy tắc ${idx + 1} phải là số.`);
    }
    if (!Number.isFinite(row.convertedScore) || row.convertedScore < 0) {
      issues.push(
        `Điểm quy đổi cho "${certificateName || `Quy tắc ${idx + 1}`}" phải là số không âm.`,
      );
    }

    const duplicateKey = [
      certificateName.toLocaleUpperCase('vi'),
      row.minScoreText.trim().toLocaleUpperCase('vi'),
      row.levelBadge?.trim().toLocaleUpperCase('vi') ?? '',
    ].join('::');
    if (duplicateKey !== '::::' && duplicateKeys.has(duplicateKey)) {
      issues.push(`Quy tắc ${idx + 1} bị trùng loại chứng chỉ và mức đạt với một quy tắc đã có.`);
    }
    duplicateKeys.add(duplicateKey);
  });

  const bonusDuplicateKeys = new Set<string>();
  bonusRows.forEach((row, idx) => {
    const scoreRequirementIssue = languageScoreRequirementIssue(row.certTypeId, row.minScoreText);
    if (scoreRequirementIssue) {
      issues.push(`Mốc thưởng ${idx + 1} ${scoreRequirementIssue}.`);
    }
    const certificateName =
      row.certTypeId === 'CUSTOM'
        ? (row.customCertName?.trim() ?? '')
        : (CERTIFICATE_OPTIONS.find((option) => option.id === row.certTypeId)?.label ?? '');
    if (!certificateName || !row.minScoreText.trim()) {
      issues.push(`Vui lòng nhập tên chứng chỉ và mốc đạt cho Mốc thưởng ${idx + 1}.`);
    }
    if (!Number.isFinite(row.convertedScore) || row.convertedScore < 0) {
      issues.push(
        `Điểm thưởng thêm cho "${certificateName || `Mốc thưởng ${idx + 1}`}" phải là số không âm.`,
      );
    }

    const duplicateKey = [
      certificateName.toLocaleUpperCase('vi'),
      row.minScoreText.trim().toLocaleUpperCase('vi'),
      row.levelBadge?.trim().toLocaleUpperCase('vi') ?? '',
    ].join('::');
    if (duplicateKey !== '::::' && bonusDuplicateKeys.has(duplicateKey)) {
      issues.push(
        `Mốc thưởng ${idx + 1} bị trùng loại chứng chỉ và mốc đạt với một mốc thưởng đã có.`,
      );
    }
    bonusDuplicateKeys.add(duplicateKey);
  });

  return issues;
}

export function ForeignLanguageConfiguration({
  onChange,
  value,
}: {
  onChange: (value: CriterionInput) => void;
  value: CriterionInput;
}) {
  const [rows, setRows] = useState<LanguageRuleRowState[]>(() => {
    // Start empty by default instead of pre-populating mock configurations
    return parseRulesToLanguageRows(value.rules);
  });
  const [bonusRows, setBonusRows] = useState<LanguageBonusRowState[]>(() =>
    parseRulesToLanguageBonusRows(value.rules),
  );

  const [showReferenceTable, setShowReferenceTable] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);

  // Dynamically fetch all active certificates from the Language Normalization Tree
  const { data: dbCertificates = [] } = useQuery({
    queryKey: ['language-certificates-list'],
    queryFn: () => getLanguageCertificates(),
  });

  const allCertificateOptions = useMemo(() => {
    const map = new Map<string, CertificateOption>();
    CERTIFICATE_OPTIONS.forEach((opt) => map.set(opt.id, opt));

    dbCertificates.forEach((cert) => {
      if (!map.has(cert.code)) {
        map.set(cert.code, {
          id: cert.code,
          label: `${cert.name} (${cert.languageCode || 'NN'})`,
          description: cert.description || cert.issuer || 'Chứng chỉ ngoại ngữ trong hệ thống',
          presetLevels: [
            { level: 'C1 (Bậc 5)', minScoreText: 'C1', defaultScore: 10 },
            { level: 'B2 (Bậc 4)', minScoreText: 'B2', defaultScore: 8 },
            { level: 'B1 (Bậc 3)', minScoreText: 'B1', defaultScore: 5 },
          ],
        });
      }
    });

    return Array.from(map.values());
  }, [dbCertificates]);

  const updateRows = (nextRows: LanguageRuleRowState[]) => {
    setRows(nextRows);
    onChange(withForeignLanguageConfig(value, nextRows, bonusRows));
  };

  const updateBonusRows = (nextRows: LanguageBonusRowState[]) => {
    setBonusRows(nextRows);
    onChange(withForeignLanguageConfig(value, rows, nextRows));
  };

  const handleRowChange = (id: string, patch: Partial<LanguageRuleRowState>) => {
    const updated = rows.map((row) => {
      if (row.id !== id) {
        return row;
      }
      const next = { ...row, ...patch };

      if (patch.certTypeId && patch.certTypeId !== row.certTypeId) {
        const certOpt = allCertificateOptions.find((c) => c.id === patch.certTypeId);
        if (certOpt && certOpt.presetLevels.length > 0) {
          const firstPreset = certOpt.presetLevels[0];
          next.minScoreText = firstPreset.minScoreText;
          next.levelBadge = firstPreset.level;
          next.convertedScore = firstPreset.defaultScore;
        } else if (patch.certTypeId === 'CUSTOM') {
          next.minScoreText = '';
          next.levelBadge = '';
          next.convertedScore = 0;
          next.customCertName = '';
        }
      }
      return next;
    });
    updateRows(updated);
  };

  const handleAddRow = () => {
    const newRow: LanguageRuleRowState = {
      id: `rule-${Date.now()}`,
      certTypeId: 'IELTS',
      minScoreText: '5.5',
      convertedScore: 8,
      levelBadge: 'B2 (Bậc 4)',
    };
    updateRows([...rows, newRow]);
  };

  const handleRemoveRow = (id: string) => {
    updateRows(rows.filter((r) => r.id !== id));
  };

  const handleBonusRowChange = (id: string, patch: Partial<LanguageBonusRowState>) => {
    const updated = bonusRows.map((row) => {
      if (row.id !== id) {
        return row;
      }
      const next = { ...row, ...patch };

      if (patch.certTypeId && patch.certTypeId !== row.certTypeId) {
        const preset = LANGUAGE_BONUS_PRESETS.find(
          (candidate) => candidate.certTypeId === patch.certTypeId,
        );
        if (preset) {
          next.minScoreText = preset.minScoreText;
          next.levelBadge = preset.levelBadge;
          next.convertedScore = preset.convertedScore;
          next.customCertName = undefined;
        } else if (patch.certTypeId === 'CUSTOM') {
          next.minScoreText = '';
          next.levelBadge = '';
          next.convertedScore = 0;
          next.customCertName = '';
        }
      }
      return next;
    });
    updateBonusRows(updated);
  };

  const handleAddBonusRow = () => {
    const preset = LANGUAGE_BONUS_PRESETS[0];
    if (!preset) {
      return;
    }
    updateBonusRows([...bonusRows, { id: `bonus-${Date.now()}`, ...preset }]);
  };

  const handleApplyB2BonusGroup = () => {
    const configuredMilestones = new Set(bonusRows.map(bonusMilestoneKey));
    const missingPresets = LANGUAGE_BONUS_PRESETS.filter(
      (preset) => !configuredMilestones.has(bonusMilestoneKey(preset)),
    );

    if (missingPresets.length === 0) {
      return;
    }

    const timestamp = Date.now();
    updateBonusRows([
      ...bonusRows,
      ...missingPresets.map((preset, index) => ({
        id: `bonus-b2-${timestamp}-${index}`,
        ...preset,
      })),
    ]);
  };

  const handleRemoveBonusRow = (id: string) => {
    updateBonusRows(bonusRows.filter((row) => row.id !== id));
  };

  const handleApplyPresetGroup = () => {
    const presetRows: LanguageRuleRowState[] = [
      {
        id: `preset-1-${Date.now()}`,
        certTypeId: 'IELTS',
        minScoreText: '4.0',
        convertedScore: 10,
        levelBadge: 'B1 (Bậc 3)',
      },
      {
        id: `preset-2-${Date.now()}`,
        certTypeId: 'TOEIC_4K',
        minScoreText: 'Nghe 275, Đọc 275, Nói 120, Viết 120',
        convertedScore: 10,
        levelBadge: 'B1 (Bậc 3)',
      },
      {
        id: `preset-3-${Date.now()}`,
        certTypeId: 'TOEIC_LR',
        minScoreText: '550',
        convertedScore: 10,
        levelBadge: 'B1 (Bậc 3)',
      },
      {
        id: `preset-4-${Date.now()}`,
        certTypeId: 'TOEFL_IBT',
        minScoreText: '30',
        convertedScore: 10,
        levelBadge: 'B1 (Bậc 3)',
      },
      {
        id: `preset-5-${Date.now()}`,
        certTypeId: 'TOEFL_ITP',
        minScoreText: '450',
        convertedScore: 10,
        levelBadge: 'B1 (Bậc 3)',
      },
      {
        id: `preset-6-${Date.now()}`,
        certTypeId: 'VSTEP',
        minScoreText: '4.0',
        convertedScore: 10,
        levelBadge: 'B1 (Bậc 3)',
      },
      {
        id: `preset-7-${Date.now()}`,
        certTypeId: 'CAMBRIDGE',
        minScoreText: 'B1 Preliminary / B1 Business (140)',
        convertedScore: 10,
        levelBadge: 'B1 (Bậc 3)',
      },
      {
        id: `preset-8-${Date.now()}`,
        certTypeId: 'HSK',
        minScoreText: 'HSK Cấp 3 (180 điểm)',
        convertedScore: 10,
        levelBadge: 'B1 (Bậc 3)',
      },
      {
        id: `preset-9-${Date.now()}`,
        certTypeId: 'JLPT',
        minScoreText: 'N3 (95 điểm)',
        convertedScore: 10,
        levelBadge: 'B1 (Bậc 3)',
      },
      {
        id: `preset-10-${Date.now()}`,
        certTypeId: 'TOPIK',
        minScoreText: 'TOPIK Level 3 (120 điểm)',
        convertedScore: 10,
        levelBadge: 'B1 (Bậc 3)',
      },
      {
        id: `preset-11-${Date.now()}`,
        certTypeId: 'CEFR_NNVN',
        minScoreText: 'Bậc 3 / B1',
        convertedScore: 10,
        levelBadge: 'B1 (Bậc 3)',
      },
    ];
    updateRows(presetRows);
  };

  const handleApplyB2PresetGroup = () => {
    const presetRows: LanguageRuleRowState[] = [
      {
        id: `preset-b2-1-${Date.now()}`,
        certTypeId: 'IELTS',
        minScoreText: '5.5',
        convertedScore: 10,
        levelBadge: 'B2 (Bậc 4)',
      },
      {
        id: `preset-b2-2-${Date.now()}`,
        certTypeId: 'TOEIC_4K',
        minScoreText: 'Nghe 400, Đọc 385, Nói 160, Viết 150',
        convertedScore: 10,
        levelBadge: 'B2 (Bậc 4)',
      },
      {
        id: `preset-b2-3-${Date.now()}`,
        certTypeId: 'TOEIC_LR',
        minScoreText: '785',
        convertedScore: 10,
        levelBadge: 'B2 (Bậc 4)',
      },
      {
        id: `preset-b2-4-${Date.now()}`,
        certTypeId: 'TOEFL_IBT',
        minScoreText: '46',
        convertedScore: 10,
        levelBadge: 'B2 (Bậc 4)',
      },
      {
        id: `preset-b2-5-${Date.now()}`,
        certTypeId: 'TOEFL_ITP',
        minScoreText: '543',
        convertedScore: 10,
        levelBadge: 'B2 (Bậc 4)',
      },
      {
        id: `preset-b2-6-${Date.now()}`,
        certTypeId: 'VSTEP',
        minScoreText: '6.0',
        convertedScore: 10,
        levelBadge: 'B2 (Bậc 4)',
      },
      {
        id: `preset-b2-7-${Date.now()}`,
        certTypeId: 'CAMBRIDGE',
        minScoreText: 'B2 First / B2 Business Vantage (160)',
        convertedScore: 10,
        levelBadge: 'B2 (Bậc 4)',
      },
      {
        id: `preset-b2-8-${Date.now()}`,
        certTypeId: 'HSK',
        minScoreText: 'HSK Cấp 4 (195 điểm)',
        convertedScore: 10,
        levelBadge: 'B2 (Bậc 4)',
      },
      {
        id: `preset-b2-9-${Date.now()}`,
        certTypeId: 'JLPT',
        minScoreText: 'N2 (90 điểm)',
        convertedScore: 10,
        levelBadge: 'B2 (Bậc 4)',
      },
      {
        id: `preset-b2-10-${Date.now()}`,
        certTypeId: 'TOPIK',
        minScoreText: 'TOPIK Level 4 (150 điểm)',
        convertedScore: 10,
        levelBadge: 'B2 (Bậc 4)',
      },
      {
        id: `preset-b2-11-${Date.now()}`,
        certTypeId: 'CEFR_NNVN',
        minScoreText: 'Bậc 4 / B2',
        convertedScore: 10,
        levelBadge: 'B2 (Bậc 4)',
      },
    ];
    updateRows(presetRows);
  };

  const weight = Number.isFinite(value.weight) ? value.weight : 1;
  const configuredBonusMilestones = new Set(bonusRows.map(bonusMilestoneKey));
  const remainingB2BonusPresets = LANGUAGE_BONUS_PRESETS.filter(
    (preset) => !configuredBonusMilestones.has(bonusMilestoneKey(preset)),
  );

  return (
    <section
      aria-labelledby="foreign-language-config-title"
      className="border-t border-[#e0e3e6] pt-5"
    >
      <div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3
              id="foreign-language-config-title"
              className="flex items-center gap-2 text-base font-semibold text-[#002b6b]"
            >
              <Globe className="size-5 text-[#002b6b]" />
              2. Cấu hình quy đổi điểm Chứng chỉ Ngoại ngữ
            </h3>
            <p className="mt-1 text-[13px] text-[#62656f]">
              Chọn loại chứng chỉ hợp lệ từ danh sách hoặc tự nhập, thiết lập điểm tối thiểu và điểm
              quy đổi.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowReferenceTable(!showReferenceTable)}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg border border-[#3b82f6]/30 bg-[#eff6ff] px-3 py-1.5 text-xs font-semibold text-[#1d4ed8] shadow-sm transition-colors hover:bg-[#dbeafe] sm:self-auto"
          >
            <BookOpen className="size-3.5" />
            {showReferenceTable
              ? 'Ẩn bảng tham chiếu CEFR/NNVN'
              : 'Bảng tham chiếu quy đổi chứng chỉ'}
            {showReferenceTable ? (
              <ChevronUp className="size-3.5" />
            ) : (
              <ChevronDown className="size-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Embedded Visual Reference Table based on quy-doi-chung-chi-tieng-anh.png */}
      {showReferenceTable ? (
        <div className="animate-in fade-in slide-in-from-top-2 mt-4 overflow-hidden rounded-xl border border-[#bfdbfe] bg-[#f8fafc] p-4 shadow-sm duration-200">
          <div className="mb-3 flex items-center justify-between border-b border-[#e2e8f0] pb-2">
            <h4 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-[#002b6b] uppercase">
              <Info className="size-4 text-[#2563eb]" />
              Bảng tham chiếu quy đổi chứng chỉ tiếng Anh (Khung CEFR & NNVN)
            </h4>
            <span className="text-[11px] text-[#64748b]">Theo tài liệu quy chuẩn KSTN</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-[#002b6b] font-semibold text-white">
                  <th className="border border-[#1e40af] p-2">Khung CEFR</th>
                  <th className="border border-[#1e40af] p-2">Khung NNVN</th>
                  <th className="border border-[#1e40af] p-2">VSTEP</th>
                  <th className="border border-[#1e40af] p-2">TOEIC (4 kỹ năng)</th>
                  <th className="border border-[#1e40af] p-2">TOEFL ITP</th>
                  <th className="border border-[#1e40af] p-2">IELTS</th>
                  <th className="border border-[#1e40af] p-2">TOEFL iBT</th>
                  <th className="border border-[#1e40af] p-2">Cambridge Assessment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0] bg-white text-[#334155]">
                <tr className="hover:bg-[#f1f5f9]">
                  <td className="border p-2 font-bold text-[#002b6b]">C1</td>
                  <td className="border p-2 font-semibold">Bậc 5</td>
                  <td className="border p-2">8.5</td>
                  <td className="border p-2 text-[11px]">
                    Nghe: 490 | Đọc: 455
                    <br />
                    Nói: 180 | Viết: 180
                  </td>
                  <td className="border p-2 text-[#94a3b8]">—</td>
                  <td className="border p-2 font-bold text-[#2563eb]">6.5</td>
                  <td className="border p-2">94</td>
                  <td className="border p-2 text-[11px]">C1 Advanced / CAE (180)</td>
                </tr>
                <tr className="hover:bg-[#f1f5f9]">
                  <td className="border p-2 font-bold text-[#002b6b]">B2</td>
                  <td className="border p-2 font-semibold">Bậc 4</td>
                  <td className="border p-2">6.0</td>
                  <td className="border p-2 text-[11px]">
                    Nghe: 400 | Đọc: 385
                    <br />
                    Nói: 160 | Viết: 150
                  </td>
                  <td className="border p-2 text-[#94a3b8]">—</td>
                  <td className="border p-2 font-bold text-[#2563eb]">5.5</td>
                  <td className="border p-2">46</td>
                  <td className="border p-2 text-[11px]">B2 First / B2 Business Vantage (160)</td>
                </tr>
                <tr className="hover:bg-[#f1f5f9]">
                  <td className="border p-2 font-bold text-[#002b6b]">B1</td>
                  <td className="border p-2 font-semibold">Bậc 3</td>
                  <td className="border p-2">4.0</td>
                  <td className="border p-2 text-[11px]">
                    Nghe: 275 | Đọc: 275
                    <br />
                    Nói: 120 | Viết: 120
                  </td>
                  <td className="border p-2">450</td>
                  <td className="border p-2 font-bold text-[#2563eb]">4.0</td>
                  <td className="border p-2">30</td>
                  <td className="border p-2 text-[11px]">B1 Preliminary / B1 Business (140)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* Main Configuration Card */}
      <div className="mt-4 rounded-xl border border-[#d5d8df] bg-[#f8fafc] p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-4 border-b border-[#e2e8f0] pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Award className="size-5 text-[#2563eb]" />
            <h4 className="text-sm font-semibold text-[#002b6b]">
              Danh sách quy tắc chứng chỉ quy đổi
            </h4>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCalculator(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#002b6b]/30 bg-[#edf3ff] px-3 py-1.5 text-xs font-bold text-[#002b6b] shadow-xs transition-colors hover:bg-[#002b6b] hover:text-white"
            >
              <Calculator className="size-3.5" />
              Máy tính quy đổi điểm
            </button>
            <button
              type="button"
              onClick={handleApplyPresetGroup}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#cbd5e1] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] shadow-xs transition-colors hover:bg-[#f1f5f9]"
            >
              <Sparkles className="size-3.5 text-amber-500" />
              Nạp chuẩn B1 (10đ)
            </button>
            <button
              type="button"
              onClick={handleApplyB2PresetGroup}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#cbd5e1] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] shadow-xs transition-colors hover:bg-[#f1f5f9]"
            >
              <Sparkles className="size-3.5 text-indigo-500" />
              Nạp chuẩn B2 (10đ)
            </button>
            <button
              type="button"
              onClick={handleAddRow}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#002b6b] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1a428a]"
            >
              <Plus className="size-3.5" />
              Thêm quy tắc
            </button>
          </div>
        </div>

        {/* Rules Table / Card list */}
        {rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#cbd5e1] bg-white px-4 py-10 text-center">
            <Globe className="mb-2 size-10 animate-pulse text-[#94a3b8]" />
            <p className="text-sm font-semibold text-[#64748b]">
              Chưa có quy tắc chứng chỉ nào được cấu hình
            </p>
            <p className="mt-1 mb-4 text-xs text-[#94a3b8]">
              Vui lòng nạp nhanh bộ mẫu tiêu chuẩn hoặc tự tạo quy tắc quy đổi mới.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setShowCalculator(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#002b6b]/30 bg-[#edf3ff] px-3.5 py-2 text-xs font-bold text-[#002b6b] shadow-xs transition-colors hover:bg-[#002b6b] hover:text-white"
              >
                <Calculator className="size-3.5" />
                Máy tính quy đổi điểm
              </button>
              <button
                type="button"
                onClick={handleApplyPresetGroup}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#cbd5e1] bg-white px-3.5 py-2 text-xs font-semibold text-[#334155] shadow-xs transition-colors hover:bg-[#f1f5f9]"
              >
                <Sparkles className="size-3.5 text-amber-500" />
                Nạp chuẩn B1 (10đ)
              </button>
              <button
                type="button"
                onClick={handleApplyB2PresetGroup}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#cbd5e1] bg-white px-3.5 py-2 text-xs font-semibold text-[#334155] shadow-xs transition-colors hover:bg-[#f1f5f9]"
              >
                <Sparkles className="size-3.5 text-indigo-500" />
                Nạp chuẩn B2 (10đ)
              </button>
              <button
                type="button"
                onClick={handleAddRow}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#002b6b] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1a428a]"
              >
                <Plus className="size-3.5" />
                Thêm quy tắc mới
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {rows.map((row, index) => {
              const certOpt = allCertificateOptions.find((c) => c.id === row.certTypeId);
              const presets = certOpt?.presetLevels || [];

              return (
                <div
                  key={row.id}
                  className="rounded-xl border border-[#cbd5e1] bg-white p-4 shadow-sm transition-all hover:border-[#94a3b8] hover:shadow-md"
                >
                  <div className="mb-4 flex items-center justify-between border-b border-[#f1f5f9] pb-3">
                    <div className="flex items-center gap-2">
                      <span className="flex size-6 items-center justify-center rounded-full bg-[#002b6b] text-[11px] font-bold text-white shadow-sm">
                        {index + 1}
                      </span>
                      <span className="text-xs font-bold tracking-wider text-[#1e293b] uppercase">
                        Quy tắc {index + 1}
                      </span>
                      {row.levelBadge ? (
                        <span className="rounded border border-[#bfdbfe] bg-[#eff6ff] px-2 py-0.5 text-[10px] font-semibold text-[#1d4ed8]">
                          Mức đạt: {row.levelBadge}
                        </span>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(row.id)}
                      className="rounded-lg p-1.5 text-[#dc2626] transition-colors hover:bg-red-50 hover:text-[#b91c1c]"
                      title="Xóa quy tắc này"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>

                  <div className="grid gap-5 md:grid-cols-12">
                    {/* Certificate Dropdown */}
                    <div className="space-y-2 md:col-span-4">
                      <label className="block text-[11px] font-bold tracking-wider text-[#475569] uppercase">
                        Loại chứng chỉ
                      </label>
                      <div className="relative">
                        <select
                          value={row.certTypeId}
                          onChange={(e) => handleRowChange(row.id, { certTypeId: e.target.value })}
                          className={`${fieldClass} appearance-none pr-8 font-medium text-[#0f172a]`}
                        >
                          {allCertificateOptions.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2.5 text-[#64748b]">
                          <ChevronDown className="size-4" />
                        </div>
                      </div>
                      {row.certTypeId === 'CUSTOM' ? (
                        <div className="animate-in fade-in mt-2 duration-100">
                          <input
                            type="text"
                            value={row.customCertName || ''}
                            onChange={(e) =>
                              handleRowChange(row.id, { customCertName: e.target.value })
                            }
                            placeholder="Nhập tên chứng chỉ (VD: Aptis, JLPT, HSK...)"
                            className={fieldClass}
                          />
                        </div>
                      ) : certOpt ? (
                        <p className="text-[11px] leading-relaxed text-[#64748b] italic">
                          {certOpt.description}
                        </p>
                      ) : null}
                    </div>

                    {/* Minimum Score Required with Grid Presets */}
                    <div className="space-y-2 md:col-span-5">
                      <label className="block text-[11px] font-bold tracking-wider text-[#475569] uppercase">
                        Yêu cầu điểm tối thiểu / Mức đạt
                      </label>
                      <LanguageMinimumScoreField
                        ariaLabel={`Yêu cầu tối thiểu Quy tắc ${index + 1}`}
                        certTypeId={row.certTypeId}
                        value={row.minScoreText}
                        onChange={(minScoreText) =>
                          handleRowChange(row.id, { minScoreText, levelBadge: '' })
                        }
                      />

                      {/* Clean 2x2 Grid suggestion pills to solve messiness */}
                      {presets.length > 0 ? (
                        <div className="space-y-1.5 pt-1">
                          <span className="block text-[10px] font-bold tracking-wider text-[#94a3b8] uppercase">
                            Chọn nhanh mốc gợi ý chuẩn:
                          </span>
                          <div className="grid grid-cols-3 gap-1.5">
                            {presets.map((preset) => {
                              const isSelected =
                                row.minScoreText === preset.minScoreText &&
                                row.levelBadge === preset.level;
                              return (
                                <button
                                  key={preset.level}
                                  type="button"
                                  onClick={() =>
                                    handleRowChange(row.id, {
                                      minScoreText: preset.minScoreText,
                                      levelBadge: preset.level,
                                      convertedScore: preset.defaultScore,
                                    })
                                  }
                                  className={`flex flex-col items-start rounded-lg border p-2 text-left transition-all ${
                                    isSelected
                                      ? 'border-[#2563eb] bg-[#eff6ff] text-[#1e40af] ring-1 ring-[#2563eb]'
                                      : 'border-[#cbd5e1] bg-[#f8fafc] text-[#334155] hover:border-[#94a3b8] hover:bg-[#f1f5f9]'
                                  }`}
                                >
                                  <span className="text-[10px] font-bold text-[#002b6b]">
                                    {preset.level}
                                  </span>
                                  <span
                                    className="mt-0.5 w-full truncate text-[11px] leading-4 font-medium text-[#475569]"
                                    title={preset.minScoreText}
                                  >
                                    {preset.minScoreText}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}
                    </div>

                    {/* Converted Score */}
                    <div className="space-y-2 md:col-span-3">
                      <label className="block text-[11px] font-bold tracking-wider text-[#475569] uppercase">
                        Điểm quy đổi
                      </label>
                      <NumberInput
                        value={row.convertedScore}
                        onChange={(score) => handleRowChange(row.id, { convertedScore: score })}
                        placeholder="Điểm (VD: 10)"
                      />
                      {/* {Number.isFinite(row.convertedScore) ? (
                        <div className="rounded-lg bg-[#f0f9ff] border border-[#e0f2fe] p-2 text-center mt-2">
                          <span className="block text-[10px] font-medium text-[#0369a1] uppercase tracking-wider">Sau trọng số</span>
                          <strong className="text-sm font-black text-[#0369a1] block mt-0.5">
                            {(row.convertedScore * weight).toFixed(2)}đ
                          </strong>
                        </div>
                      ) : null} */}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Add row button at the bottom of the list */}
            <div className="flex items-center justify-between border-t border-[#e2e8f0] pt-3">
              <button
                type="button"
                onClick={handleAddRow}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#002b6b] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#1a428a]"
              >
                <Plus className="size-4" />
                Thêm loại chứng chỉ quy đổi
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-5 rounded-xl border border-[#c7d2fe] bg-[#f8faff] p-4 sm:p-5">
        <div className="flex flex-col gap-3 border-b border-[#dbe4ff] pb-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h4 className="flex items-center gap-2 text-sm font-semibold text-[#002b6b]">
              <Sparkles className="size-4 text-[#4f46e5]" />
              3. Cấu hình điểm thưởng thêm (Khi đạt mốc điểm/trình độ cao)
            </h4>
            <p className="mt-1 text-xs leading-5 text-[#52617f]">
              Mỗi mốc là một khoản thưởng độc lập. Hệ thống dùng mốc thưởng cao nhất phù hợp để tính
              điểm tối đa của tiêu chí.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              onClick={handleApplyB2BonusGroup}
              disabled={remainingB2BonusPresets.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#4f46e5] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#4338ca] disabled:cursor-not-allowed disabled:bg-[#a5b4fc]"
            >
              <Sparkles className="size-3.5" />
              {remainingB2BonusPresets.length === 0
                ? 'Đã nạp bộ B2+'
                : `Nạp nhanh B2+ (${remainingB2BonusPresets.length} mốc)`}
            </button>
            <button
              type="button"
              onClick={handleAddBonusRow}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#4338ca] bg-white px-3 py-1.5 text-xs font-semibold text-[#3730a3] shadow-sm transition-colors hover:bg-[#eef2ff]"
            >
              <Plus className="size-3.5" />
              Thêm mốc thưởng
            </button>
          </div>
        </div>

        {bonusRows.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-[#b8c4ed] bg-white/70 px-4 py-6 text-center text-xs text-[#64748b]">
            Chưa có mốc thưởng thêm. Bạn có thể thêm một mốc thủ công hoặc dùng gợi ý phía trên.
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {bonusRows.map((row, index) => (
              <div
                key={row.id}
                className="rounded-lg border border-[#d8def4] bg-white p-3.5 shadow-sm"
              >
                <div className="mb-3 flex items-center justify-between border-b border-[#eef0fa] pb-2">
                  <div className="flex items-center gap-2">
                    <span className="grid size-5 place-items-center rounded-full bg-[#4f46e5] text-[10px] font-bold text-white">
                      {index + 1}
                    </span>
                    <span className="text-[11px] font-bold tracking-wide text-[#3730a3] uppercase">
                      Mốc thưởng {index + 1}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label={`Xóa mốc thưởng ${index + 1}`}
                    onClick={() => handleRemoveBonusRow(row.id)}
                    className="rounded-md p-1 text-[#dc2626] transition-colors hover:bg-red-50"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>

                <div className="grid gap-3 md:grid-cols-12">
                  <div className="space-y-1.5 md:col-span-3">
                    <label className="block text-[11px] font-bold tracking-wider text-[#475569] uppercase">
                      Loại chứng chỉ
                    </label>
                    <select
                      value={row.certTypeId}
                      onChange={(event) =>
                        handleBonusRowChange(row.id, { certTypeId: event.target.value })
                      }
                      className={`${fieldClass} font-medium text-[#0f172a]`}
                    >
                      {allCertificateOptions.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    {row.certTypeId === 'CUSTOM' ? (
                      <input
                        type="text"
                        value={row.customCertName ?? ''}
                        onChange={(event) =>
                          handleBonusRowChange(row.id, { customCertName: event.target.value })
                        }
                        placeholder="Nhập tên chứng chỉ"
                        className={fieldClass}
                      />
                    ) : null}
                  </div>

                  <div className="space-y-1.5 md:col-span-5">
                    <label className="block text-[11px] font-bold tracking-wider text-[#475569] uppercase">
                      Mốc điểm/trình độ
                    </label>
                    <LanguageMinimumScoreField
                      ariaLabel={`Mốc thưởng ${index + 1}`}
                      certTypeId={row.certTypeId}
                      value={row.minScoreText}
                      onChange={(minScoreText) => handleBonusRowChange(row.id, { minScoreText })}
                    />
                  </div>

                  <div className="space-y-1.5 md:col-span-2">
                    <label className="block text-[11px] font-bold tracking-wider text-[#475569] uppercase">
                      Mức đạt
                    </label>
                    <input
                      type="text"
                      value={row.levelBadge ?? ''}
                      onChange={(event) =>
                        handleBonusRowChange(row.id, { levelBadge: event.target.value })
                      }
                      placeholder="Ví dụ: C2 (Bậc 6)"
                      className={fieldClass}
                    />
                  </div>

                  <div className="space-y-1.5 md:col-span-2">
                    <label className="block text-[11px] font-bold tracking-wider text-[#475569] uppercase">
                      Điểm thưởng
                    </label>
                    <NumberInput
                      value={row.convertedScore}
                      onChange={(score) => handleBonusRowChange(row.id, { convertedScore: score })}
                      placeholder="Ví dụ: 2"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <WeightField
          value={value.weight}
          onChange={(weightValue) => onChange({ ...value, weight: weightValue })}
        />
      </div>

      {/* Summary Box */}
      {(() => {
        const highestBaseScore = Math.max(
          0,
          ...rows.map((row) => (Number.isFinite(row.convertedScore) ? row.convertedScore : 0)),
        );
        const highestBonusScore = Math.max(
          0,
          ...bonusRows.map((row) => (Number.isFinite(row.convertedScore) ? row.convertedScore : 0)),
        );
        return (
          <aside
            aria-live="polite"
            className="mt-5 rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-4"
          >
            <h4 className="flex items-center gap-2 text-sm font-semibold text-[#002b6b]">
              <CheckCircle2 className="size-4 text-[#002b6b]" />
              Tóm tắt quy tắc đã cấu hình ({rows.length} loại chứng chỉ / mức điểm)
            </h4>

            <p className="mt-2 text-xs text-[#334155]">
              Điểm tối đa: <strong className="text-[#002b6b]">{highestBaseScore}đ</strong> cơ bản +{' '}
              <strong className="text-[#4f46e5]">{highestBonusScore}đ</strong> thưởng cao nhất ={' '}
              <strong className="text-[#002b6b]">{highestBaseScore + highestBonusScore}đ</strong>.
            </p>

            {rows.length > 0 ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {rows.map((row, idx) => {
                  const certOpt = allCertificateOptions.find((c) => c.id === row.certTypeId);
                  const certName =
                    row.certTypeId === 'CUSTOM'
                      ? row.customCertName || 'Chứng chỉ tự nhập'
                      : certOpt?.label || 'Chứng chỉ';
                  const scoreFinal = Number.isFinite(row.convertedScore)
                    ? row.convertedScore * weight
                    : 0;

                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-lg border border-[#cbd5e1] bg-white px-3.5 py-2 text-xs shadow-sm"
                    >
                      <div className="flex flex-col">
                        <span className="font-semibold text-[#1e293b]">
                          {certName} {row.levelBadge ? `[${row.levelBadge}]` : ''}
                        </span>
                        <span className="text-[11px] text-[#64748b]">
                          Yêu cầu: {row.minScoreText || 'Không quy định'}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="block font-bold text-[#002b6b]">
                          {row.convertedScore}đ
                        </span>
                        <span className="text-[10px] text-[#64748b]">
                          (×{weight} = {scoreFinal}đ)
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-2 text-xs text-[#64748b]">
                Chưa có quy tắc nào được cấu hình. Vui lòng bấm &quot;Thêm loại chứng chỉ quy
                đổi&quot;.
              </p>
            )}

            {bonusRows.length > 0 ? (
              <div className="mt-4 border-t border-[#d9e2ff] pt-3">
                <p className="text-xs font-semibold text-[#3730a3]">Mốc thưởng thêm</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {bonusRows.map((row, idx) => {
                    const certOpt = allCertificateOptions.find(
                      (option) => option.id === row.certTypeId,
                    );
                    const certName =
                      row.certTypeId === 'CUSTOM'
                        ? row.customCertName || 'Chứng chỉ tự nhập'
                        : certOpt?.label || 'Chứng chỉ';
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-lg border border-[#d8def4] bg-white px-3.5 py-2 text-xs shadow-sm"
                      >
                        <div>
                          <p className="font-semibold text-[#1e293b]">
                            {certName} {row.levelBadge ? `[${row.levelBadge}]` : ''}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#64748b]">
                            Đạt từ: {row.minScoreText || 'Không quy định'}
                          </p>
                        </div>
                        <strong className="text-[#4f46e5]">+{row.convertedScore}đ</strong>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </aside>
        );
      })()}

      {showCalculator && (
        <LanguageConversionCalculatorModal
          isOpen={showCalculator}
          onClose={() => setShowCalculator(false)}
        />
      )}
    </section>
  );
}

export { ForeignLanguageConfiguration as ForeignLanguageEditor };
