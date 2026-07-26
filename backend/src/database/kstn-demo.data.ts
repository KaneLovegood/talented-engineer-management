import type { RoleCode } from '../auth/auth.types';

export interface DemoAccount {
  email: string;
  id: string;
  name: string;
  role: RoleCode;
  username: string;
}

export interface DemoStudent {
  currentUniversityYear: number;
  majorId: number;
  userId: string;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    username: 'admin.demo',
    email: 'admin.demo@iuh.edu.vn',
    name: 'Nguyễn Minh Quản trị',
    role: 'SYSTEM_ADMINISTRATOR',
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    username: 'faculty.demo',
    email: 'faculty.demo@iuh.edu.vn',
    name: 'Trần Thị Khoa',
    role: 'FACULTY_ADMINISTRATOR',
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    username: 'major.demo',
    email: 'major.demo@iuh.edu.vn',
    name: 'Lê Hoàng Nam',
    role: 'MAJOR_HEAD',
  },
  {
    id: '00000000-0000-4000-8000-000000000004',
    username: 'kstn-coordinator.demo',
    email: 'kstn-coordinator.demo@iuh.edu.vn',
    name: 'Ngô Quốc Điều phối KSTN',
    role: 'KSTN_PROGRAM_COORDINATOR',
  },
  {
    id: '00000000-0000-4000-8000-000000000005',
    username: 'school-leadership.demo',
    email: 'school-leadership.demo@iuh.edu.vn',
    name: 'Võ Thanh Hiệu trưởng',
    role: 'SCHOOL_LEADERSHIP',
  },
  {
    id: '00000000-0000-4000-8000-000000000006',
    username: 'academic-affairs.demo',
    email: 'academic-affairs.demo@iuh.edu.vn',
    name: 'Đặng Thu Đào tạo',
    role: 'ACADEMIC_AFFAIRS_REPRESENTATIVE',
  },
  {
    id: '00000000-0000-4000-8000-000000000007',
    username: 'faculty-leadership.demo',
    email: 'faculty-leadership.demo@iuh.edu.vn',
    name: 'Bùi Mỹ Đại diện lãnh đạo khoa',
    role: 'FACULTY_LEADERSHIP_REPRESENTATIVE',
  },
  {
    id: '00000000-0000-4000-8000-000000000008',
    username: 'faculty.eee.demo',
    email: 'faculty.eee.demo@iuh.edu.vn',
    name: 'Phan Quốc Quản trị Điện',
    role: 'FACULTY_ADMINISTRATOR',
  },
  {
    id: '00000000-0000-4000-8000-000000000101',
    username: '23456712',
    email: '23456712.giahuy@student.iuh.edu.vn',
    name: 'Phạm Gia Huy',
    role: 'STUDENT',
  },
  {
    id: '00000000-0000-4000-8000-000000000102',
    username: '23456713',
    email: '23456713.minhanh@student.iuh.edu.vn',
    name: 'Nguyễn Minh Anh',
    role: 'STUDENT',
  },
  {
    id: '00000000-0000-4000-8000-000000000103',
    username: '23456714',
    email: '23456714.thanhson@student.iuh.edu.vn',
    name: 'Trần Thanh Sơn',
    role: 'STUDENT',
  },
  {
    id: '00000000-0000-4000-8000-000000000104',
    username: '23456715',
    email: '23456715.thuha@student.iuh.edu.vn',
    name: 'Lê Thu Hà',
    role: 'STUDENT',
  },
  {
    id: '00000000-0000-4000-8000-000000000105',
    username: '23456716',
    email: '23456716.quanghuy@student.iuh.edu.vn',
    name: 'Vũ Quang Huy',
    role: 'STUDENT',
  },
  {
    id: '00000000-0000-4000-8000-000000000106',
    username: '22456717',
    email: '22456717.ngocmai@student.iuh.edu.vn',
    name: 'Đỗ Ngọc Mai',
    role: 'STUDENT',
  },
];

export const DEMO_STUDENTS: DemoStudent[] = [
  {
    userId: '00000000-0000-4000-8000-000000000101',
    majorId: 2001,
    currentUniversityYear: 3,
  },
  {
    userId: '00000000-0000-4000-8000-000000000102',
    majorId: 2001,
    currentUniversityYear: 3,
  },
  {
    userId: '00000000-0000-4000-8000-000000000103',
    majorId: 2001,
    currentUniversityYear: 3,
  },
  {
    userId: '00000000-0000-4000-8000-000000000104',
    majorId: 2002,
    currentUniversityYear: 2,
  },
  {
    userId: '00000000-0000-4000-8000-000000000105',
    majorId: 2002,
    currentUniversityYear: 2,
  },
  {
    userId: '00000000-0000-4000-8000-000000000106',
    majorId: 2001,
    currentUniversityYear: 4,
  },
];

export const DEMO_APPLICATIONS = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    studentId: DEMO_STUDENTS[0].userId,
    batchId: 4001,
    status: 'PUBLISHED',
    result: 'ADMITTED',
    totalScore: 18,
    rank: 1,
    universityYear: 2,
    kstnYear: null,
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    studentId: DEMO_STUDENTS[1].userId,
    batchId: 4001,
    status: 'PUBLISHED',
    result: 'ADMITTED',
    totalScore: 15,
    rank: 2,
    universityYear: 2,
    kstnYear: null,
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    studentId: DEMO_STUDENTS[2].userId,
    batchId: 4001,
    status: 'PUBLISHED',
    result: 'ADMITTED',
    totalScore: 10,
    rank: 3,
    universityYear: 2,
    kstnYear: null,
  },
  {
    id: '10000000-0000-4000-8000-000000000004',
    studentId: DEMO_STUDENTS[3].userId,
    batchId: 4001,
    status: 'PUBLISHED',
    result: 'NOT_ADMITTED',
    totalScore: 8,
    rank: 4,
    universityYear: 2,
    kstnYear: null,
  },
  {
    id: '10000000-0000-4000-8000-000000000005',
    studentId: DEMO_STUDENTS[4].userId,
    batchId: 4001,
    status: 'REJECTED',
    result: 'DISQUALIFIED',
    totalScore: 0,
    rank: null,
    universityYear: 2,
    kstnYear: null,
  },
  {
    id: '10000000-0000-4000-8000-000000000006',
    studentId: DEMO_STUDENTS[0].userId,
    batchId: 4002,
    status: 'UNDER_REVIEW',
    result: 'PENDING',
    totalScore: null,
    rank: null,
    universityYear: 3,
    kstnYear: 1,
  },
  {
    id: '10000000-0000-4000-8000-000000000007',
    studentId: DEMO_STUDENTS[1].userId,
    batchId: 4002,
    status: 'NEEDS_SUPPLEMENT',
    result: 'NEEDS_SUPPLEMENT',
    totalScore: null,
    rank: null,
    universityYear: 3,
    kstnYear: 1,
  },
  {
    id: '10000000-0000-4000-8000-000000000008',
    studentId: DEMO_STUDENTS[2].userId,
    batchId: 4002,
    status: 'SCORED',
    result: 'PENDING',
    totalScore: 12,
    rank: null,
    universityYear: 3,
    kstnYear: 1,
  },
  {
    id: '10000000-0000-4000-8000-000000000009',
    studentId: DEMO_STUDENTS[3].userId,
    batchId: 4003,
    status: 'DRAFT',
    result: 'PENDING',
    totalScore: null,
    rank: null,
    universityYear: 2,
    kstnYear: null,
  },
  {
    id: '10000000-0000-4000-8000-000000000010',
    studentId: DEMO_STUDENTS[4].userId,
    batchId: 4003,
    status: 'SUBMITTED',
    result: 'PENDING',
    totalScore: null,
    rank: null,
    universityYear: 2,
    kstnYear: null,
  },
  {
    id: '10000000-0000-4000-8000-000000000011',
    studentId: DEMO_STUDENTS[5].userId,
    batchId: 4004,
    status: 'PUBLISHED',
    result: 'COMPLETED',
    totalScore: 20,
    rank: 1,
    universityYear: 4,
    kstnYear: 3,
  },
] as const;

export const ACHIEVEMENT_OBJECT_IDS = {
  student101Gpa: '67a000000000000000000001',
  student101Publication: '67a000000000000000000002',
  student101Language: '67a000000000000000000003',
  student102Gpa: '67a000000000000000000004',
  student102Research: '67a000000000000000000005',
  student103Gpa: '67a000000000000000000006',
  student103Award: '67a000000000000000000007',
  student104Gpa: '67a000000000000000000008',
  student104Competition: '67a000000000000000000009',
  student105Gpa: '67a00000000000000000000a',
  student105Language: '67a00000000000000000000b',
  student106Gpa: '67a00000000000000000000c',
  student106Publication: '67a00000000000000000000d',
} as const;
