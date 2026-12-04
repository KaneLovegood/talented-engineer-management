import { describe, expect, it } from 'vitest';

import type { ProgramSummary } from '@/features/programs/types/programs.types';

import {
  getAcademicAffairsActionMeta,
  sortProgramsWithPendingPriority,
} from './academic-affairs-reminder';

function makeProgram(
  id: string,
  name: string,
  pendingStatus?:
    | 'SUBMITTED_TO_ACADEMIC_AFFAIRS'
    | 'WAITING_ACADEMIC_AFFAIRS_RETURN'
    | 'SUBMITTED_TO_RECTOR',
): ProgramSummary {
  return {
    code: id.toUpperCase(),
    createdAt: '2026-01-01T00:00:00.000Z',
    description: '',
    entryCohortCode: 'K18',
    entryYear: 2022,
    facultyCode: 'FIT',
    facultyName: 'Khoa CNTT',
    id,
    majorCode: 'SE',
    majorName: 'Kỹ thuật phần mềm',
    name,
    pendingAcademicAffairsAction: pendingStatus
      ? { cycleId: `cycle-${id}`, cycleName: 'Đợt 1', status: pendingStatus }
      : null,
    status: 'ACTIVE',
    talentedEngineerYear: 1,
  };
}

describe('academic-affairs-reminder helpers', () => {
  it('pins programs needing Academic Affairs action to the top while preserving column sort within groups', () => {
    const list = [
      makeProgram('a', 'An toàn thông tin'),
      makeProgram('c', 'Công nghệ thông tin', 'SUBMITTED_TO_ACADEMIC_AFFAIRS'),
      makeProgram('b', 'Big Data', 'WAITING_ACADEMIC_AFFAIRS_RETURN'),
      makeProgram('d', 'Điện tử viễn thông'),
    ];

    const prioritized = sortProgramsWithPendingPriority(list, 'name', 'asc', true);
    expect(prioritized.map((item) => item.id)).toEqual(['b', 'c', 'a', 'd']);

    const standard = sortProgramsWithPendingPriority(list, 'name', 'asc', false);
    expect(standard.map((item) => item.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('returns clear labels for both Academic Affairs pending action types', () => {
    expect(
      getAcademicAffairsActionMeta({
        cycleId: 'c1',
        cycleName: 'Đợt 1',
        status: 'SUBMITTED_TO_ACADEMIC_AFFAIRS',
      }).label,
    ).toBe('Cần trình Ban Giám hiệu');

    expect(
      getAcademicAffairsActionMeta({
        cycleId: 'c2',
        cycleName: 'Đợt 2',
        status: 'WAITING_ACADEMIC_AFFAIRS_RETURN',
      }).label,
    ).toBe('Cần trả kết quả');

    expect(
      getAcademicAffairsActionMeta({
        cycleId: 'c3',
        cycleName: 'Đợt 3',
        status: 'SUBMITTED_TO_RECTOR',
      }).label,
    ).toBe('Cần phê duyệt');
  });
});
