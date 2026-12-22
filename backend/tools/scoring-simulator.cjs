const path = require('node:path');
const readline = require('node:readline/promises');
const { stdin, stdout } = require('node:process');

require('ts-node').register({
  project: path.join(__dirname, '../tsconfig.json'),
  transpileOnly: true,
});

const { scoreCriterion } = require('../src/scoring/criterion-scoring.ts');

// These illustrative presets are independent of the database and active rule sets.
const presets = [
  {
    code: 'DEMO_CONDUCT',
    name: 'TIERS — Điểm rèn luyện',
    description: '[70,80): 0.5 điểm; [80,90): 1 điểm; [90,100]: 2 điểm.',
    maxScore: 2,
    weight: 1,
    inputSchema: [{ key: 'CONDUCT_SCORE', label: 'Điểm rèn luyện', type: 'number' }],
    prompts: [{ key: 'CONDUCT_SCORE', label: 'Điểm rèn luyện (0–100)', min: 0, max: 100 }],
    scoring: {
      groups: [
        {
          id: 'conduct',
          method: 'TIERS',
          fieldKey: 'CONDUCT_SCORE',
          tiers: [
            { min: 90, max: 100, score: 2 },
            { min: 80, max: 90, maxInclusive: false, score: 1 },
            { min: 70, max: 80, maxInclusive: false, score: 0.5 },
          ],
        },
      ],
    },
  },
  {
    code: 'DEMO_GPA',
    name: 'LINEAR — GPA có thưởng và trần điểm',
    description: 'Sàn 3.2; gốc 1 điểm; mỗi bước đủ 0.1 cộng 0.25; từ 3.6 thưởng 2; trần nhóm 4.',
    maxScore: 5,
    weight: 1.5,
    inputSchema: [{ key: 'GPA', label: 'GPA', type: 'number' }],
    prompts: [{ key: 'GPA', label: 'GPA (0–4)', min: 0, max: 4 }],
    scoring: {
      groups: [
        {
          id: 'gpa',
          method: 'LINEAR',
          fieldKey: 'GPA',
          linear: {
            threshold: 3.2,
            baseScore: 1,
            unitSize: 0.1,
            scorePerUnit: 0.25,
            bonusThreshold: 3.6,
            bonusScore: 2,
            cap: 4,
          },
        },
      ],
    },
  },
  {
    code: 'DEMO_AWARD',
    name: 'MATRIX — Cấp giải × Thứ hạng',
    description: 'Quốc gia/Nhất: 5; Quốc gia/Nhì: 3; Trường/Nhất: 2; Trường/Nhì: không khớp.',
    maxScore: 5,
    weight: 1,
    inputSchema: [
      {
        key: 'LEVEL',
        label: 'Cấp giải',
        type: 'select',
        options: ['Quốc gia', 'Trường'],
      },
      { key: 'RANK', label: 'Thứ hạng', type: 'select', options: ['Nhất', 'Nhì'] },
    ],
    prompts: [
      { key: 'LEVEL', label: 'Cấp giải', options: ['Quốc gia', 'Trường'] },
      { key: 'RANK', label: 'Thứ hạng', options: ['Nhất', 'Nhì'] },
    ],
    scoring: {
      groups: [
        {
          id: 'award',
          method: 'MATRIX',
          fieldKey: 'LEVEL',
          secondaryFieldKey: 'RANK',
          matrix: [
            { row: { optionValue: 'Quốc gia' }, column: { optionValue: 'Nhất' }, score: 5 },
            { row: { optionValue: 'Quốc gia' }, column: { optionValue: 'Nhì' }, score: 3 },
            { row: { optionValue: 'Trường' }, column: { optionValue: 'Nhất' }, score: 2 },
          ],
        },
      ],
    },
  },
];

async function readNumber(terminal, label, options = {}) {
  const { min = 0, max = Number.MAX_SAFE_INTEGER, integer = false, defaultValue } = options;
  const suffix = defaultValue === undefined ? '' : ` [Enter = ${defaultValue}]`;
  while (true) {
    const answer = (await terminal.question(`${label}${suffix}: `)).trim();
    if (answer === '' && defaultValue !== undefined) return defaultValue;
    const value = Number(answer.replace(',', '.'));
    if (
      answer !== '' &&
      Number.isFinite(value) &&
      value >= min &&
      value <= max &&
      (!integer || Number.isInteger(value))
    ) {
      return value;
    }
    console.log(`Nhập ${integer ? 'số nguyên' : 'số'} trong khoảng ${min} đến ${max}.`);
  }
}

async function readAttributes(terminal, preset) {
  const attributes = {};
  for (const prompt of preset.prompts) {
    if (prompt.options) {
      console.log(`\n${prompt.label}:`);
      prompt.options.forEach((option, index) => console.log(`  ${index + 1}. ${option}`));
      const choice = await readNumber(terminal, 'Chọn', {
        min: 1,
        max: prompt.options.length,
        integer: true,
      });
      attributes[prompt.key] = prompt.options[choice - 1];
    } else {
      attributes[prompt.key] = await readNumber(terminal, prompt.label, prompt);
    }
  }
  return attributes;
}

async function main() {
  const terminal = readline.createInterface({ input: stdin, output: stdout });
  try {
    console.log('NHẬP DỮ LIỆU VÀ TÍNH ĐIỂM THỬ');
    console.log('Dùng engine backend với cấu hình mẫu, không đọc/ghi database.');
    console.log('Có thể nhập số thập phân bằng dấu chấm hoặc dấu phẩy. Ctrl+C để thoát.');

    while (true) {
      console.log('\nChọn cách tính:');
      presets.forEach((preset, index) => console.log(`  ${index + 1}. ${preset.name}`));
      console.log('  0. Thoát');
      const choice = await readNumber(terminal, 'Chọn', {
        min: 0,
        max: presets.length,
        integer: true,
      });
      if (choice === 0) break;

      const preset = presets[choice - 1];
      console.log(`\n${preset.description}`);
      const attributes = await readAttributes(terminal, preset);
      const maxScore = await readNumber(terminal, 'Điểm trần của tiêu chí', {
        max: 10000,
        defaultValue: preset.maxScore,
      });
      const weight = await readNumber(terminal, 'Trọng số', {
        max: 100,
        defaultValue: preset.weight,
      });
      const disqualify = await readNumber(terminal, 'Không khớp: 0 = cho 0 điểm, 1 = loại', {
        max: 1,
        integer: true,
        defaultValue: 0,
      });
      const criterion = {
        _id: preset.code,
        code: preset.code,
        name: preset.name,
        inputSchema: preset.inputSchema,
        maxScore,
        weight,
        scoring: {
          groups: preset.scoring.groups.map((group) => ({
            ...group,
            disqualifyIfUnmatched: disqualify === 1,
          })),
        },
      };
      const result = scoreCriterion(criterion, [
        {
          sourceAchievementId: 'MINH_CHUNG_THU',
          achievementSnapshot: { attributes },
        },
      ]);

      console.log('\nDữ liệu vừa nhập:', attributes);
      console.table({
        'Điểm gốc sau chặn trần': result.rawScore,
        'Trọng số': result.weight,
        'Điểm cuối': result.score,
        'Trần tiêu chí sau trọng số': result.maxWeightedScore,
        'Bị loại': result.disqualified ? 'Có' : 'Không',
        'Mặc định 0 do không khớp': result.fellBack ? 'Có' : 'Không',
      });
      console.log('Chi tiết quy tắc:', JSON.stringify(result.details, null, 2));
    }
  } finally {
    terminal.close();
  }
}

main().catch((error) => {
  console.error('Không thể tiếp tục mô phỏng:', error.message);
  process.exitCode = 1;
});
