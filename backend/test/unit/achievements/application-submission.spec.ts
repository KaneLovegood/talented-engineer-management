import { fingerprintAchievementLine } from '../../../src/achievements/application-submission';

describe('fingerprintAchievementLine', () => {
  const base = {
    attributes: { gradePointAverage: 3.6, semester: 'HK1' },
    criterionCode: 'gpa',
    files: [{ checksum: 'abc', fileId: 'file-1' }],
    level: 'Giỏi',
    numericValue: 3.6,
    textValue: null,
  };

  it('changes the hash when content or files change', () => {
    const original = fingerprintAchievementLine(base);
    expect(fingerprintAchievementLine({ ...base, numericValue: 3.7 })).not.toBe(original);
    expect(
      fingerprintAchievementLine({ ...base, files: [{ checksum: 'other', fileId: 'file-1' }] }),
    ).not.toBe(original);
    expect(
      fingerprintAchievementLine({ ...base, files: [{ checksum: 'abc', fileId: 'file-2' }] }),
    ).not.toBe(original);
  });

  it('ignores file order and temporary urls', () => {
    const original = fingerprintAchievementLine(base);
    const reordered = fingerprintAchievementLine({
      ...base,
      files: [
        { checksum: 'def', fileId: 'file-2' },
        { checksum: 'abc', fileId: 'file-1' },
      ],
    });
    expect(
      fingerprintAchievementLine({
        ...base,
        files: [
          { checksum: 'abc', fileId: 'file-1' },
          { checksum: 'def', fileId: 'file-2' },
        ],
      }),
    ).toBe(reordered);
    expect(
      fingerprintAchievementLine({
        ...base,
        files: [{ checksum: 'abc', fileId: 'file-1', url: '/api/tmp/signed' }],
      }),
    ).toBe(original);
  });

  it('ignores review state and timestamps', () => {
    const original = fingerprintAchievementLine(base);
    expect(
      fingerprintAchievementLine({
        ...base,
        attributes: {
          ...base.attributes,
          reviewStatus: 'APPROVED',
          reviewerComment: 'ok',
          updatedAt: new Date().toISOString(),
        },
      }),
    ).toBe(original);
  });

  it('detects same source with different files as a change', () => {
    expect(
      fingerprintAchievementLine({ ...base, files: [{ checksum: 'abc', fileId: 'file-1' }] }),
    ).not.toBe(fingerprintAchievementLine({ ...base, files: [] }));
  });
});
