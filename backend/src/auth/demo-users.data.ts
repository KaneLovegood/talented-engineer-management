import type { RoleCode } from './auth.types';

export const DEMO_PASSWORD = 'Demo@123';
export const BCRYPT_COST = 12;

export interface DemoUser {
  facultyCodes?: string[];
  institutionalEmail: string;
  institutionalCode: string;
  majorCodes?: string[];
  name: string;
  programCodes?: string[];
  role: RoleCode;
}

export const DEMO_USERS: DemoUser[] = [
  {
    institutionalCode: 'admin.demo',
    name: 'Nguyễn Minh Quản trị',
    institutionalEmail: 'admin.demo@iuh.edu.vn',
    role: 'SYSTEM_ADMINISTRATOR',
  },
  {
    institutionalCode: 'faculty.demo',
    facultyCodes: ['FIT'],
    name: 'Trần Thị Khoa',
    institutionalEmail: 'faculty.demo@iuh.edu.vn',
    role: 'FACULTY_ADMINISTRATOR',
  },
  {
    institutionalCode: 'major.demo',
    facultyCodes: ['FIT'],
    majorCodes: ['SE'],
    name: 'Lê Hoàng Nam',
    institutionalEmail: 'major.demo@iuh.edu.vn',
    role: 'MAJOR_HEAD',
  },
  {
    institutionalCode: 'student.demo',
    majorCodes: ['SE'],
    programCodes: ['KSTN-SE'],
    name: 'Phạm Gia Huy',
    institutionalEmail: 'student.demo@iuh.edu.vn',
    role: 'STUDENT',
  },
  {
    institutionalCode: 'school-leadership.demo',
    name: 'Võ Thanh Hiệu trưởng',
    institutionalEmail: 'school-leadership.demo@iuh.edu.vn',
    role: 'SCHOOL_LEADERSHIP',
  },
  {
    institutionalCode: 'academic-affairs.demo',
    name: 'Đặng Thu Đào tạo',
    institutionalEmail: 'academic-affairs.demo@iuh.edu.vn',
    role: 'ACADEMIC_AFFAIRS_REPRESENTATIVE',
  },
  {
    institutionalCode: 'kstn-coordinator.demo',
    facultyCodes: ['FIT'],
    programCodes: ['KSTN-SE'],
    name: 'Ngô Quốc Điều phối KSTN',
    institutionalEmail: 'kstn-coordinator.demo@iuh.edu.vn',
    role: 'KSTN_PROGRAM_COORDINATOR',
  },
  {
    institutionalCode: 'faculty-leadership.demo',
    facultyCodes: ['FIT'],
    name: 'Bùi Mỹ Đại diện lãnh đạo khoa',
    institutionalEmail: 'faculty-leadership.demo@iuh.edu.vn',
    role: 'FACULTY_LEADERSHIP_REPRESENTATIVE',
  },
];
