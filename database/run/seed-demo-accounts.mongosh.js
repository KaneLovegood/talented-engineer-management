/*
 * Demo accounts — MongoDB Playground / mongosh.
 *
 * Select the target database, paste this file, then run it.
 * The script upserts by institutionalCode, so it is safe to run again.
 *
 * Password for every account: Demo@123
 */

const users = db.getCollection('users');
const passwordHash = '$2b$12$ODQx4I7zKe/aRDxci.w76u9FJnCtCv4dr7fB/EWczfU6t5vrQD/22';
const now = new Date();

const demoUsers = [
  {
    institutionalCode: 'admin.demo',
    institutionalEmail: 'admin.demo@iuh.edu.vn',
    facultyCodes: [],
    majorCodes: [],
    programCodes: [],
    name: 'Quản trị hệ thống',
    role: 'SYSTEM_ADMINISTRATOR',
  },
  {
    institutionalCode: 'faculty.demo',
    institutionalEmail: 'faculty.demo@iuh.edu.vn',
    facultyCodes: ['FIT'],
    majorCodes: [],
    programCodes: [],
    name: 'Quản trị khoa',
    role: 'FACULTY_ADMINISTRATOR',
  },
  {
    institutionalCode: 'major.demo',
    institutionalEmail: 'major.demo@iuh.edu.vn',
    facultyCodes: ['FIT'],
    majorCodes: ['SE'],
    programCodes: [],
    name: 'Chủ nhiệm ngành',
    role: 'MAJOR_HEAD',
  },
  {
    institutionalCode: 'kstn-coordinator.demo',
    institutionalEmail: 'kstn-coordinator.demo@iuh.edu.vn',
    facultyCodes: ['FIT'],
    majorCodes: [],
    programCodes: ['KSTN-SE'],
    name: 'Người phụ trách KSTN',
    role: 'KSTN_PROGRAM_COORDINATOR',
  },
  {
    institutionalCode: 'student.demo',
    institutionalEmail: 'student.demo@iuh.edu.vn',
    facultyCodes: ['FIT'],
    majorCodes: ['SE'],
    programCodes: [],
    name: 'Sinh viên',
    role: 'STUDENT',
  },
  {
    institutionalCode: 'school-leadership.demo',
    institutionalEmail: 'school-leadership.demo@iuh.edu.vn',
    facultyCodes: [],
    majorCodes: [],
    programCodes: [],
    name: 'Ban lãnh đạo nhà trường',
    role: 'SCHOOL_LEADERSHIP',
  },
  {
    institutionalCode: 'academic-affairs.demo',
    institutionalEmail: 'academic-affairs.demo@iuh.edu.vn',
    facultyCodes: [],
    majorCodes: [],
    programCodes: [],
    name: 'Đại diện phòng đào tạo',
    role: 'ACADEMIC_AFFAIRS_REPRESENTATIVE',
  },
  {
    institutionalCode: 'faculty-leadership.demo',
    institutionalEmail: 'faculty-leadership.demo@iuh.edu.vn',
    facultyCodes: ['FIT'],
    majorCodes: [],
    programCodes: [],
    name: 'Đại diện ban lãnh đạo khoa',
    role: 'FACULTY_LEADERSHIP_REPRESENTATIVE',
  },
];

users.createIndex({ institutionalCode: 1 }, { name: 'uq_users_institutional_code', unique: true });
users.createIndex({ institutionalEmail: 1 }, { name: 'uq_users_institutional_email', unique: true });

const result = users.bulkWrite(
  demoUsers.map((user) => ({
    updateOne: {
      filter: { institutionalCode: user.institutionalCode },
      update: {
        $set: {
          ...user,
          passwordHash,
          status: 'ACTIVE',
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      upsert: true,
    },
  })),
);

printjson({
  message: 'Demo accounts created or updated.',
  password: 'Demo@123',
  accountCount: demoUsers.length,
  matched: result.matchedCount,
  modified: result.modifiedCount,
  inserted: result.upsertedCount,
});
