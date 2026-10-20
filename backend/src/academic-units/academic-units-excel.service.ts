import { BadRequestException, Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';

import type { ImportStudentRowDto } from './dto/student.dto';

export interface StudentExportItem {
  className?: string;
  cohort?: string;
  dateOfBirth?: string;
  fullName: string;
  gender?: string;
  phone?: string;
  placeOfBirth?: string;
  studentCode: string;
}

@Injectable()
export class AcademicUnitsExcelService {
  async generateStudentExport(
    students: StudentExportItem[],
    majorName: string,
  ): Promise<ExcelJS.Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Talented Engineer Management';
    workbook.lastModifiedBy = 'Talented Engineer Management';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Danh sách sinh viên', {
      views: [{ showGridLines: true }],
    });

    sheet.columns = [
      { header: 'STT', key: 'stt', width: 8 },
      { header: 'MSSV', key: 'studentCode', width: 16 },
      { header: 'Họ tên', key: 'fullName', width: 28 },
      { header: 'Khóa', key: 'cohort', width: 12 },
      { header: 'Lớp', key: 'className', width: 16 },
      { header: 'Năm sinh', key: 'dateOfBirth', width: 14 },
      { header: 'Giới tính', key: 'gender', width: 12 },
      { header: 'Quê Quán', key: 'placeOfBirth', width: 24 },
      { header: 'Số điện thoại', key: 'phone', width: 16 },
    ];

    const headerRow = sheet.getRow(1);
    headerRow.height = 28;
    headerRow.eachCell((cell) => {
      cell.fill = {
        bgColor: { argb: 'FFF4F4F5' },
        fgColor: { argb: 'FFF4F4F5' },
        pattern: 'solid',
        type: 'pattern',
      };
      cell.font = {
        bold: true,
        color: { argb: 'FF18181B' },
        name: 'Segoe UI',
        size: 11,
      };
      cell.alignment = {
        horizontal: 'center',
        vertical: 'middle',
      };
      cell.border = {
        bottom: { color: { argb: 'FFE4E4E7' }, style: 'thin' },
        left: { color: { argb: 'FFE4E4E7' }, style: 'thin' },
        right: { color: { argb: 'FFE4E4E7' }, style: 'thin' },
        top: { color: { argb: 'FFE4E4E7' }, style: 'thin' },
      };
    });

    students.forEach((student, index) => {
      const row = sheet.addRow({
        className: student.className ?? '',
        cohort: student.cohort ?? '',
        dateOfBirth: student.dateOfBirth ?? '',
        fullName: student.fullName,
        gender: student.gender ?? '',
        phone: student.phone ?? '',
        placeOfBirth: student.placeOfBirth ?? '',
        stt: index + 1,
        studentCode: student.studentCode,
      });

      row.height = 22;
      row.eachCell((cell, colNumber) => {
        cell.font = {
          name: 'Segoe UI',
          size: 10,
        };
        const isCentered = [1, 2, 4, 5, 6, 7, 9].includes(colNumber);
        cell.alignment = {
          horizontal: isCentered ? 'center' : 'left',
          vertical: 'middle',
        };
        cell.border = {
          bottom: { color: { argb: 'FFE4E4E7' }, style: 'thin' },
          left: { color: { argb: 'FFE4E4E7' }, style: 'thin' },
          right: { color: { argb: 'FFE4E4E7' }, style: 'thin' },
          top: { color: { argb: 'FFE4E4E7' }, style: 'thin' },
        };
      });
    });

    if (students.length === 0) {
      const emptyRow = sheet.addRow([
        '',
        '',
        `(Ngành ${majorName} chưa có sinh viên)`,
        '',
        '',
        '',
        '',
        '',
      ]);
      emptyRow.getCell(3).font = { italic: true, name: 'Segoe UI', size: 10 };
    }

    return workbook.xlsx.writeBuffer();
  }

  async parseStudentImport(buffer: Buffer): Promise<ImportStudentRowDto[]> {
    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
    } catch {
      throw new BadRequestException(
        'Không thể đọc file Excel. Vui lòng đảm bảo định dạng file là .xlsx hợp lệ.',
      );
    }

    const sheet = workbook.worksheets[0];
    if (!sheet) {
      throw new BadRequestException('File Excel không có sheet dữ liệu nào.');
    }

    let headerRowIdx = -1;
    const colMap: Record<string, number> = {};

    sheet.eachRow((row, rowNumber) => {
      if (headerRowIdx !== -1) {
        return;
      }
      const values: string[] = [];
      row.eachCell((cell) => {
        values.push(
          String(cell.text ?? cell.value ?? '')
            .trim()
            .toLowerCase(),
        );
      });

      const hasStudentCode = values.some(
        (v) => v.includes('mssv') || v.includes('mã sv') || v.includes('mã sinh viên'),
      );
      const hasFullName = values.some(
        (v) => v.includes('họ tên') || v.includes('họ và tên') || v === 'tên',
      );

      if (hasStudentCode || hasFullName) {
        headerRowIdx = rowNumber;
        row.eachCell((cell, colNumber) => {
          const text = String(cell.text ?? cell.value ?? '')
            .trim()
            .toLowerCase();
          if (text.includes('mssv') || text.includes('mã sv') || text.includes('mã sinh viên')) {
            colMap.studentCode = colNumber;
          } else if (text.includes('họ tên') || text.includes('họ và tên') || text === 'tên') {
            colMap.fullName = colNumber;
          } else if (text.includes('khóa') || text.includes('khoá')) {
            colMap.cohort = colNumber;
          } else if (text.includes('lớp') || text.includes('mã lớp')) {
            colMap.className = colNumber;
          } else if (text.includes('năm sinh') || text.includes('ngày sinh')) {
            colMap.dateOfBirth = colNumber;
          } else if (text.includes('giới tính')) {
            colMap.gender = colNumber;
          } else if (text.includes('quê quán') || text.includes('nơi sinh')) {
            colMap.placeOfBirth = colNumber;
          } else if (
            text.includes('điện thoại') ||
            text.includes('sđt') ||
            text.includes('phone')
          ) {
            colMap.phone = colNumber;
          }
        });
      }
    });

    if (headerRowIdx === -1 || !colMap.studentCode || !colMap.fullName) {
      throw new BadRequestException(
        'Không tìm thấy tiêu đề các cột bắt buộc: "MSSV" và "Họ tên" trong file Excel.',
      );
    }

    const students: ImportStudentRowDto[] = [];
    const seenCodes = new Set<string>();

    for (let r = headerRowIdx + 1; r <= sheet.rowCount; r++) {
      const row = sheet.getRow(r);
      const studentCodeVal = row.getCell(colMap.studentCode).text?.trim();
      const fullNameVal = row.getCell(colMap.fullName).text?.trim();

      if (!studentCodeVal && !fullNameVal) {
        continue;
      }

      if (!studentCodeVal) {
        throw new BadRequestException(`Dòng ${r}: Thiếu mã số sinh viên (MSSV).`);
      }
      if (!fullNameVal) {
        throw new BadRequestException(`Dòng ${r}: Thiếu họ tên sinh viên.`);
      }

      const normalizedCode = studentCodeVal.toUpperCase();
      if (seenCodes.has(normalizedCode)) {
        continue;
      }
      seenCodes.add(normalizedCode);

      const classNameVal = colMap.className
        ? row.getCell(colMap.className).text?.trim()
        : undefined;
      const cohortVal = colMap.cohort ? row.getCell(colMap.cohort).text?.trim() : undefined;
      const dateOfBirthVal = colMap.dateOfBirth
        ? row.getCell(colMap.dateOfBirth).text?.trim()
        : undefined;
      const genderVal = colMap.gender ? row.getCell(colMap.gender).text?.trim() : undefined;
      const placeOfBirthVal = colMap.placeOfBirth
        ? row.getCell(colMap.placeOfBirth).text?.trim()
        : undefined;
      const phoneVal = colMap.phone ? row.getCell(colMap.phone).text?.trim() : undefined;

      students.push({
        className: classNameVal ? classNameVal : undefined,
        cohort: cohortVal ? cohortVal : undefined,
        dateOfBirth: dateOfBirthVal ? dateOfBirthVal : undefined,
        fullName: fullNameVal,
        gender: genderVal ? genderVal : undefined,
        phone: phoneVal ? phoneVal : undefined,
        placeOfBirth: placeOfBirthVal ? placeOfBirthVal : undefined,
        studentCode: normalizedCode,
      });
    }

    if (students.length === 0) {
      throw new BadRequestException('File Excel không có dòng dữ liệu sinh viên nào.');
    }

    return students;
  }
}
