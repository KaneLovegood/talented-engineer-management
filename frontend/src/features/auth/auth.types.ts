export interface AuthUser {
  createdAt: string | null;
  email: string;
  facultyCodes: string[];
  id: string;
  institutionalCode: string;
  majorCodes: string[];
  name: string;
  programCodes: string[];
  roleCodes: string[];
}

export interface LoginInput {
  identifier: string;
  password: string;
}

export interface AuthResponse {
  user: AuthUser;
}
