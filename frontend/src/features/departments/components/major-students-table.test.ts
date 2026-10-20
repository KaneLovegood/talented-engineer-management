import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { Student } from '../types/departments.types';
import { formatStudentCohort, MajorStudentsTable } from './major-students-table';

describe('formatStudentCohort', () => {
  it('formats explicit cohort correctly', () => {
    expect(formatStudentCohort({ cohort: 'K18' })).toBe('K18');
    expect(formatStudentCohort({ cohort: 'k19' })).toBe('K19');
    expect(formatStudentCohort({ cohort: '20' })).toBe('K20');
  });

  it('extracts cohort from className even if cohort was stored with buggy K22', () => {
    expect(formatStudentCohort({ className: 'DHKTPM18BTT', cohort: 'K22' })).toBe('K18');
    expect(
      formatStudentCohort({ className: 'DHKTPM18ATT', cohort: 'K22', studentCode: '22666191' }),
    ).toBe('K18');
  });

  it('corrects legacy buggy cohort K22 based on studentCode enrollment year', () => {
    expect(formatStudentCohort({ cohort: 'K22', studentCode: '22680910' })).toBe('K18');
  });

  it('extracts cohort from className when cohort is missing', () => {
    expect(formatStudentCohort({ className: 'DHKTPM18BTT' })).toBe('K18');
    expect(formatStudentCohort({ className: 'DHCNTT19A' })).toBe('K19');
    expect(formatStudentCohort({ className: 'K17B' })).toBe('K17');
  });

  it('resolves cohort from IUH studentCode enrollment year when cohort and className are missing', () => {
    expect(formatStudentCohort({ studentCode: '22680910' })).toBe('K18');
    expect(formatStudentCohort({ studentCode: '23684551' })).toBe('K19');
    expect(formatStudentCohort({ studentCode: '24001234' })).toBe('K20');
  });

  it('returns "-" when no cohort info is available', () => {
    expect(formatStudentCohort({})).toBe('-');
    expect(formatStudentCohort({ cohort: '', className: '', studentCode: 'student.demo' })).toBe(
      '-',
    );
  });
});

describe('MajorStudentsTable', () => {
  const sampleStudents: Student[] = [
    {
      className: 'DHKTPM18BTT',
      cohort: 'K18',
      dateOfBirth: '2004-08-05',
      fullName: 'Dương Thị Lan',
      gender: 'Nữ',
      id: 'student-1',
      majorCode: 'SE',
      majorName: 'Kỹ thuật phần mềm',
      phone: '0901110010',
      placeOfBirth: 'An Giang',
      stt: 1,
      studentCode: '22680910',
    },
    {
      className: 'DHKTPM19A',
      cohort: undefined,
      dateOfBirth: '2005-02-14',
      fullName: 'Trần Văn Bình',
      gender: 'Nam',
      id: 'student-2',
      majorCode: 'SE',
      majorName: 'Kỹ thuật phần mềm',
      phone: '0912345678',
      placeOfBirth: 'Đồng Tháp',
      stt: 2,
      studentCode: '23684551',
    },
  ];

  it('renders "Khóa" column header and student cohort values', () => {
    const html = renderToStaticMarkup(
      createElement(MajorStudentsTable, {
        activeMajor: { code: 'SE', facultyCode: 'FIT', isActive: true, name: 'Kỹ thuật phần mềm' },
        isLoading: false,
        onDeleteStudent: () => {},
        onEditStudent: () => {},
        onPageChange: () => {},
        onPageSizeChange: () => {},
        page: 1,
        pageSize: 10,
        students: sampleStudents,
      }),
    );

    expect(html).toContain('Khóa');
    expect(html).toContain('K18');
    expect(html).toContain('K19');
    expect(html).toContain('22680910');
    expect(html).toContain('Dương Thị Lan');
  });

  it('hides "Thao tác" column and action buttons when canManage is false', () => {
    const html = renderToStaticMarkup(
      createElement(MajorStudentsTable, {
        activeMajor: { code: 'SE', facultyCode: 'FIT', isActive: true, name: 'Kỹ thuật phần mềm' },
        canManage: false,
        isLoading: false,
        onDeleteStudent: () => {},
        onEditStudent: () => {},
        onPageChange: () => {},
        onPageSizeChange: () => {},
        page: 1,
        pageSize: 10,
        students: sampleStudents,
      }),
    );

    expect(html).not.toContain('Thao tác');
    expect(html).not.toContain('title="Sửa"');
    expect(html).not.toContain('title="Xóa"');
  });
});
