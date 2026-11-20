import { apiClient } from './http-client';

export interface VerifyStudentForgotPasswordInput {
  captchaToken?: string;
  email: string;
  fullName: string;
  studentCode: string;
}

export interface VerifyStudentForgotPasswordResponse {
  email: string;
  message?: string;
  resetToken: string;
}

export interface ResetForgotPasswordInput {
  confirmPassword: string;
  password: string;
  resetToken: string;
}

export function verifyStudentForgotPassword(
  input: VerifyStudentForgotPasswordInput,
): Promise<VerifyStudentForgotPasswordResponse> {
  return apiClient
    .post<VerifyStudentForgotPasswordResponse>('/auth/forgot-password/verify-student', input)
    .then((response) => response.data);
}

export function verifyForgotPasswordOtp(input: {
  otp: string;
  resetToken: string;
}): Promise<{ resetToken: string; success: boolean }> {
  return apiClient
    .post<{ resetToken: string; success: boolean }>('/auth/forgot-password/verify-otp', input)
    .then((response) => response.data);
}

export function resendForgotPasswordOtp(input: {
  resetToken: string;
}): Promise<{ success: boolean }> {
  return apiClient
    .post<{ success: boolean }>('/auth/forgot-password/resend-otp', input)
    .then((response) => response.data);
}

export function resetForgotPassword(
  input: ResetForgotPasswordInput,
): Promise<{ message: string; success: boolean }> {
  return apiClient
    .post<{ message: string; success: boolean }>('/auth/forgot-password/reset', input)
    .then((response) => response.data);
}

export interface ChangePasswordInput {
  confirmPassword: string;
  currentPassword: string;
  newPassword: string;
}

export function changePassword(
  input: ChangePasswordInput,
): Promise<{ message: string; success: boolean }> {
  return apiClient
    .post<{ message: string; success: boolean }>('/auth/change-password', input)
    .then((response) => response.data);
}
