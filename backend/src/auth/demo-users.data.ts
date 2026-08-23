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
    name: 'Quản trị hệ thống',
    institutionalEmail: 'admin.demo@iuh.edu.vn',
    role: 'SYSTEM_ADMINISTRATOR',
  },
  {
    institutionalCode: 'faculty.demo',
    facultyCodes: ['FIT'],
    name: 'Quản trị khoa',
    institutionalEmail: 'faculty.demo@iuh.edu.vn',
    role: 'FACULTY_ADMINISTRATOR',
  },
  {
    institutionalCode: 'major.demo',
    facultyCodes: ['FIT'],
    majorCodes: ['SE'],
    name: 'Chủ nhiệm ngành',
    institutionalEmail: 'major.demo@iuh.edu.vn',
    role: 'MAJOR_HEAD',
  },
  {
    institutionalCode: 'student.demo',
    facultyCodes: ['FIT'],
    majorCodes: ['SE'],
    name: 'Sinh viên',
    institutionalEmail: 'student.demo@iuh.edu.vn',
    role: 'STUDENT',
  },
  {
    institutionalCode: 'school-leadership.demo',
    name: 'Ban lãnh đạo nhà trường',
    institutionalEmail: 'school-leadership.demo@iuh.edu.vn',
    role: 'SCHOOL_LEADERSHIP',
  },
  {
    institutionalCode: 'academic-affairs.demo',
    name: 'Đại diện phòng đào tạo',
    institutionalEmail: 'academic-affairs.demo@iuh.edu.vn',
    role: 'ACADEMIC_AFFAIRS_REPRESENTATIVE',
  },
  {
    institutionalCode: 'kstn-coordinator.demo',
    facultyCodes: ['FIT'],
    majorCodes: ['SE'],
    programCodes: ['KSTN-SE'],
    name: 'Người phụ trách KSTN 1',
    institutionalEmail: 'kstn-coordinator.demo@iuh.edu.vn',
    role: 'KSTN_PROGRAM_COORDINATOR',
  },
  {
    institutionalCode: 'kstn-coordinator2.demo',
    facultyCodes: ['FIT'],
    majorCodes: ['SE'],
    programCodes: [],
    name: 'Người phụ trách KSTN 2',
    institutionalEmail: 'kstn-coordinator2.demo@iuh.edu.vn',
    role: 'KSTN_PROGRAM_COORDINATOR',
  },
  {
    institutionalCode: 'faculty-leadership.demo',
    facultyCodes: ['FIT'],
    name: 'Đại diện ban lãnh đạo khoa',
    institutionalEmail: 'faculty-leadership.demo@iuh.edu.vn',
    role: 'FACULTY_LEADERSHIP_REPRESENTATIVE',
  },
];
