import type { PersonType, RoleCode } from '../auth/auth.types';

export interface OwnProfile {
  userId: string;
  personType: PersonType;
  name: string;
  email: string;
  institutionalCode: string;
  roleCodes: RoleCode[];
  status: 'ACTIVE' | 'DISABLED';
  facultyCodes: string[];
  majorCodes: string[];
  programIds: string[];
  createdAt: string | null;
  phone: string | null;
  dateOfBirth: string | null;
  avatarUrl: string | null;
  student: {
    studentCode: string;
    majorId: string;
    cohort: string;
  } | null;
}
