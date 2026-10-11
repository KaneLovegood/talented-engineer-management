export { uploadAvatar } from './avatar.api';
export { apiClient } from './http-client';
export {
  changePassword,
  resendForgotPasswordOtp,
  resetForgotPassword,
  verifyForgotPasswordOtp,
  verifyStudentForgotPassword,
} from './password-recovery.api';
export type {
  ChangePasswordInput,
  ResetForgotPasswordInput,
  VerifyStudentForgotPasswordInput,
  VerifyStudentForgotPasswordResponse,
} from './password-recovery.api';
export { parseRetryAfterSeconds } from './retry-after';
export {
  getCurrentUser,
  getAuthSessionSnapshot,
  login,
  logout,
  subscribeToAuthSession,
} from './session.api';
export type { AuthSessionSnapshot } from './session.api';
export {
  getStudentMajors,
  registerStudent,
  resendStudentRegistrationOtp,
  verifyStudentRegistration,
} from './student-registration.api';
export type {
  StudentMajor,
  StudentRegistrationInput,
  StudentRegistrationResponse,
} from './student-registration.api';
export { getApiErrorMessage } from '@/lib/api-error';
