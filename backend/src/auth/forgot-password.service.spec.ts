import { HttpException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { compare, hash } from 'bcrypt';
import nodemailer from 'nodemailer';

import { ForgotPasswordService } from './forgot-password.service';
import type { ForgotPasswordStore, PendingForgotPassword } from './forgot-password.store';
import type { AuthSessionsRepository } from './repositories/auth-sessions.repository';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn().mockImplementation((val) => Promise.resolve(`hashed_${val}`)),
}));

jest.mock('nodemailer', () => ({
  createTransport: jest.fn().mockReturnValue({
    sendMail: jest.fn().mockResolvedValue({ messageId: 'test-message-id' }),
  }),
}));

describe('ForgotPasswordService', () => {
  let service: ForgotPasswordService;
  let mockStore: jest.Mocked<ForgotPasswordStore>;
  let mockConfigService: jest.Mocked<ConfigService>;
  let mockAuthSessionsRepo: jest.Mocked<AuthSessionsRepository>;
  let mockAuthUserModel: any;
  let mockStudentModel: any;

  const mockUser = {
    _id: 'user-123',
    institutionalCode: '20012345',
    institutionalEmail: '20012345.a@student.iuh.edu.vn',
    name: 'Nguyễn Văn A',
    passwordHash: 'old-hash',
    role: 'STUDENT',
    status: 'ACTIVE',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (compare as jest.Mock).mockResolvedValue(true);

    mockStore = {
      createPending: jest.fn().mockResolvedValue(undefined),
      deletePending: jest.fn().mockResolvedValue(undefined),
      getPending: jest.fn(),
      incrementAttempts: jest.fn().mockResolvedValue(1),
      releaseHourlyEmail: jest.fn().mockResolvedValue(undefined),
      reserveHourlyEmail: jest.fn().mockResolvedValue(true),
      setResendCooldown: jest.fn().mockResolvedValue(true),
      updatePending: jest.fn().mockResolvedValue(undefined),
    } as any;

    mockConfigService = {
      get: jest.fn().mockImplementation((key: string) => {
        if (key === 'SMTP_URL') {
          return 'smtp://test.smtp:587';
        }
        if (key === 'SMTP_FROM') {
          return 'KSTN IUH <noreply@iuh.edu.vn>';
        }
        return undefined;
      }),
      getOrThrow: jest.fn(),
    } as any;

    mockAuthSessionsRepo = {
      revokeAllForUser: jest.fn().mockResolvedValue(undefined),
    } as any;

    mockAuthUserModel = {
      findById: jest.fn(),
      findByIdAndUpdate: jest.fn(),
      findOne: jest.fn(),
    };

    mockStudentModel = {
      findOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      }),
    };

    service = new ForgotPasswordService(
      mockStore,
      mockConfigService,
      mockAuthSessionsRepo,
      mockAuthUserModel,
      mockStudentModel,
    );
  });

  describe('verifyStudentAndSendOtp', () => {
    it('sends OTP and returns resetToken when information is valid', async () => {
      mockAuthUserModel.findOne.mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockUser),
        }),
      });
      mockStudentModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          accountId: 'user-123',
          fullName: 'Nguyễn Văn A',
          studentCode: '20012345',
        }),
      });

      const result = await service.verifyStudentAndSendOtp({
        email: '20012345.a@student.iuh.edu.vn',
        fullName: 'Nguyễn Văn A',
        studentCode: '20012345',
      });

      expect(result.resetToken).toBeDefined();
      expect(result.email).toBe('20012345.a@student.iuh.edu.vn');
      expect(result.message).toContain('Nếu thông tin chính xác');
      expect(mockStore.createPending).toHaveBeenCalledTimes(1);
      expect(nodemailer.createTransport).toHaveBeenCalled();
    });

    it('returns neutral response and does not send email if student account does not exist (anti-enumeration)', async () => {
      mockAuthUserModel.findOne.mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(null),
        }),
      });
      mockStudentModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      const result = await service.verifyStudentAndSendOtp({
        email: 'unknown@student.iuh.edu.vn',
        fullName: 'Nguyễn Văn A',
        studentCode: '99999999',
      });

      expect(result.resetToken).toBeDefined();
      expect(result.message).toContain('Nếu thông tin chính xác');
      expect(mockStore.createPending).toHaveBeenCalledWith(
        result.resetToken,
        expect.objectContaining({ userId: '' }),
        300,
      );
      expect(nodemailer.createTransport().sendMail).not.toHaveBeenCalled();
    });

    it('returns neutral response if account is disabled (anti-enumeration)', async () => {
      mockAuthUserModel.findOne.mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({ ...mockUser, status: 'DISABLED' }),
        }),
      });

      const result = await service.verifyStudentAndSendOtp({
        email: '20012345.a@student.iuh.edu.vn',
        fullName: 'Nguyễn Văn A',
        studentCode: '20012345',
      });

      expect(result.resetToken).toBeDefined();
      expect(result.message).toContain('Nếu thông tin chính xác');
      expect(nodemailer.createTransport().sendMail).not.toHaveBeenCalled();
    });

    it('returns neutral response if email does not match registered institutionalEmail (anti-enumeration)', async () => {
      mockAuthUserModel.findOne.mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockUser),
        }),
      });

      const result = await service.verifyStudentAndSendOtp({
        email: 'wrong.email@student.iuh.edu.vn',
        fullName: 'Nguyễn Văn A',
        studentCode: '20012345',
      });

      expect(result.resetToken).toBeDefined();
      expect(result.message).toContain('Nếu thông tin chính xác');
      expect(nodemailer.createTransport().sendMail).not.toHaveBeenCalled();
    });

    it('returns neutral response if fullName does not match (anti-enumeration)', async () => {
      mockAuthUserModel.findOne.mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockUser),
        }),
      });
      mockStudentModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      const result = await service.verifyStudentAndSendOtp({
        email: '20012345.a@student.iuh.edu.vn',
        fullName: 'Trần Văn B',
        studentCode: '20012345',
      });

      expect(result.resetToken).toBeDefined();
      expect(result.message).toContain('Nếu thông tin chính xác');
      expect(nodemailer.createTransport().sendMail).not.toHaveBeenCalled();
    });

    it('rejects with 429 when hourly limit is reached for valid user', async () => {
      mockAuthUserModel.findOne.mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockUser),
        }),
      });
      mockStudentModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });
      mockStore.reserveHourlyEmail.mockResolvedValue(false);

      await expect(
        service.verifyStudentAndSendOtp({
          email: '20012345.a@student.iuh.edu.vn',
          fullName: 'Nguyễn Văn A',
          studentCode: '20012345',
        }),
      ).rejects.toBeInstanceOf(HttpException);
    });
  });

  describe('verifyOtp', () => {
    const pendingData: PendingForgotPassword = {
      attempts: 0,
      createdAt: Date.now(),
      email: '20012345.a@student.iuh.edu.vn',
      fullName: 'Nguyễn Văn A',
      otpHash: 'hashed_123456',
      studentCode: '20012345',
      userId: 'user-123',
      verified: false,
    };

    it('verifies valid OTP successfully and marks verified with cleared otpHash for one-time use', async () => {
      mockStore.getPending.mockResolvedValue(pendingData);
      (compare as jest.Mock).mockResolvedValue(true);

      const result = await service.verifyOtp({
        otp: '123456',
        resetToken: 'token-abc',
      });

      expect(result.success).toBe(true);
      expect(result.resetToken).toBe('token-abc');
      expect(mockStore.updatePending).toHaveBeenCalledWith(
        'token-abc',
        { otpHash: '', verified: true },
        900,
      );
    });

    it('returns success immediately if already verified', async () => {
      mockStore.getPending.mockResolvedValue({ ...pendingData, verified: true });

      const result = await service.verifyOtp({
        otp: '123456',
        resetToken: 'token-abc',
      });

      expect(result.success).toBe(true);
      expect(compare).not.toHaveBeenCalled();
    });

    it('rejects if token not found or expired', async () => {
      mockStore.getPending.mockResolvedValue(null);

      await expect(
        service.verifyOtp({
          otp: '123456',
          resetToken: 'expired-token',
        }),
      ).rejects.toThrow('Yêu cầu đặt lại mật khẩu đã hết hạn');
    });

    it('rejects dummy anti-enumeration record and increments attempts', async () => {
      mockStore.getPending.mockResolvedValue({ ...pendingData, userId: '' });
      mockStore.incrementAttempts.mockResolvedValue(1);

      await expect(
        service.verifyOtp({
          otp: '123456',
          resetToken: 'token-dummy',
        }),
      ).rejects.toThrow('Mã OTP không chính xác. Bạn còn 4 lần thử.');

      expect(mockStore.incrementAttempts).toHaveBeenCalledWith('token-dummy');
    });

    it('rejects if OTP does not match and increments attempts', async () => {
      mockStore.getPending.mockResolvedValue(pendingData);
      (compare as jest.Mock).mockResolvedValue(false);
      mockStore.incrementAttempts.mockResolvedValue(2);

      await expect(
        service.verifyOtp({
          otp: '000000',
          resetToken: 'token-abc',
        }),
      ).rejects.toThrow('Mã OTP không chính xác. Bạn còn 3 lần thử.');
    });

    it('deletes pending if attempt limit (5) is reached', async () => {
      mockStore.getPending.mockResolvedValue(pendingData);
      (compare as jest.Mock).mockResolvedValue(false);
      mockStore.incrementAttempts.mockResolvedValue(5);

      await expect(
        service.verifyOtp({
          otp: '000000',
          resetToken: 'token-abc',
        }),
      ).rejects.toThrow('Bạn đã nhập sai mã OTP quá 5 lần');

      expect(mockStore.deletePending).toHaveBeenCalledWith('token-abc');
    });
  });

  describe('resendOtp', () => {
    const pendingData: PendingForgotPassword = {
      attempts: 0,
      createdAt: Date.now(),
      email: '20012345.a@student.iuh.edu.vn',
      fullName: 'Nguyễn Văn A',
      otpHash: 'hashed_123456',
      studentCode: '20012345',
      userId: 'user-123',
      verified: false,
    };

    it('resends new OTP successfully', async () => {
      mockStore.getPending.mockResolvedValue(pendingData);
      mockStore.setResendCooldown.mockResolvedValue(true);
      mockStore.reserveHourlyEmail.mockResolvedValue(true);

      const result = await service.resendOtp({ resetToken: 'token-abc' });

      expect(result.success).toBe(true);
      expect(mockStore.updatePending).toHaveBeenCalled();
    });

    it('rejects if cooldown is active', async () => {
      mockStore.getPending.mockResolvedValue(pendingData);
      mockStore.setResendCooldown.mockResolvedValue(false);

      await expect(service.resendOtp({ resetToken: 'token-abc' })).rejects.toBeInstanceOf(
        HttpException,
      );
    });

    it('rejects if already verified', async () => {
      mockStore.getPending.mockResolvedValue({ ...pendingData, verified: true });

      await expect(service.resendOtp({ resetToken: 'token-abc' })).rejects.toThrow(
        'Mã OTP đã được xác thực thành công',
      );
    });
  });

  describe('resetPassword', () => {
    const verifiedPendingData: PendingForgotPassword = {
      attempts: 0,
      createdAt: Date.now(),
      email: '20012345.a@student.iuh.edu.vn',
      fullName: 'Nguyễn Văn A',
      otpHash: 'hashed_123456',
      studentCode: '20012345',
      userId: 'user-123',
      verified: true,
    };

    it('resets password, revokes sessions, and clears pending', async () => {
      mockStore.getPending.mockResolvedValue(verifiedPendingData);
      mockAuthUserModel.findByIdAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ ...mockUser, passwordHash: 'new-hash' }),
      });

      const result = await service.resetPassword({
        confirmPassword: 'newPassword123',
        password: 'newPassword123',
        resetToken: 'token-abc',
      });

      expect(result.success).toBe(true);
      expect(hash).toHaveBeenCalledWith('newPassword123', 12);
      expect(mockAuthUserModel.findByIdAndUpdate).toHaveBeenCalled();
      expect(mockAuthSessionsRepo.revokeAllForUser).toHaveBeenCalledWith('user-123');
      expect(mockStore.deletePending).toHaveBeenCalledWith('token-abc');
    });

    it('rejects if password and confirmPassword do not match', async () => {
      await expect(
        service.resetPassword({
          confirmPassword: 'differentPassword',
          password: 'newPassword123',
          resetToken: 'token-abc',
        }),
      ).rejects.toThrow('Mật khẩu xác nhận không khớp.');
    });

    it('rejects if password is under 8 characters', async () => {
      await expect(
        service.resetPassword({
          confirmPassword: 'short',
          password: 'short',
          resetToken: 'token-abc',
        }),
      ).rejects.toThrow('Mật khẩu phải có ít nhất 8 ký tự.');
    });

    it('rejects if reset session has not been verified with OTP', async () => {
      mockStore.getPending.mockResolvedValue({
        ...verifiedPendingData,
        verified: false,
      });

      await expect(
        service.resetPassword({
          confirmPassword: 'newPassword123',
          password: 'newPassword123',
          resetToken: 'token-abc',
        }),
      ).rejects.toThrow('Phiên đặt lại mật khẩu không hợp lệ');
    });
  });
});
