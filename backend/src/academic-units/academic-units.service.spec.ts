import { ForbiddenException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { AcademicUnitsService } from './academic-units.service';
import { AcademicUnitsExcelService } from './academic-units-excel.service';

describe('AcademicUnitsService', () => {
  let service: AcademicUnitsService;
  let excelService: AcademicUnitsExcelService;

  const mockFacultyModel: any = {
    countDocuments: jest.fn(),
    create: jest.fn(),
    deleteOne: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
  };

  const mockMajorModel: any = {
    countDocuments: jest.fn(),
    create: jest.fn(),
    deleteOne: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
  };

  const mockStudentModel: any = {
    countDocuments: jest.fn(),
    create: jest.fn(),
    deleteOne: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
  };

  const mockAuthUserModel: any = {
    countDocuments: jest.fn(),
    create: jest.fn(),
    deleteOne: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    updateOne: jest.fn(),
  };

  const adminUser: AuthUser = {
    createdAt: null,
    email: 'admin@iuh.edu.vn',
    facultyCodes: [],
    id: 'admin-id',
    institutionalCode: 'admin',
    majorCodes: [],
    name: 'Admin Toàn Trường',
    programIds: [],
    roleCodes: ['SYSTEM_ADMINISTRATOR'],
  };

  const facultyUser: AuthUser = {
    createdAt: null,
    email: 'faculty@iuh.edu.vn',
    facultyCodes: ['FIT'],
    id: 'faculty-id',
    institutionalCode: 'faculty',
    majorCodes: [],
    name: 'Giáo vụ khoa FIT',
    programIds: [],
    roleCodes: ['FACULTY_ADMINISTRATOR'],
  };

  const majorUser: AuthUser = {
    createdAt: null,
    email: 'major@iuh.edu.vn',
    facultyCodes: ['FIT'],
    id: 'major-id',
    institutionalCode: 'major',
    majorCodes: ['SE'],
    name: 'Chủ nhiệm ngành SE',
    programIds: [],
    roleCodes: ['MAJOR_HEAD'],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    excelService = new AcademicUnitsExcelService();
    service = new AcademicUnitsService(
      mockFacultyModel,
      mockMajorModel,
      mockStudentModel,
      mockAuthUserModel,
      excelService,
    );
  });

  describe('Faculties scoping', () => {
    it('returns all faculties for SYSTEM_ADMINISTRATOR', async () => {
      mockFacultyModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([{ code: 'FIT', name: 'Công nghệ thông tin' }]),
        }),
      });

      const result = await service.getFaculties(adminUser);
      expect(result).toHaveLength(1);
      expect(mockFacultyModel.find).toHaveBeenCalledWith();
    });

    it('returns only user faculty for FACULTY_ADMINISTRATOR', async () => {
      mockFacultyModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([{ code: 'FIT', name: 'Công nghệ thông tin' }]),
        }),
      });

      const result = await service.getFaculties(facultyUser);
      expect(result).toHaveLength(1);
      expect(mockFacultyModel.find).toHaveBeenCalledWith({ code: { $in: ['FIT'] } });
    });
  });

  describe('Majors scoping', () => {
    it('returns all majors for SYSTEM_ADMINISTRATOR', async () => {
      mockMajorModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest
            .fn()
            .mockResolvedValue([{ code: 'SE', facultyCode: 'FIT', name: 'Kỹ thuật Phần mềm' }]),
        }),
      });

      const result = await service.getMajors(adminUser);
      expect(result).toHaveLength(1);
      expect(mockMajorModel.find).toHaveBeenCalledWith({});
    });

    it('returns only majors in faculty for FACULTY_ADMINISTRATOR', async () => {
      mockMajorModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest
            .fn()
            .mockResolvedValue([{ code: 'SE', facultyCode: 'FIT', name: 'Kỹ thuật Phần mềm' }]),
        }),
      });

      const result = await service.getMajors(facultyUser);
      expect(result).toHaveLength(1);
      expect(mockMajorModel.find).toHaveBeenCalledWith({ facultyCode: { $in: ['FIT'] } });
    });

    it('returns only user major for MAJOR_HEAD', async () => {
      mockMajorModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest
            .fn()
            .mockResolvedValue([{ code: 'SE', facultyCode: 'FIT', name: 'Kỹ thuật Phần mềm' }]),
        }),
      });

      const result = await service.getMajors(majorUser);
      expect(result).toHaveLength(1);
      expect(mockMajorModel.find).toHaveBeenCalledWith({ code: { $in: ['SE'] } });
    });
  });

  describe('Student management', () => {
    it('rejects creating a student if user does not own major', async () => {
      mockMajorModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ _id: 'maj-cs', code: 'CS', facultyCode: 'FIT' }),
      });

      await expect(
        service.createStudent(majorUser, 'CS', {
          fullName: 'Nguyen Van A',
          studentCode: '20012345',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('successfully creates student when in scope', async () => {
      mockMajorModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ _id: 'maj-se', code: 'SE', facultyCode: 'FIT' }),
      });
      mockStudentModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });
      mockAuthUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });
      mockAuthUserModel.create.mockResolvedValue({ _id: 'auth-user-1' });
      mockStudentModel.create.mockResolvedValue({
        _id: 'student-1',
        fullName: 'Nguyen Van A',
        studentCode: '20012345',
      });

      const result = await service.createStudent(majorUser, 'SE', {
        className: 'DHKTPM18A',
        fullName: 'Nguyen Van A',
        studentCode: '20012345',
      });

      expect(result).toBeDefined();
      expect(mockStudentModel.create).toHaveBeenCalled();
    });
  });

  describe('Excel Export and Import parsing', () => {
    it('generates an Excel buffer with correct columns', async () => {
      const buffer = await excelService.generateStudentExport(
        [
          {
            className: 'DHKTPM18A',
            dateOfBirth: '2004-05-12',
            fullName: 'Nguyen Van A',
            gender: 'Nam',
            phone: '0901234567',
            placeOfBirth: 'TP.HCM',
            studentCode: '20012345',
          },
        ],
        'Kỹ thuật Phần mềm',
      );

      expect(buffer).toBeDefined();
      expect(Buffer.isBuffer(buffer) || buffer instanceof Uint8Array).toBe(true);

      const parsed = await excelService.parseStudentImport(Buffer.from(buffer));
      expect(parsed).toHaveLength(1);
      expect(parsed[0].studentCode).toBe('20012345');
      expect(parsed[0].fullName).toBe('Nguyen Van A');
      expect(parsed[0].className).toBe('DHKTPM18A');
    });
  });
});
