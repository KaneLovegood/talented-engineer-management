import { describe, expect, it } from 'vitest';

import { extractStudentEmailLocalPart, generateStudentEmail } from './student-email.util';

describe('student-email.util', () => {
  it.each([
    ['22684551', 'Trịnh Quang Toàn Hảo', '22684551.hao', '22684551.hao@student.iuh.edu.vn'],
    ['20012345', 'Nguyễn Văn Đạt', '20012345.dat', '20012345.dat@student.iuh.edu.vn'],
    ['21000001', 'Lê Thị Mỹ Duyên', '21000001.duyen', '21000001.duyen@student.iuh.edu.vn'],
    ['23099999', 'Trần Đình Đức', '23099999.duc', '23099999.duc@student.iuh.edu.vn'],
    ['22001122', 'Phạm Quốc Cường', '22001122.cuong', '22001122.cuong@student.iuh.edu.vn'],
    ['24112233', 'Hoàng Bảo Ân', '24112233.an', '24112233.an@student.iuh.edu.vn'],
    ['20123456', 'Nguyễn Thuý', '20123456.thuy', '20123456.thuy@student.iuh.edu.vn'],
    ['20123456', 'Võ Thúy', '20123456.thuy', '20123456.thuy@student.iuh.edu.vn'],
    ['20123456', 'Đặng Vũ', '20123456.vu', '20123456.vu@student.iuh.edu.vn'],
    ['22684551', '  Hảo  ', '22684551.hao', '22684551.hao@student.iuh.edu.vn'],
    ['22684551', 'John Smith', '22684551.smith', '22684551.smith@student.iuh.edu.vn'],
  ])(
    'extracts local part and generates email for MSSV %s and name "%s"',
    (studentCode, fullName, expectedLocal, expectedEmail) => {
      expect(extractStudentEmailLocalPart(studentCode, fullName)).toBe(expectedLocal);
      expect(generateStudentEmail(studentCode, fullName)).toBe(expectedEmail);
    },
  );

  it('handles empty or missing inputs gracefully', () => {
    expect(extractStudentEmailLocalPart('', 'Nguyễn Văn A')).toBe('');
    expect(extractStudentEmailLocalPart('22684551', '')).toBe('');
    expect(extractStudentEmailLocalPart('22684551', '   ')).toBe('');
    expect(extractStudentEmailLocalPart('22684551', '---')).toBe('');
    expect(generateStudentEmail('', '')).toBe('');
  });
});
