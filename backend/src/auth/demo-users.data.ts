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
    facultyCodes: ['FIT'],
    majorCodes: ['SE'],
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
  {
    institutionalCode: 'faculty.eee.demo',
    facultyCodes: ['FEE'],
    name: 'Phan Quốc Quản trị Điện',
    institutionalEmail: 'faculty.eee.demo@iuh.edu.vn',
    role: 'FACULTY_ADMINISTRATOR',
  },
  {
    institutionalCode: '23456712',
    facultyCodes: ['FIT'],
    majorCodes: ['SE'],
    programCodes: ['KSTN-SE'],
    name: 'Phạm Gia Huy',
    institutionalEmail: '23456712.giahuy@student.iuh.edu.vn',
    role: 'STUDENT',
  },
  {
    institutionalCode: '23456713',
    facultyCodes: ['FIT'],
    majorCodes: ['SE'],
    programCodes: ['KSTN-SE'],
    name: 'Nguyễn Minh Anh',
    institutionalEmail: '23456713.minhanh@student.iuh.edu.vn',
    role: 'STUDENT',
  },
  {
    institutionalCode: '23456714',
    facultyCodes: ['FIT'],
    majorCodes: ['SE'],
    programCodes: ['KSTN-SE'],
    name: 'Trần Thanh Sơn',
    institutionalEmail: '23456714.thanhson@student.iuh.edu.vn',
    role: 'STUDENT',
  },
  {
    institutionalCode: '23456715',
    facultyCodes: ['FIT'],
    majorCodes: ['IT'],
    name: 'Lê Thu Hà',
    institutionalEmail: '23456715.thuha@student.iuh.edu.vn',
    role: 'STUDENT',
  },
  {
    institutionalCode: '23456716',
    facultyCodes: ['FIT'],
    majorCodes: ['IT'],
    name: 'Vũ Quang Huy',
    institutionalEmail: '23456716.quanghuy@student.iuh.edu.vn',
    role: 'STUDENT',
  },
  {
    institutionalCode: '22456717',
    facultyCodes: ['FIT'],
    majorCodes: ['SE'],
    programCodes: ['KSTN-SE'],
    name: 'Đỗ Ngọc Mai',
    institutionalEmail: '22456717.ngocmai@student.iuh.edu.vn',
    role: 'STUDENT',
  },
];
