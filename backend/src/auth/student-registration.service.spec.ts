import { BadRequestException } from '@nestjs/common';

import { StudentRegistrationService } from './student-registration.service';

describe('StudentRegistrationService - Cohort calculation', () => {
  let service: StudentRegistrationService;

  beforeEach(() => {
    const configService = {
      get: jest.fn().mockReturnValue('smtp://localhost:25'),
      getOrThrow: jest.fn().mockReturnValue('noreply@iuh.edu.vn'),
    };
    service = new StudentRegistrationService(
      {} as any,
      configService as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );
  });

  const calculateCohort = (studentCode: string): string => {
    return (service as any).calculateCohort(studentCode);
  };

  it.each([
    ['20012345', 'K16'],
    ['21000001', 'K17'],
    ['22012345', 'K18'],
    ['23099999', 'K19'],
    ['24123456', 'K20'],
    ['25000000', 'K21'],
    ['26011111', 'K22'],
  ])('calculates correct cohort for MSSV %s -> %s', (studentCode, expectedCohort) => {
    expect(calculateCohort(studentCode)).toBe(expectedCohort);
  });

  it('rejects invalid or too short student code', () => {
    expect(() => calculateCohort('')).toThrow(BadRequestException);
    expect(() => calculateCohort('2')).toThrow(BadRequestException);
    expect(() => calculateCohort('AB123456')).toThrow(BadRequestException);
  });
});
