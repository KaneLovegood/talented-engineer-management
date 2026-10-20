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

  describe('Lecturers scoping', () => {
    it('excludes users without faculties for SYSTEM_ADMINISTRATOR when facultyCode not provided', async () => {
      mockAuthUserModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(1),
      });
      mockAuthUserModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnValue({
                exec: jest.fn().mockResolvedValue([
                  {
                    _id: 'lec-1',
                    facultyCodes: ['FIT'],
                    institutionalCode: 'demo.lecturer',
                    institutionalEmail: 'demo.lecturer@iuh.edu.vn',
                    majorCodes: ['SE'],
                    name: 'Demo Lecturer',
                    role: 'FACULTY_ADMINISTRATOR',
                    status: 'ACTIVE',
                  },
                ]),
              }),
            }),
          }),
        }),
      });

      const result = await service.getLecturers(adminUser, { limit: 10, page: 1 });
      expect(result.items).toHaveLength(1);
      expect(mockAuthUserModel.countDocuments).toHaveBeenCalledWith({
        facultyCodes: { $exists: true, $not: { $size: 0 } },
        role: { $ne: 'STUDENT' },
      });
    });

    it('scopes lecturers by user faculty for FACULTY_ADMINISTRATOR', async () => {
      mockAuthUserModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(1),
      });
      mockAuthUserModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnValue({
                exec: jest.fn().mockResolvedValue([]),
              }),
            }),
          }),
        }),
      });

      await service.getLecturers(facultyUser, { limit: 10, page: 1 });
      expect(mockAuthUserModel.countDocuments).toHaveBeenCalledWith({
        facultyCodes: { $in: ['FIT'] },
        role: { $ne: 'STUDENT' },
      });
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

    it('filters students by cohort K18 with correct IUH MSSV prefix 22', async () => {
      mockMajorModel.find.mockReturnValue({
        exec: jest.fn().mockResolvedValue([{ _id: 'maj-se', code: 'SE' }]),
      });
      mockStudentModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              exec: jest.fn().mockResolvedValue([]),
            }),
          }),
        }),
      });
      mockStudentModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      });

      await service.getStudents(adminUser, {
        cohort: 'K18',
        limit: 10,
        majorCode: 'SE',
        page: 1,
      });

      expect(mockStudentModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          $and: expect.arrayContaining([
            expect.objectContaining({
              $or: expect.arrayContaining([
                { cohort: /^K18$/i },
                { cohort: /^18$/i },
                { className: /(?:DH)?[A-Z]+18/i },
                { studentCode: /^22/ },
              ]),
            }),
          ]),
        }),
      );
    });

    it('filters students by cohort K22 without matching MSSV prefix 22', async () => {
      mockMajorModel.find.mockReturnValue({
        exec: jest.fn().mockResolvedValue([{ _id: 'maj-se', code: 'SE' }]),
      });
      mockStudentModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              exec: jest.fn().mockResolvedValue([]),
            }),
          }),
        }),
      });
      mockStudentModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      });

      await service.getStudents(adminUser, {
        cohort: 'K22',
        limit: 10,
        majorCode: 'SE',
        page: 1,
      });

      const findCall = mockStudentModel.find.mock.calls[0][0];
      const orConditions = findCall.$and[1].$or;
      expect(orConditions).not.toContainEqual({ studentCode: /^22/i });
      expect(orConditions).toContainEqual({ studentCode: /^26/ });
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
