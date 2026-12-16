import type { Model } from 'mongoose';

import { evaluateGroup } from '../../../src/scoring/criterion-scoring';
import { CriterionTemplateService } from '../../../src/scoring/criterion-template.service';
import type { CriterionTemplateDocument } from '../../../src/scoring/schemas/criterion-template.schema';
import type { CriterionTemplateResponse } from '../../../src/scoring/scoring.types';

describe('English certificate system template', () => {
  it('seeds editable CEFR rules with B2 as the minimum recognized level', async () => {
    const bulkWrite = jest.fn().mockResolvedValue({});
    const model = {
      db: { listCollections: jest.fn().mockResolvedValue([]) },
      bulkWrite,
    };
    await new CriterionTemplateService(
      model as unknown as Model<CriterionTemplateDocument>,
    ).onModuleInit();

    const operation = bulkWrite.mock.calls[0][0].find(
      (item: { updateOne: { filter: { code: string } } }) =>
        item.updateOne.filter.code === 'FOREIGN_LANGUAGE_CERTIFICATE',
    );
    const template = operation.updateOne.update.$set as CriterionTemplateResponse;
    expect(template.name).toBe('Chứng chỉ tiếng Anh');
    const group = template.scoring.groups[0];
    const evaluate = (type: string, score: number) =>
      evaluateGroup(group, template.inputSchema, {
        CERTIFICATE_TYPE: type,
        CERTIFICATE_SCORE: score,
      });

    for (const [type, belowB2, b2Min, b2Max, c1Min, c1Max, aboveMax] of [
      ['IELTS', 5, 5.5, 6.5, 7, 8, 9.5],
      ['TOEIC', 780, 785, 940, 945, 990, 995],
      ['TOEFL iBT', 71, 72, 94, 95, 120, 121],
      ['VSTEP', 3, 4, 4, 5, 5, 7],
    ] as const) {
      expect(evaluate(type, belowB2)).toMatchObject({ score: 0, disqualified: true });
      expect(evaluate(type, b2Min)).toMatchObject({ score: 1, disqualified: false });
      expect(evaluate(type, b2Max)).toMatchObject({ score: 1, disqualified: false });
      expect(evaluate(type, c1Min)).toMatchObject({ score: 1.5, disqualified: false });
      expect(evaluate(type, c1Max)).toMatchObject({ score: 1.5, disqualified: false });
      expect(evaluate(type, aboveMax)).toMatchObject({ score: 0, disqualified: true });
    }
    expect(evaluate('IELTS', 8.5)).toMatchObject({ score: 2, disqualified: false });
    expect(evaluate('IELTS', 9)).toMatchObject({ score: 2, disqualified: false });
    expect(evaluate('VSTEP', 6)).toMatchObject({ score: 2, disqualified: false });
    expect(evaluate('HSK', 6)).toMatchObject({ score: 0, disqualified: true });

    group.matrix![0].column.min = 5;
    expect(evaluate('IELTS', 5)).toMatchObject({ score: 1, disqualified: false });
  });
});
