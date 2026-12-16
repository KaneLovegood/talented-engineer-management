import { BadRequestException, ForbiddenException } from '@nestjs/common';

import { AcademicUnitsService } from '../../../src/academic-units/academic-units.service';
import { AcademicUnitsExcelService } from '../../../src/academic-units/academic-units-excel.service';
import type { AuthUser } from '../../../src/auth/auth.types';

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
    updateOne: jest.fn(),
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

  const fitFacultyWithMajors = {
    code: 'FIT',
    isActive: true,
    majors: [
      { _id: 'maj-se', code: 'SE', isActive: true, name: 'Kỹ thuật Phần mềm' },
      { _id: 'maj-cs', code: 'CS', isActive: true, name: 'Khoa học Máy tính' },
    ],
    name: 'Công nghệ thông tin',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    excelService = new AcademicUnitsExcelService();
    service = new AcademicUnitsService(mockFacultyModel, mockAuthUserModel, excelService);
  });

  describe('Faculties scoping & CRUD', () => {
    it('returns all faculties for SYSTEM_ADMINISTRATOR', async () => {
      mockFacultyModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([fitFacultyWithMajors]),
          }),
        }),
      });

      const result = await service.getFaculties(adminUser);
      expect(result).toHaveLength(1);
      expect(mockFacultyModel.find).toHaveBeenCalledWith();
    });

    it('returns only user faculty for FACULTY_ADMINISTRATOR', async () => {
      mockFacultyModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([fitFacultyWithMajors]),
          }),
        }),
      });

      const result = await service.getFaculties(facultyUser);
      expect(result).toHaveLength(1);
      expect(mockFacultyModel.find).toHaveBeenCalledWith({ code: { $in: ['FIT'] } });
    });

    it('prevents deleting faculty when embedded majors exist', async () => {
      mockFacultyModel.findOne.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(fitFacultyWithMajors),
        }),
      });

      await expect(service.deleteFaculty(adminUser, 'FIT')).rejects.toThrow(BadRequestException);
      expect(mockFacultyModel.deleteOne).not.toHaveBeenCalled();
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

  describe('Majors scoping & embedded CRUD', () => {
    it('returns all flattened majors for SYSTEM_ADMINISTRATOR', async () => {
      mockFacultyModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([fitFacultyWithMajors]),
          }),
        }),
      });

      const result = await service.getMajors(adminUser);
      expect(result).toHaveLength(2);
      expect(result[0]).toEqual(expect.objectContaining({ code: 'CS', facultyCode: 'FIT' }));
      expect(result[1]).toEqual(expect.objectContaining({ code: 'SE', facultyCode: 'FIT' }));
    });

    it('returns only majors in faculty for FACULTY_ADMINISTRATOR', async () => {
      mockFacultyModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([fitFacultyWithMajors]),
        }),
      });

      const result = await service.getMajors(facultyUser);
      expect(result).toHaveLength(2);
      expect(mockFacultyModel.find).toHaveBeenCalledWith({ code: { $in: ['FIT'] } });
    });

    it('returns only user major for MAJOR_HEAD', async () => {
      mockFacultyModel.find.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([fitFacultyWithMajors]),
        }),
      });

      const result = await service.getMajors(majorUser);
      expect(result).toHaveLength(1);
      expect(result[0].code).toBe('SE');
      expect(mockFacultyModel.find).toHaveBeenCalledWith({ 'majors.code': { $in: ['SE'] } });
    });

    it('creates embedded major on target faculty via $push', async () => {
      mockFacultyModel.findOne.mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue(null),
          }),
        }),
      });
      mockFacultyModel.updateOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ matchedCount: 1 }),
      });

      const created = await service.createMajor(facultyUser, {
        code: 'IS',
        facultyCode: 'FIT',
        name: 'Hệ thống Thông tin',
      });

      expect(created.code).toBe('IS');
      expect(created.facultyCode).toBe('FIT');
      expect(mockFacultyModel.updateOne).toHaveBeenCalledWith(
        { code: 'FIT' },
        {
          $push: {
            majors: expect.objectContaining({
              code: 'IS',
              isActive: true,
              name: 'Hệ thống Thông tin',
            }),
          },
        },
      );
    });

    it('deletes embedded major via $pull after checking embedded student count', async () => {
      mockFacultyModel.findOne.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(fitFacultyWithMajors),
        }),
      });
      mockAuthUserModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      });
      mockFacultyModel.updateOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
      });

      const res = await service.deleteMajor(adminUser, 'SE');
      expect(res).toEqual({ success: true });
      expect(mockAuthUserModel.countDocuments).toHaveBeenCalledWith({
        role: 'STUDENT',
        $or: [{ 'studentProfile.majorId': 'maj-se' }, { 'studentProfile.majorId': 'SE' }],
      });
      expect(mockFacultyModel.updateOne).toHaveBeenCalledWith(
        { code: 'FIT' },
        { $pull: { majors: { code: 'SE' } } },
      );
    });
  });

  describe('Student management (embedded on authUserModel)', () => {
    it('rejects creating a student if user does not own major', async () => {
      mockFacultyModel.findOne.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(fitFacultyWithMajors),
        }),
      });

      await expect(
        service.createStudent(majorUser, 'CS', {
          fullName: 'Nguyen Van A',
          studentCode: '20012345',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('successfully creates student with embedded studentProfile when in scope', async () => {
      mockFacultyModel.findOne.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(fitFacultyWithMajors),
        }),
      });
      mockAuthUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });
      mockAuthUserModel.create.mockResolvedValue({ _id: 'auth-user-1' });

      const result = await service.createStudent(majorUser, 'SE', {
        className: 'DHKTPM18A',
        fullName: 'Nguyen Van A',
        studentCode: '20012345',
      });

      expect(result).toBeDefined();
      expect(result.studentCode).toBe('20012345');
      expect(mockAuthUserModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          role: 'STUDENT',
          studentProfile: expect.objectContaining({
            className: 'DHKTPM18A',
            fullName: 'Nguyen Van A',
            majorId: 'maj-se',
            studentCode: '20012345',
          }),
        }),
      );
    });

    it('filters students by cohort K18 with correct IUH MSSV prefix 22', async () => {
      mockFacultyModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([fitFacultyWithMajors]),
          }),
        }),
      });
      mockAuthUserModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              exec: jest.fn().mockResolvedValue([]),
            }),
          }),
        }),
      });
      mockAuthUserModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      });

      await service.getStudents(adminUser, {
        cohort: 'K18',
        limit: 10,
        majorCode: 'SE',
        page: 1,
      });

      expect(mockAuthUserModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          $and: expect.arrayContaining([
            { role: 'STUDENT', studentProfile: { $ne: null } },
            expect.objectContaining({
              $or: expect.arrayContaining([
                { 'studentProfile.cohort': /^K18$/i },
                { 'studentProfile.cohort': /^18$/i },
                { 'studentProfile.className': /(?:DH)?[A-Z]+18/i },
                { 'studentProfile.studentCode': /^22/ },
              ]),
            }),
          ]),
        }),
      );
    });

    it('filters students by cohort K22 without matching MSSV prefix 22', async () => {
      mockFacultyModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([fitFacultyWithMajors]),
          }),
        }),
      });
      mockAuthUserModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              exec: jest.fn().mockResolvedValue([]),
            }),
          }),
        }),
      });
      mockAuthUserModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      });

      await service.getStudents(adminUser, {
        cohort: 'K22',
        limit: 10,
        majorCode: 'SE',
        page: 1,
      });

      const findCall = mockAuthUserModel.find.mock.calls[0][0];
      const orConditions = findCall.$and[2].$or;
      expect(orConditions).not.toContainEqual({ 'studentProfile.studentCode': /^22/i });
      expect(orConditions).toContainEqual({ 'studentProfile.studentCode': /^26/ });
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
