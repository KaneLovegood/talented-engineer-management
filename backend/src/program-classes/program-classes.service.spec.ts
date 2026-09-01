import { Test } from '@nestjs/testing';

import type { AuthUser } from '../auth/auth.types';

import { ProgramClassesRepository } from './program-classes.repository';
import { ProgramClassesService } from './program-classes.service';

class InMemoryProgramClassesRepository {
  readonly classes = [
    {
      _id: '01991f90-5f6b-7000-8000-000000000002',
      programId: '01991f90-5f6b-7000-8000-000000000001',
    },
  ];
  readonly enrollments = [
    {
      _id: '01991f90-5f6b-7000-8000-000000000003',
      classId: null as string | null,
      programId: '01991f90-5f6b-7000-8000-000000000001',
      status: 'ACTIVE',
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

  async moveEnrollment(
    enrollmentId: string,
    expectedClassId: string | null,
    classId: string | null,
  ) {
    const enrollment = await this.findEnrollment(enrollmentId);
    if (!enrollment || enrollment.classId !== expectedClassId) return null;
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
      providers: [
        ProgramClassesService,
        { provide: ProgramClassesRepository, useValue: {} },
      ],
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
});
