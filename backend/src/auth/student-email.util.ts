import { BadRequestException } from '@nestjs/common';

export function extractStudentEmailLocalPart(studentCode: string, fullName: string): string {
  const cleanCode = studentCode.trim();
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0 || !cleanCode) {
    return '';
  }

  const rawLastName = parts[parts.length - 1] ?? '';
  const normalizedLastName = rawLastName
    .toLowerCase()
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');

  if (!normalizedLastName) {
    return '';
  }

  return `${cleanCode}.${normalizedLastName}`;
}

export function generateStudentEmail(studentCode: string, fullName: string): string {
  const localPart = extractStudentEmailLocalPart(studentCode, fullName);
  if (!localPart) {
    throw new BadRequestException('Không thể tạo email sinh viên từ MSSV và họ tên đã nhập.');
  }
  return `${localPart}@student.iuh.edu.vn`;
}
