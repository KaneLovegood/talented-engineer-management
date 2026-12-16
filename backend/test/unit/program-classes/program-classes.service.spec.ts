import { Test } from '@nestjs/testing';

import type { AuthUser } from '../../../src/auth/auth.types';
import { ProgramClassesRepository } from '../../../src/program-classes/program-classes.repository';
import { ProgramClassesService } from '../../../src/program-classes/program-classes.service';

class InMemoryProgramClassesRepository {
  readonly classes = [
    {
      _id: '01991f90-5f6b-7000-8000-000000000002',
      capacity: 1,
      programId: '01991f90-5f6b-7000-8000-000000000001',
    },
  ];
  readonly enrollments = [
    {
      _id: '01991f90-5f6b-7000-8000-000000000003',
      classId: null as string | null,
      programId: '01991f90-5f6b-7000-8000-000000000001',
      status: 'ACTIVE',
      studentId: '01991f90-5f6b-7000-8000-000000000004',
    },
  ];
  readonly programs = [
    {
      _id: '01991f90-5f6b-7000-8000-000000000001',
      facultyCode: 'FIT',
      majorCode: 'SE',
    },
  ];

  async findClass(classId: string) {
    return this.classes.find((item) => item._id === classId);
  }

  async findEnrollment(enrollmentId: string) {
    return this.enrollments.find((item) => item._id === enrollmentId);
  }

  async findProgram(programId: string) {
    return this.programs.find((item) => item._id === programId);
  }

  async createAudit() {
    return undefined;
  }

  async countEnrollmentsInClass(classId: string) {
    return this.enrollments.filter((item) => item.classId === classId && item.status === 'ACTIVE')
      .length;
  }

  async moveEnrollment(
    enrollmentId: string,
    expectedClassId: string | null,
    classId: string | null,
  ) {
    const enrollment = await this.findEnrollment(enrollmentId);
    if (!enrollment || enrollment.classId !== expectedClassId) {
      return null;
    }
    enrollment.classId = classId;
    return enrollment;
  }
}

const majorHead: AuthUser = {
  createdAt: null,
  email: 'major.head@example.edu.vn',
  facultyCodes: ['FIT'],
  id: '01991f90-5f6b-7000-8000-000000000099',
  institutionalCode: 'major-head',
  majorCodes: ['SE'],
  name: 'Major Head',
  programIds: [],
  roleCodes: ['MAJOR_HEAD'],
};

const student: AuthUser = {
  createdAt: null,
  email: 'student@example.edu.vn',
  facultyCodes: [],
  id: '01991f90-5f6b-7000-8000-000000000004',
  institutionalCode: 'student-1',
  majorCodes: [],
  name: 'Student One',
  programIds: [],
  roleCodes: ['STUDENT'],
};

describe('ProgramClassesService', () => {
  it('resolves its registered repository through Nest DI', async () => {
    const module = await Test.createTestingModule({
      providers: [ProgramClassesService, { provide: ProgramClassesRepository, useValue: {} }],
    }).compile();

    expect(module.get(ProgramClassesService)).toBeInstanceOf(ProgramClassesService);
  });

  it('assigns an active enrollment to a class in the major head scope', async () => {
    const repository = new InMemoryProgramClassesRepository();
    const service = new ProgramClassesService(repository as never);

    const enrollment = await service.moveEnrollment(
      majorHead,
      '01991f90-5f6b-7000-8000-000000000001',
      '01991f90-5f6b-7000-8000-000000000003',
      {
        classId: '01991f90-5f6b-7000-8000-000000000002',
        expectedClassId: null,
      },
    );

    expect(enrollment).toMatchObject({
      _id: '01991f90-5f6b-7000-8000-000000000003',
      classId: '01991f90-5f6b-7000-8000-000000000002',
      status: 'ACTIVE',
    });
  });

  it('rejects a move into a full target class', async () => {
    const repository = new InMemoryProgramClassesRepository();
    repository.enrollments.push({
      _id: '01991f90-5f6b-7000-8000-000000000004',
      classId: '01991f90-5f6b-7000-8000-000000000002',
      programId: '01991f90-5f6b-7000-8000-000000000001',
      status: 'ACTIVE',
      studentId: '01991f90-5f6b-7000-8000-000000000005',
    });
    const service = new ProgramClassesService(repository as never);

    await expect(
      service.moveEnrollment(
        majorHead,
        '01991f90-5f6b-7000-8000-000000000001',
        '01991f90-5f6b-7000-8000-000000000003',
        {
          classId: '01991f90-5f6b-7000-8000-000000000002',
          expectedClassId: null,
        },
      ),
    ).rejects.toMatchObject({
      response: {
        availableSeats: 0,
        code: 'PROGRAM_CLASS_CAPACITY_EXCEEDED',
        requiredSeats: 1,
      },
    });
  });

  it('removes an enrollment from its class without checking capacity', async () => {
    const repository = new InMemoryProgramClassesRepository();
    repository.enrollments[0].classId = '01991f90-5f6b-7000-8000-000000000002';
    const service = new ProgramClassesService(repository as never);

    await expect(
      service.moveEnrollment(
        majorHead,
        '01991f90-5f6b-7000-8000-000000000001',
        '01991f90-5f6b-7000-8000-000000000003',
        { classId: null, expectedClassId: '01991f90-5f6b-7000-8000-000000000002' },
      ),
    ).resolves.toMatchObject({ classId: null });
  });

  it('does not notify student during draft class assignment (only when announced)', async () => {
    const repository = new InMemoryProgramClassesRepository();
    const notificationsService = {
      notifyStudentAddedToClass: jest.fn().mockResolvedValue(undefined),
      notifyStudentRemovedFromClass: jest.fn().mockResolvedValue(undefined),
    };
    const service = new ProgramClassesService(repository as never, notificationsService as never);

    await service.moveEnrollment(
      majorHead,
      '01991f90-5f6b-7000-8000-000000000001',
      '01991f90-5f6b-7000-8000-000000000003',
      {
        classId: '01991f90-5f6b-7000-8000-000000000002',
        expectedClassId: null,
      },
    );

    expect(notificationsService.notifyStudentAddedToClass).not.toHaveBeenCalled();
  });

  it('does not notify student during draft class removal', async () => {
    const repository = new InMemoryProgramClassesRepository();
    repository.enrollments[0].classId = '01991f90-5f6b-7000-8000-000000000002';
    const notificationsService = {
      notifyStudentAddedToClass: jest.fn().mockResolvedValue(undefined),
      notifyStudentRemovedFromClass: jest.fn().mockResolvedValue(undefined),
    };
    const service = new ProgramClassesService(repository as never, notificationsService as never);

    await service.moveEnrollment(
      majorHead,
      '01991f90-5f6b-7000-8000-000000000001',
      '01991f90-5f6b-7000-8000-000000000003',
      {
        classId: null,
        expectedClassId: '01991f90-5f6b-7000-8000-000000000002',
      },
    );

    expect(notificationsService.notifyStudentRemovedFromClass).not.toHaveBeenCalled();
  });

  it('notifies all students in the class when class is announced', async () => {
    const repository = {
      findClass: jest.fn().mockResolvedValue({
        _id: '01991f90-5f6b-7000-8000-000000000002',
        code: 'SE18A',
        isAnnounced: false,
        name: 'Lớp SE18A',
        programId: '01991f90-5f6b-7000-8000-000000000001',
      }),
      findProgram: jest.fn().mockResolvedValue({
        _id: '01991f90-5f6b-7000-8000-000000000001',
        facultyCode: 'FIT',
        majorCode: 'SE',
        name: 'Kỹ sư tài năng K18',
      }),
      listClassEnrollments: jest.fn().mockResolvedValue({
        items: [
          {
            enrollment: {
              _id: 'enrollment-1',
              classId: '01991f90-5f6b-7000-8000-000000000002',
              programId: '01991f90-5f6b-7000-8000-000000000001',
              status: 'ACTIVE',
            },
            profile: null,
            user: { _id: student.id, name: 'Student One' },
          },
        ],
        total: 1,
      }),
      updateClass: jest.fn().mockResolvedValue({
        _id: '01991f90-5f6b-7000-8000-000000000002',
        code: 'SE18A',
        isAnnounced: true,
        name: 'Lớp SE18A',
        programId: '01991f90-5f6b-7000-8000-000000000001',
      }),
      createAudit: jest.fn().mockResolvedValue(undefined),
    };
    const notificationsService = {
      notifyStudentAddedToClass: jest.fn().mockResolvedValue(undefined),
    };
    const service = new ProgramClassesService(repository as never, notificationsService as never);

    const announcedClass = await service.announceClass(
      majorHead,
      '01991f90-5f6b-7000-8000-000000000001',
      '01991f90-5f6b-7000-8000-000000000002',
    );

    expect(announcedClass.isAnnounced).toBe(true);
    expect(notificationsService.notifyStudentAddedToClass).toHaveBeenCalledWith({
      classCode: 'SE18A',
      classId: '01991f90-5f6b-7000-8000-000000000002',
      className: 'Lớp SE18A',
      programId: '01991f90-5f6b-7000-8000-000000000001',
      programName: 'Kỹ sư tài năng K18',
      studentId: student.id,
    });
  });

  it('keeps the expected-class conflict when a move is stale', async () => {
    const repository = new InMemoryProgramClassesRepository();
    const service = new ProgramClassesService(repository as never);

    await expect(
      service.moveEnrollment(
        majorHead,
        '01991f90-5f6b-7000-8000-000000000001',
        '01991f90-5f6b-7000-8000-000000000003',
        {
          classId: '01991f90-5f6b-7000-8000-000000000002',
          expectedClassId: '01991f90-5f6b-7000-8000-000000000005',
        },
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('returns each embedded class capacity from Program.classes without a separate collection', async () => {
    const enrollmentModel = { aggregate: jest.fn().mockResolvedValue([]) };
    const programModel = {
      findById: jest.fn().mockReturnValue({
        lean: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue({
          _id: 'program-1',
          classes: [{ _id: 'class-1', capacity: 25, code: 'SE18A' }],
        }),
      }),
    };
    const repository = new ProgramClassesRepository(
      programModel as never,
      enrollmentModel as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(repository.listClasses('program-1')).resolves.toEqual([
      { _id: 'class-1', capacity: 25, code: 'SE18A', memberCount: 0, programId: 'program-1' },
    ]);
  });

  it('finds, creates, updates, deletes embedded classes and reads/updates embedded studentProfile', async () => {
    const session = {
      endSession: jest.fn(),
      withTransaction: jest.fn(async (work: () => Promise<unknown>) => work()),
    };
    const programDoc = {
      _id: 'program-1',
      classes: [
        { _id: 'class-1', capacity: 25, code: 'SE18A', isAnnounced: false, name: 'Lớp SE18A' },
      ],
    };
    const programModel = {
      findOne: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(programDoc),
      }),
      findOneAndUpdate: jest.fn().mockReturnValue({
        lean: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(programDoc),
      }),
      updateOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ matchedCount: 1, modifiedCount: 1 }),
      }),
    };
    const enrollmentModel = {
      countDocuments: jest.fn().mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(0),
      }),
    };
    const userModel = {
      findById: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue({
          _id: 'student-1',
          studentProfile: {
            className: 'DHKTPM18A',
            cohort: 'K18',
            phone: '0900000001',
            publishedFields: ['phone'],
          },
        }),
      }),
      findOneAndUpdate: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue({}) }),
      updateOne: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue({}) }),
    };
    const repository = new ProgramClassesRepository(
      programModel as never,
      enrollmentModel as never,
      userModel as never,
      {} as never,
      { startSession: jest.fn().mockResolvedValue(session) } as never,
    );

    await expect(repository.findClass('class-1')).resolves.toMatchObject({
      _id: 'class-1',
      code: 'SE18A',
      programId: 'program-1',
    });
    await expect(repository.createClass('program-1', 'SE18A', 'Dup', 20)).rejects.toMatchObject({
      status: 409,
    });

    const created = await repository.createClass('program-1', 'se18b', 'Lớp SE18B', 30);
    expect(created).toMatchObject({ capacity: 30, code: 'SE18B', programId: 'program-1' });
    expect(programModel.updateOne).toHaveBeenCalledWith(
      { _id: 'program-1' },
      { $push: { classes: expect.objectContaining({ capacity: 30, code: 'SE18B' }) } },
      { session },
    );

    const updated = await repository.updateClass('class-1', { isAnnounced: true }, 'program-1');
    expect(updated).toMatchObject({ _id: 'class-1', isAnnounced: true, programId: 'program-1' });
    expect(programModel.updateOne).toHaveBeenCalledWith(
      { _id: 'program-1', 'classes._id': 'class-1' },
      { $set: expect.objectContaining({ 'classes.$.isAnnounced': true }) },
      { session },
    );

    await expect(repository.deleteClass('class-1', 'program-1')).resolves.toMatchObject({
      _id: 'class-1',
      programId: 'program-1',
    });
    expect(programModel.updateOne).toHaveBeenCalledWith(
      { _id: 'program-1' },
      { $pull: { classes: { _id: 'class-1' } } },
      { session },
    );

    await expect(repository.findProfile('student-1')).resolves.toMatchObject({
      accountId: 'student-1',
      className: 'DHKTPM18A',
      phone: '0900000001',
    });
    await repository.updateStudent('student-1', { name: 'New Name', phone: '0911111111' });
    expect(userModel.updateOne).toHaveBeenCalledWith(
      { _id: 'student-1' },
      { $set: { name: 'New Name' } },
    );
    expect(userModel.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: 'student-1', studentProfile: { $ne: null } },
      { $set: { 'studentProfile.fullName': 'New Name', 'studentProfile.phone': '0911111111' } },
      { returnDocument: 'after' },
    );
  });

  it('creates a class with capacity and audits that capacity', async () => {
    const created = {
      _id: 'class-1',
      capacity: 32,
      code: 'SE18A',
      name: 'SE 18A',
      programId: 'program-1',
    };
    const repository = {
      createAudit: jest.fn().mockResolvedValue(undefined),
      createClass: jest.fn().mockResolvedValue(created),
      findProgram: jest
        .fn()
        .mockResolvedValue({ _id: 'program-1', facultyCode: 'FIT', majorCode: 'SE' }),
    };
    const service = new ProgramClassesService(repository as never);

    await expect(
      service.createClass(majorHead, 'program-1', {
        capacity: 32,
        code: 'se18a',
        name: ' SE 18A ',
      } as never),
    ).resolves.toEqual(created);
    expect(repository.createClass).toHaveBeenCalledWith('program-1', 'SE18A', 'SE 18A', 32);
    expect(repository.createAudit).toHaveBeenCalledWith(
      expect.objectContaining({ afterState: created, beforeState: null }),
    );
  });

  it('rejects a capacity below active enrollment and does not audit a change', async () => {
    const repository = {
      countEnrollmentsInClass: jest.fn().mockResolvedValue(26),
      createAudit: jest.fn(),
      findClass: jest.fn().mockResolvedValue({
        _id: 'class-1',
        capacity: 32,
        programId: 'program-1',
      }),
      findProgram: jest
        .fn()
        .mockResolvedValue({ _id: 'program-1', facultyCode: 'FIT', majorCode: 'SE' }),
      updateClass: jest.fn(),
    };
    const service = new ProgramClassesService(repository as never);

    await expect(
      service.updateClass(majorHead, 'program-1', 'class-1', { capacity: 25 } as never),
    ).rejects.toMatchObject({
      response: {
        code: 'PROGRAM_CLASS_CAPACITY_BELOW_ENROLLMENT',
        memberCount: 26,
        requestedCapacity: 25,
      },
    });
    expect(repository.updateClass).not.toHaveBeenCalled();
    expect(repository.createAudit).not.toHaveBeenCalled();
  });

  it('updates capacity and audits the before and after class state', async () => {
    const before = { _id: 'class-1', capacity: 25, programId: 'program-1' };
    const after = { ...before, capacity: 32 };
    const repository = {
      countEnrollmentsInClass: jest.fn().mockResolvedValue(26),
      createAudit: jest.fn().mockResolvedValue(undefined),
      findClass: jest.fn().mockResolvedValue(before),
      findProgram: jest
        .fn()
        .mockResolvedValue({ _id: 'program-1', facultyCode: 'FIT', majorCode: 'SE' }),
      updateClass: jest.fn().mockResolvedValue(after),
    };
    const service = new ProgramClassesService(repository as never);

    await expect(
      service.updateClass(majorHead, 'program-1', 'class-1', { capacity: 32 } as never),
    ).resolves.toEqual(after);
    expect(repository.updateClass).toHaveBeenCalledWith(
      'class-1',
      {
        capacity: 32,
        code: undefined,
        name: undefined,
      },
      'program-1',
    );
    expect(repository.createAudit).toHaveBeenCalledWith(
      expect.objectContaining({ afterState: after, beforeState: before }),
    );
  });

  it('shows a student only their own private details and classmates published fields', async () => {
    const repository = {
      findActiveEnrollmentForStudent: jest.fn().mockResolvedValue({
        _id: 'enrollment-1',
        classId: '01991f90-5f6b-7000-8000-000000000002',
        programId: '01991f90-5f6b-7000-8000-000000000001',
        status: 'ACTIVE',
      }),
      findClass: jest.fn().mockResolvedValue({
        _id: '01991f90-5f6b-7000-8000-000000000002',
        programId: '01991f90-5f6b-7000-8000-000000000001',
      }),
      findProgram: jest.fn().mockResolvedValue({
        _id: '01991f90-5f6b-7000-8000-000000000001',
        facultyCode: 'FIT',
        majorCode: 'SE',
      }),
      listClassEnrollments: jest.fn().mockResolvedValue({
        items: [
          {
            enrollment: {
              _id: 'enrollment-1',
              classId: 'class-1',
              programId: '01991f90-5f6b-7000-8000-000000000001',
              status: 'ACTIVE',
            },
            profile: { phone: '0900000001' },
            user: {
              _id: student.id,
              institutionalCode: 'student-1',
              institutionalEmail: 'student@example.edu.vn',
              name: 'Student One',
            },
          },
          {
            enrollment: {
              _id: 'enrollment-2',
              classId: 'class-1',
              programId: '01991f90-5f6b-7000-8000-000000000001',
              status: 'ACTIVE',
            },
            profile: { phone: '0900000002', publishedFields: ['phone'] },
            user: {
              _id: '01991f90-5f6b-7000-8000-000000000005',
              institutionalCode: 'student-2',
              institutionalEmail: 'student-2@example.edu.vn',
              name: 'Student Two',
            },
          },
        ],
        total: 2,
      }),
    };
    const service = new ProgramClassesService(repository as never);

    const result = await service.listClassStudents(
      student,
      '01991f90-5f6b-7000-8000-000000000001',
      '01991f90-5f6b-7000-8000-000000000002',
      {},
    );

    expect(result.items[0]).toMatchObject({
      institutionalEmail: 'student@example.edu.vn',
      phone: '0900000001',
    });
    expect(result.items[1]).toMatchObject({ phone: '0900000002' });
    expect(result.items[1]).not.toHaveProperty('institutionalEmail');
  });

  it('returns the student own class with a minimal DTO and no admin fields', async () => {
    const repository = {
      findActiveEnrollment: jest.fn().mockResolvedValue({
        _id: 'enrollment-1',
        classId: '01991f90-5f6b-7000-8000-000000000002',
        programId: '01991f90-5f6b-7000-8000-000000000001',
        status: 'ACTIVE',
        studentId: student.id,
      }),
      findClass: jest.fn().mockResolvedValue({
        _id: '01991f90-5f6b-7000-8000-000000000002',
        capacity: 40,
        code: 'SE18A',
        isAnnounced: true,
        name: 'Lop SE18A',
        programId: '01991f90-5f6b-7000-8000-000000000001',
      }),
      findProgram: jest.fn().mockResolvedValue({
        _id: '01991f90-5f6b-7000-8000-000000000001',
        code: 'FIT_SE_K18',
        entryCohortCode: 'K18',
        facultyCode: 'FIT',
        majorCode: 'SE',
        name: 'Ky su tai nang K18',
      }),
    };
    const service = new ProgramClassesService(repository as never);

    const result = await service.getMyClass(student);

    expect(result).toMatchObject({
      class: { code: 'SE18A', id: '01991f90-5f6b-7000-8000-000000000002', name: 'Lop SE18A' },
      enrollmentId: 'enrollment-1',
      program: { id: '01991f90-5f6b-7000-8000-000000000001', name: 'Ky su tai nang K18' },
    });
    expect(result.class).toHaveProperty('capacity', 40);
    expect(result.program).not.toHaveProperty('facultyCode');
  });

  it('hides class from student when class is not announced yet in getMyClass', async () => {
    const repository = {
      findActiveEnrollment: jest.fn().mockResolvedValue({
        _id: 'enrollment-1',
        classId: '01991f90-5f6b-7000-8000-000000000002',
        programId: '01991f90-5f6b-7000-8000-000000000001',
        status: 'ACTIVE',
        studentId: student.id,
      }),
      findClass: jest.fn().mockResolvedValue({
        _id: '01991f90-5f6b-7000-8000-000000000002',
        capacity: 40,
        code: 'SE18A',
        isAnnounced: false,
        name: 'Lop SE18A',
        programId: '01991f90-5f6b-7000-8000-000000000001',
      }),
      findProgram: jest.fn().mockResolvedValue({
        _id: '01991f90-5f6b-7000-8000-000000000001',
        name: 'Ky su tai nang K18',
      }),
    };
    const service = new ProgramClassesService(repository as never);

    const result = await service.getMyClass(student);

    expect(result.class).toBeNull();
    expect(result.enrollmentId).toBe('enrollment-1');
  });

  it('shows class to student when class is announced even if admission cycle proposal is not published yet in getMyClass', async () => {
    const repository = {
      findActiveEnrollment: jest.fn().mockResolvedValue({
        _id: 'enrollment-1',
        classId: '01991f90-5f6b-7000-8000-000000000002',
        entryCycleId: 'cycle-1',
        programId: '01991f90-5f6b-7000-8000-000000000001',
        status: 'ACTIVE',
        studentId: student.id,
      }),
      findClass: jest.fn().mockResolvedValue({
        _id: '01991f90-5f6b-7000-8000-000000000002',
        capacity: 40,
        code: 'SE18A',
        isAnnounced: true,
        name: 'Lop SE18A',
        programId: '01991f90-5f6b-7000-8000-000000000001',
      }),
      findProgram: jest.fn().mockResolvedValue({
        _id: '01991f90-5f6b-7000-8000-000000000001',
        code: 'FIT_SE_K18',
        entryCohortCode: 'K18',
        name: 'Ky su tai nang K18',
      }),
      isEnrollmentPublished: jest.fn().mockResolvedValue(false),
    };
    const service = new ProgramClassesService(repository as never);

    const result = await service.getMyClass(student);

    expect(result.class).toEqual({
      capacity: 40,
      code: 'SE18A',
      id: '01991f90-5f6b-7000-8000-000000000002',
      name: 'Lop SE18A',
    });
    expect(result.isAnnounced).toBe(true);
    expect(result.program?.name).toBe('Ky su tai nang K18');
  });

  it('hides enrollment and program from student when admission cycle is not published yet in getMyClass', async () => {
    const repository = {
      findActiveEnrollment: jest.fn().mockResolvedValue({
        _id: 'enrollment-1',
        classId: '01991f90-5f6b-7000-8000-000000000002',
        entryCycleId: 'cycle-1',
        programId: '01991f90-5f6b-7000-8000-000000000001',
        status: 'ACTIVE',
        studentId: student.id,
      }),
      isEnrollmentPublished: jest.fn().mockResolvedValue(false),
    };
    const service = new ProgramClassesService(repository as never);

    const result = await service.getMyClass(student);

    expect(result).toEqual({
      class: null,
      enrollmentId: null,
      program: null,
    });
  });

  it('hides classes from student in listClasses when admission cycle is not published yet', async () => {
    const repository = {
      findProgram: jest.fn().mockResolvedValue({ _id: 'program-1' }),
      findActiveEnrollmentForStudent: jest.fn().mockResolvedValue({
        _id: 'enrollment-1',
        classId: 'class-1',
        entryCycleId: 'cycle-1',
        programId: 'program-1',
        status: 'ACTIVE',
        studentId: student.id,
      }),
      isEnrollmentPublished: jest.fn().mockResolvedValue(false),
      listClasses: jest.fn().mockResolvedValue([{ _id: 'class-1', isAnnounced: true }]),
    };
    const service = new ProgramClassesService(repository as never);

    const result = await service.listClasses(student, 'program-1');

    expect(result).toEqual([]);
    expect(repository.listClasses).not.toHaveBeenCalled();
  });

  it('returns null class and program when the student has no active enrollment', async () => {
    const repository = { findActiveEnrollment: jest.fn().mockResolvedValue(null) };
    const service = new ProgramClassesService(repository as never);

    await expect(service.getMyClass(student)).resolves.toMatchObject({
      class: null,
      enrollmentId: null,
      program: null,
    });
  });

  it('returns removedInfo when the student was removed from a class', async () => {
    const repository = {
      findActiveEnrollment: jest.fn().mockResolvedValue(null),
      findClass: jest.fn().mockResolvedValue({ _id: 'class-1', name: 'Lớp KSTN K18' }),
      findLatestRemovedEnrollment: jest.fn().mockResolvedValue({
        _id: 'enrollment-1',
        lastClassId: 'class-1',
        programId: 'program-1',
        status: 'REMOVED',
      }),
      findProgram: jest.fn().mockResolvedValue({ _id: 'program-1', name: 'Kỹ sư tài năng' }),
    };
    const service = new ProgramClassesService(repository as never);

    await expect(service.getMyClass(student)).resolves.toMatchObject({
      class: null,
      enrollmentId: 'enrollment-1',
      program: { id: 'program-1', name: 'Kỹ sư tài năng' },
      removedInfo: {
        className: 'Lớp KSTN K18',
        programName: 'Kỹ sư tài năng',
      },
    });
  });

  it('rejects non-students from the own-class endpoints', async () => {
    const repository = { findActiveEnrollment: jest.fn() };
    const service = new ProgramClassesService(repository as never);

    await expect(service.getMyClass(majorHead)).rejects.toMatchObject({ status: 403 });
    await expect(service.listMyClassMembers(majorHead, {})).rejects.toMatchObject({ status: 403 });
    expect(repository.findActiveEnrollment).not.toHaveBeenCalled();
  });

  it('scopes own-class members to the student enrollment class', async () => {
    const repository = {
      findActiveEnrollment: jest.fn().mockResolvedValue({
        _id: 'enrollment-1',
        classId: '01991f90-5f6b-7000-8000-000000000002',
        programId: '01991f90-5f6b-7000-8000-000000000001',
        status: 'ACTIVE',
        studentId: student.id,
      }),
      findClass: jest.fn().mockResolvedValue({
        _id: '01991f90-5f6b-7000-8000-000000000002',
        isAnnounced: true,
      }),
      listClassEnrollments: jest.fn().mockResolvedValue({
        items: [
          {
            enrollment: {
              _id: 'enrollment-2',
              classId: '01991f90-5f6b-7000-8000-000000000002',
              programId: '01991f90-5f6b-7000-8000-000000000001',
              status: 'ACTIVE',
            },
            profile: { phone: '0900000002' },
            user: {
              _id: '01991f90-5f6b-7000-8000-000000000005',
              institutionalCode: 'student-2',
              institutionalEmail: 'student-2@example.edu.vn',
              name: 'Student Two',
            },
          },
        ],
        total: 1,
      }),
    };
    const service = new ProgramClassesService(repository as never);

    const result = await service.listMyClassMembers(student, {});

    expect(repository.listClassEnrollments).toHaveBeenCalledWith(
      '01991f90-5f6b-7000-8000-000000000002',
      1,
      20,
      undefined,
    );
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).not.toHaveProperty('institutionalEmail');
    expect(result.items[0]).not.toHaveProperty('phone');
  });

  it('returns empty items in listMyClassMembers when admission cycle is not published yet', async () => {
    const repository = {
      findActiveEnrollment: jest.fn().mockResolvedValue({
        _id: 'enrollment-1',
        classId: '01991f90-5f6b-7000-8000-000000000002',
        entryCycleId: 'cycle-1',
        programId: '01991f90-5f6b-7000-8000-000000000001',
        status: 'ACTIVE',
        studentId: student.id,
      }),
      isEnrollmentPublished: jest.fn().mockResolvedValue(false),
    };
    const service = new ProgramClassesService(repository as never);

    const result = await service.listMyClassMembers(student, {});

    expect(result.items).toEqual([]);
    expect(result.pagination.total).toBe(0);
  });

  it('enforces privacy for the student viewer themselves in listMyClassMembers', async () => {
    const repository = {
      findActiveEnrollment: jest.fn().mockResolvedValue({
        _id: 'enrollment-1',
        classId: '01991f90-5f6b-7000-8000-000000000002',
        programId: '01991f90-5f6b-7000-8000-000000000001',
        status: 'ACTIVE',
        studentId: student.id,
      }),
      findClass: jest.fn().mockResolvedValue({
        _id: '01991f90-5f6b-7000-8000-000000000002',
        isAnnounced: true,
      }),
      listClassEnrollments: jest.fn().mockResolvedValue({
        items: [
          {
            enrollment: {
              _id: 'enrollment-1',
              classId: '01991f90-5f6b-7000-8000-000000000002',
              programId: '01991f90-5f6b-7000-8000-000000000001',
              status: 'ACTIVE',
            },
            profile: {
              className: 'DHKTPM18BTT',
              phone: '0889323138',
              publishedFields: ['institutionalEmail'],
            },
            user: {
              _id: student.id,
              institutionalCode: '22684551',
              institutionalEmail: '22684551.hao@student.iuh.edu.vn',
              name: 'Student Self',
            },
          },
        ],
        total: 1,
      }),
    };
    const service = new ProgramClassesService(repository as never);

    const result = await service.listMyClassMembers(student, {});

    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toHaveProperty('institutionalEmail', '22684551.hao@student.iuh.edu.vn');
    expect(result.items[0]).toHaveProperty('className', 'DHKTPM18BTT');
    expect(result.items[0]).not.toHaveProperty('phone');
  });

  it('includes phone when student published it in listMyClassMembers', async () => {
    const repository = {
      findActiveEnrollment: jest.fn().mockResolvedValue({
        _id: 'enrollment-1',
        classId: '01991f90-5f6b-7000-8000-000000000002',
        programId: '01991f90-5f6b-7000-8000-000000000001',
        status: 'ACTIVE',
        studentId: student.id,
      }),
      findClass: jest.fn().mockResolvedValue({
        _id: '01991f90-5f6b-7000-8000-000000000002',
        isAnnounced: true,
      }),
      listClassEnrollments: jest.fn().mockResolvedValue({
        items: [
          {
            enrollment: {
              _id: 'enrollment-1',
              classId: '01991f90-5f6b-7000-8000-000000000002',
              programId: '01991f90-5f6b-7000-8000-000000000001',
              status: 'ACTIVE',
            },
            profile: {
              className: 'DHKTPM18BTT',
              phone: '0889323138',
              publishedFields: ['institutionalEmail', 'phone'],
            },
            user: {
              _id: student.id,
              institutionalCode: '22684551',
              institutionalEmail: '22684551.hao@student.iuh.edu.vn',
              name: 'Student Self',
            },
          },
        ],
        total: 1,
      }),
    };
    const service = new ProgramClassesService(repository as never);

    const result = await service.listMyClassMembers(student, {});

    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toHaveProperty('phone', '0889323138');
  });

  it('returns avatarUrl when student has an avatar in listMyClassMembers', async () => {
    const repository = {
      findActiveEnrollment: jest.fn().mockResolvedValue({
        _id: 'enrollment-1',
        classId: '01991f90-5f6b-7000-8000-000000000002',
        programId: '01991f90-5f6b-7000-8000-000000000001',
        status: 'ACTIVE',
        studentId: student.id,
      }),
      findClass: jest.fn().mockResolvedValue({
        _id: '01991f90-5f6b-7000-8000-000000000002',
        isAnnounced: true,
      }),
      listClassEnrollments: jest.fn().mockResolvedValue({
        items: [
          {
            enrollment: {
              _id: 'enrollment-1',
              classId: '01991f90-5f6b-7000-8000-000000000002',
              programId: '01991f90-5f6b-7000-8000-000000000001',
              status: 'ACTIVE',
            },
            profile: null,
            user: {
              _id: student.id,
              avatarUrl: '/api/auth/avatar/student-id-1',
              institutionalCode: '22684551',
              institutionalEmail: '22684551.hao@student.iuh.edu.vn',
              name: 'Student Self',
            },
          },
        ],
        total: 1,
      }),
    };
    const service = new ProgramClassesService(repository as never);

    const result = await service.listMyClassMembers(student, {});

    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toHaveProperty('avatarUrl', '/api/auth/avatar/student-id-1');
  });
});
