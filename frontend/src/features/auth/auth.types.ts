export interface AuthUser {
  createdAt: string | null;
  email: string;
  id: string;
  institutionalCode: string;
  name: string;
  roleCodes: string[];
}

export interface LoginInput {
  identifier: string;
  password: string;
}

export interface AuthResponse {
  user: AuthUser;
}
