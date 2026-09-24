import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { CriterionDto } from './dto/criterion.dto';
import { ScoringValidatorService } from './scoring-validator.service';

describe('CriterionDto with formLayout', () => {
  it('validates and preserves formLayout with sections and questions', () => {
    const rawPayload = {
      name: 'GPA & Phân loại sinh viên',
      description: 'Tiêu chí đánh giá học tập kết hợp',
      maxScore: 10,
      fallbackScore: 0,
      inputDefinition: {
        fields: [
          { key: 'GPA', label: 'Điểm GPA', type: 'number' },
          {
            key: 'TRAINING_TYPE',
            label: 'Loại hình đào tạo',
            type: 'select',
            options: ['Chính quy', 'Online'],
          },
        ],
      },
      scoring: {
        groups: [
          {
            id: 'gpa_linear',
            method: 'LINEAR',
            fieldKey: 'GPA',
            linear: {
              threshold: 3.2,
              baseScore: 5,
              unitSize: 0.1,
              pointsPerUnit: 0.5,
              cap: 10,
            },
          },
          {
            id: 'training_tiers',
            method: 'TIERS',
            fieldKey: 'TRAINING_TYPE',
            tiers: [
              { optionValue: 'Chính quy', score: 5 },
              { optionValue: 'Online', score: 3 },
            ],
          },
        ],
      },
      formLayout: {
        version: 1,
        blocks: [
          { id: 'b1', type: 'SECTION', title: 'Thông tin kết quả học tập' },
          { id: 'b2', type: 'QUESTION', fieldKey: 'GPA', control: 'default' },
          { id: 'b3', type: 'TEXT', description: 'Chọn loại hình đào tạo chính khóa' },
          { id: 'b4', type: 'QUESTION', fieldKey: 'TRAINING_TYPE', control: 'radio' },
        ],
      },
    };

    const instance = plainToInstance(CriterionDto, rawPayload);
    const errors = validateSync(instance, { forbidNonWhitelisted: true, whitelist: true });

    expect(errors).toHaveLength(0);
    expect(instance.formLayout).toBeDefined();
    expect(instance.formLayout?.version).toBe(1);
    expect(instance.formLayout?.blocks).toHaveLength(4);
    expect(instance.formLayout?.blocks[0].type).toBe('SECTION');
    expect(instance.formLayout?.blocks[1]).toMatchObject({
      type: 'QUESTION',
      fieldKey: 'GPA',
    });

    // Scoring engine validation is unaffected by presentation layout
    const validator = new ScoringValidatorService();
    const issues = validator.findIssues(instance);
    expect(issues).toHaveLength(0);
  });

  it('allows criterion without formLayout (legacy backward compatibility)', () => {
    const rawPayload = {
      name: 'Tiêu chí cũ không có layout',
      description: 'Legacy criterion',
      maxScore: 10,
      fallbackScore: 0,
      inputDefinition: {
        fields: [{ key: 'GPA', label: 'Điểm GPA', type: 'number' }],
      },
      scoring: {
        groups: [
          {
            id: 'gpa_tiers',
            method: 'TIERS',
            fieldKey: 'GPA',
            tiers: [{ min: 3, max: 4, minInclusive: true, maxInclusive: true, score: 10 }],
          },
        ],
      },
      formLayout: null,
    };

    const instance = plainToInstance(CriterionDto, rawPayload);
    const errors = validateSync(instance, { forbidNonWhitelisted: true, whitelist: true });

    expect(errors).toHaveLength(0);
    expect(instance.formLayout).toBeNull();

    const validator = new ScoringValidatorService();
    expect(validator.findIssues(instance)).toHaveLength(0);
  });
});
