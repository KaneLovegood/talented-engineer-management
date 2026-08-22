import 'reflect-metadata';

import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { CompleteExtractionJobDto } from './extraction-job.dto';

function completionPayload(ocrText: string) {
  return {
    candidates: [],
    classificationResult: 'UNKNOWN',
    fields: [],
    finalStatus: 'NEEDS_REVIEW',
    leaseToken: '123e4567-e89b-42d3-a456-426614174000',
    ocrOutput: {
      pages: [
        {
          averageConfidence: 0.91,
          discardedLineCount: 2,
          page: 1,
          text: ocrText,
          truncated: false,
        },
      ],
      truncated: false,
    },
    pipelineVersion: '4.1.0',
    warnings: [],
    workerId: 'worker-1',
  };
}

describe('CompleteExtractionJobDto OCR output', () => {
  it('accepts bounded page-level OCR text', async () => {
    const dto = plainToInstance(CompleteExtractionJobDto, completionPayload('OCR text'));

    await expect(validate(dto)).resolves.toEqual([]);
  });

  it('rejects OCR page text above the response limit', async () => {
    const dto = plainToInstance(CompleteExtractionJobDto, completionPayload('x'.repeat(20_001)));

    const errors = await validate(dto);

    expect(JSON.stringify(errors)).toContain('ocrOutput');
  });
});
