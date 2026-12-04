import { ForbiddenException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { AcademicUnitsService } from './academic-units.service';
import { AcademicUnitsExcelService } from './academic-units-excel.service';

describe('AcademicUnitsService student management RBAC', () => {
  let service: AcademicUnitsService;

  const mockFacultyModel: any = {
    find: jest.fn(),
    findOne: jest.fn(),
  };

  const mockAuthUserModel: any = {
    countDocuments: jest.fn(),
    create: jest.fn(),
    deleteOne: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
  };

  const fitFaculty = {
    code: 'FIT',
    isActive: true,
    majors: [
      { _id: 'maj-se', code: 'SE', isActive: true, name: 'Kỹ thuật Phần mềm' },
      { _id: 'maj-cs', code: 'CS', isActive: true, name: 'Khoa học Máy tính' },
    ],
    name: 'Công nghệ thông tin',
  };

  const baseUser: AuthUser = {
    createdAt: null,
    email: 'staff@iuh.edu.vn',
    facultyCodes: ['FIT'],
    id: 'staff-id',
    institutionalCode: 'staff',
    majorCodes: ['SE'],
    name: 'Cán bộ',
    programIds: [],
    roleCodes: ['MAJOR_HEAD'],
  };

  const adminUser: AuthUser = {
    ...baseUser,
    facultyCodes: [],
    id: 'admin-id',
    majorCodes: [],
    roleCodes: ['SYSTEM_ADMINISTRATOR'],
  };

  const coordinatorUser: AuthUser = {
    ...baseUser,
    id: 'coord-id',
    roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
  };

  const facultyRepUser: AuthUser = {
    ...baseUser,
    id: 'faculty-rep-id',
    majorCodes: [],
    roleCodes: ['FACULTY_LEADERSHIP_REPRESENTATIVE'],
  };

  const academicAffairsUser: AuthUser = {
    ...baseUser,
    facultyCodes: [],
    id: 'aa-id',
    majorCodes: [],
    roleCodes: ['ACADEMIC_AFFAIRS_REPRESENTATIVE'],
  };

  const mockFindMajor = () => {
    mockFacultyModel.findOne.mockReturnValue({
      lean: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(fitFaculty),
      }),
    });
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AcademicUnitsService(
      mockFacultyModel,
      mockAuthUserModel,
      new AcademicUnitsExcelService(),
    );
  });

  it('allows KSTN_PROGRAM_COORDINATOR to manage students in their own major only', async () => {
    mockFindMajor();
    mockAuthUserModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });
    mockAuthUserModel.create.mockResolvedValue({ _id: 'auth-user-2' });

    const created = await service.createStudent(coordinatorUser, 'SE', {
      className: 'DHKTPM18A',
      fullName: 'Tran Thi B',
      studentCode: '22012346',
    });
    expect(created.studentCode).toBe('22012346');

    await expect(
      service.createStudent(coordinatorUser, 'CS', {
        fullName: 'Tran Thi C',
        studentCode: '22012347',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('keeps faculty leadership and Academic Affairs read-only on student mutations', async () => {
    mockFindMajor();

    await expect(
      service.createStudent(facultyRepUser, 'SE', {
        fullName: 'Le Van D',
        studentCode: '22012348',
      }),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.createStudent(academicAffairsUser, 'SE', {
        fullName: 'Le Van E',
        studentCode: '22012349',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows faculty representative to view students across all majors in their faculty', async () => {
    mockFacultyModel.find.mockReturnValue({
      sort: jest.fn().mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([fitFaculty]),
        }),
      }),
    });
    mockAuthUserModel.countDocuments.mockReturnValue({ exec: jest.fn().mockResolvedValue(0) });
    mockAuthUserModel.find.mockReturnValue({
      sort: jest.fn().mockReturnValue({
        skip: jest.fn().mockReturnValue({
          limit: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([]),
          }),
        }),
      }),
    });

    await service.getStudents(facultyRepUser, { limit: 10, page: 1 });

    const findCall = mockAuthUserModel.find.mock.calls[0][0];
    const majorIn = findCall.$and[1]['studentProfile.majorId'].$in;
    expect(majorIn).toEqual(expect.arrayContaining(['SE', 'maj-se', 'CS', 'maj-cs']));
  });

  it('prevents non-admin import from transferring students belonging to another major', async () => {
    mockFindMajor();
    const save = jest.fn();
    mockAuthUserModel.findOne.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        role: 'STUDENT',
        save,
        studentProfile: {
          fullName: 'Existing CS Student',
          majorId: 'maj-cs',
          studentCode: '22019999',
        },
      }),
    });

    const result = await service.importStudents(coordinatorUser, 'SE', [
      { fullName: 'Existing CS Student', studentCode: '22019999' },
    ]);
    expect(result.importedCount).toBe(0);
    expect(result.errors).toHaveLength(1);
    expect(save).not.toHaveBeenCalled();

    const adminResult = await service.importStudents(adminUser, 'SE', [
      { fullName: 'Existing CS Student', studentCode: '22019999' },
    ]);
    expect(adminResult.importedCount).toBe(1);
    expect(save).toHaveBeenCalledTimes(1);
  });
});
