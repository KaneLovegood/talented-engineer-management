import { apiClient } from './http-client';

export interface StudentMajor {
  code: string;
  facultyCode: string;
  facultyName?: string;
  id: string;
  name: string;
}

export interface StudentRegistrationInput {
  captchaToken?: string;
  cohort: string;
  confirmPassword: string;
  email?: string;
  fullName: string;
  majorId: string;
  password: string;
  specialization?: string;
  studentCode: string;
}

export interface StudentRegistrationResponse {
  cohort: string;
  email: string;
  registrationToken: string;
}

export function getStudentMajors(): Promise<StudentMajor[]> {
  return apiClient.get<StudentMajor[]>('/majors').then((response) => response.data);
}

export function registerStudent(
  input: StudentRegistrationInput,
): Promise<StudentRegistrationResponse> {
  return apiClient
    .post<StudentRegistrationResponse>('/auth/student/register', input)
    .then((response) => response.data);
}

export function verifyStudentRegistration(registrationToken: string, otp: string): Promise<void> {
  return apiClient.post('/auth/student/register/verify', { registrationToken, otp });
}

export function resendStudentRegistrationOtp(registrationToken: string): Promise<void> {
  return apiClient.post('/auth/student/register/resend-otp', { registrationToken });
}
