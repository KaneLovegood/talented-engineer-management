export { uploadAvatar } from './avatar.api';
export { apiClient } from './http-client';
export type {
  ChangePasswordInput,
  ResetForgotPasswordInput,
  VerifyStudentForgotPasswordInput,
  VerifyStudentForgotPasswordResponse,
} from './password-recovery.api';
export {
  changePassword,
  resendForgotPasswordOtp,
  resetForgotPassword,
  verifyForgotPasswordOtp,
  verifyStudentForgotPassword,
} from './password-recovery.api';
export { parseRetryAfterSeconds } from './retry-after';
export type { AuthSessionSnapshot } from './session.api';
export {
  getAuthSessionSnapshot,
  getCurrentUser,
  login,
  logout,
  subscribeToAuthSession,
} from './session.api';
export type {
  StudentMajor,
  StudentRegistrationInput,
  StudentRegistrationResponse,
} from './student-registration.api';
export {
  getStudentMajors,
  registerStudent,
  resendStudentRegistrationOtp,
  verifyStudentRegistration,
} from './student-registration.api';
export { getApiErrorMessage } from '@/lib/api-error';
