import { BadRequestException } from '@nestjs/common';

import { generateStudentEmail } from './student-email.util';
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

describe('StudentRegistrationService - Student email auto-generation', () => {
  it.each([
    ['22684551', 'Trịnh Quang Toàn Hảo', '22684551.hao@student.iuh.edu.vn'],
    ['20012345', 'Nguyễn Văn Đạt', '20012345.dat@student.iuh.edu.vn'],
    ['21000001', 'Lê Thị Mỹ Duyên', '21000001.duyen@student.iuh.edu.vn'],
    ['23099999', 'Trần Đình Đức', '23099999.duc@student.iuh.edu.vn'],
    ['22001122', 'Phạm Quốc Cường', '22001122.cuong@student.iuh.edu.vn'],
    ['24112233', 'Hoàng Bảo Ân', '24112233.an@student.iuh.edu.vn'],
    ['20123456', 'Nguyễn Thuý', '20123456.thuy@student.iuh.edu.vn'],
    ['20123456', 'Võ Thúy', '20123456.thuy@student.iuh.edu.vn'],
    ['20123456', 'Đặng Vũ', '20123456.vu@student.iuh.edu.vn'],
    ['22684551', '  Hảo  ', '22684551.hao@student.iuh.edu.vn'],
    ['22684551', 'John Smith', '22684551.smith@student.iuh.edu.vn'],
  ])(
    'generates correct student email for MSSV %s and name "%s" -> %s',
    (studentCode, fullName, expectedEmail) => {
      expect(generateStudentEmail(studentCode, fullName)).toBe(expectedEmail);
    },
  );

  it('rejects invalid or missing names/studentCodes', () => {
    expect(() => generateStudentEmail('', 'Nguyễn Văn A')).toThrow(BadRequestException);
    expect(() => generateStudentEmail('22684551', '')).toThrow(BadRequestException);
    expect(() => generateStudentEmail('22684551', '   ')).toThrow(BadRequestException);
    expect(() => generateStudentEmail('22684551', '---')).toThrow(BadRequestException);
  });
});
