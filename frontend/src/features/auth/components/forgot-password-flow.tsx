'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Eye, EyeOff, LoaderCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import {
  resendForgotPasswordOtp,
  resetForgotPassword,
  verifyForgotPasswordOtp,
  verifyStudentForgotPassword,
} from '@/features/auth/api/auth.api';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

// Step 1 schema: Check student info
const studentInfoSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập địa chỉ email.')
    .email('Định dạng email không hợp lệ.')
    .max(254, 'Email quá dài.'),
  fullName: z.string().trim().min(2, 'Vui lòng nhập họ và tên.').max(120, 'Họ và tên quá dài.'),
  studentCode: z
    .string()
    .trim()
    .min(2, 'Vui lòng nhập mã số sinh viên.')
    .max(32, 'Mã số sinh viên quá dài.'),
});

type StudentInfoValues = z.infer<typeof studentInfoSchema>;

// Step 3 schema: New password
const newPasswordSchema = z
  .object({
    confirmPassword: z.string().min(1, 'Vui lòng nhập lại mật khẩu mới.'),
    password: z.string().min(8, 'Mật khẩu phải có ít nhất 8 ký tự.').max(128, 'Mật khẩu quá dài.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp.',
    path: ['confirmPassword'],
  });

type NewPasswordValues = z.infer<typeof newPasswordSchema>;

export function ForgotPasswordFlow() {
  const router = useRouter();

  // Step state: 1 = Check student, 2 = Verify OTP, 3 = Reset password
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Flow data
  const [resetToken, setResetToken] = useState<string>('');
  const [studentEmail, setStudentEmail] = useState<string>('');

  // Step 2 OTP state
  const [otp, setOtp] = useState<string>('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpTimerSeconds, setOtpTimerSeconds] = useState<number>(300);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState<boolean>(false);
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [isResending, setIsResending] = useState<boolean>(false);

  // Step 1 & 3 UI states
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);

  // Forms
  const {
    formState: { errors: infoErrors, isSubmitting: isCheckingInfo },
    handleSubmit: handleInfoSubmit,
    register: registerInfo,
  } = useForm<StudentInfoValues>({
    defaultValues: {
      email: '',
      fullName: '',
      studentCode: '',
    },
    resolver: zodResolver(studentInfoSchema as never),
  });

  const {
    formState: { errors: passwordErrors, isSubmitting: isResettingPassword },
    handleSubmit: handlePasswordSubmit,
    register: registerPassword,
  } = useForm<NewPasswordValues>({
    defaultValues: {
      confirmPassword: '',
      password: '',
    },
    resolver: zodResolver(newPasswordSchema as never),
  });

  // OTP Countdown timer for Step 2
  useEffect(() => {
    if (step !== 2 || otpTimerSeconds <= 0) {
      return;
    }
    const timer = window.setInterval(() => {
      setOtpTimerSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, otpTimerSeconds]);

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) {
      return;
    }
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  // Handle Step 1 submit: "Kiểm tra"
  const onCheckInfo = handleInfoSubmit(async (values) => {
    setServerError(null);
    try {
      const response = await verifyStudentForgotPassword(values);
      setResetToken(response.resetToken);
      setStudentEmail(response.email);
      setOtp('');
      setOtpError(null);
      setOtpTimerSeconds(300);
      setResendCooldown(60);
      setStep(2);
      notification.success('Thông tin hợp lệ! Mã OTP đã được gửi về email của bạn.');
    } catch (error) {
      setServerError(
        getApiErrorMessage(error, {
          fallback: 'Thông tin sinh viên không chính xác hoặc không tồn tại.',
        }),
      );
    }
  });

  // Handle Step 2 submit: Verify OTP
  const onVerifyOtp = async () => {
    if (!resetToken || !/^\d{6}$/.test(otp)) {
      setOtpError('Vui lòng nhập đủ 6 chữ số OTP.');
      return;
    }

    setOtpError(null);
    setIsVerifyingOtp(true);
    try {
      await verifyForgotPasswordOtp({ otp, resetToken });
      setStep(3);
      setServerError(null);
      notification.success('Xác thực OTP thành công. Vui lòng tạo mật khẩu mới.');
    } catch (error) {
      setOtpError(
        getApiErrorMessage(error, {
          fallback: 'Mã OTP không chính xác hoặc đã hết hạn.',
        }),
      );
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  // Handle Step 2: Resend OTP
  const onResendOtp = async () => {
    if (!resetToken || resendCooldown > 0) {
      return;
    }

    setOtpError(null);
    setIsResending(true);
    try {
      await resendForgotPasswordOtp({ resetToken });
      setOtpTimerSeconds(300);
      setResendCooldown(60);
      setOtp('');
      notification.success('Mã OTP mới đã được gửi đến email của bạn.');
    } catch (error) {
      setOtpError(
        getApiErrorMessage(error, {
          fallback: 'Không thể gửi lại mã OTP lúc này. Vui lòng thử lại sau.',
        }),
      );
    } finally {
      setIsResending(false);
    }
  };

  // Handle Step 3 submit: "Đặt lại mật khẩu"
  const onResetPassword = handlePasswordSubmit(async (values) => {
    setServerError(null);
    try {
      await resetForgotPassword({
        confirmPassword: values.confirmPassword,
        password: values.password,
        resetToken,
      });

      notification.success('Đặt lại mật khẩu thành công! Vui lòng đăng nhập với mật khẩu mới.');
      router.replace('/login');
    } catch (error) {
      setServerError(
        getApiErrorMessage(error, {
          fallback: 'Không thể đặt lại mật khẩu. Vui lòng thử lại.',
        }),
      );
    }
  });

  const otpMinutes = Math.floor(otpTimerSeconds / 60)
    .toString()
    .padStart(2, '0');
  const otpSeconds = (otpTimerSeconds % 60).toString().padStart(2, '0');

  return (
    <div className="mt-6 space-y-6">
      {/* STEP 1: KIỂM TRA THÔNG TIN */}
      {step === 1 && (
        <form className="space-y-4" noValidate onSubmit={onCheckInfo}>
          <div>
            <label
              htmlFor="studentCode"
              className="text-fg-muted mb-1.5 block text-xs font-semibold tracking-[0.05em]"
            >
              Mã số sinh viên
            </label>
            <input
              id="studentCode"
              type="text"
              autoComplete="username"
              placeholder="Ví dụ: 20012345"
              aria-describedby={infoErrors.studentCode ? 'studentCode-error' : undefined}
              aria-invalid={Boolean(infoErrors.studentCode)}
              disabled={isCheckingInfo}
              className="border-line-strong text-fg placeholder:text-fg-muted/70 focus:border-accent-strong focus:ring-accent/20 disabled:bg-surface-2 aria-invalid:border-danger aria-invalid:ring-danger/20 h-10 w-full rounded border bg-white px-3 text-sm outline-none focus:ring-2 disabled:cursor-not-allowed"
              {...registerInfo('studentCode')}
            />
            {infoErrors.studentCode ? (
              <p id="studentCode-error" className="text-danger mt-1.5 text-[13px] leading-[18px]">
                {infoErrors.studentCode.message}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="fullName"
              className="text-fg-muted mb-1.5 block text-xs font-semibold tracking-[0.05em]"
            >
              Họ và tên
            </label>
            <input
              id="fullName"
              type="text"
              autoComplete="name"
              placeholder="Ví dụ: Nguyễn Văn A"
              aria-describedby={infoErrors.fullName ? 'fullName-error' : undefined}
              aria-invalid={Boolean(infoErrors.fullName)}
              disabled={isCheckingInfo}
              className="border-line-strong text-fg placeholder:text-fg-muted/70 focus:border-accent-strong focus:ring-accent/20 disabled:bg-surface-2 aria-invalid:border-danger aria-invalid:ring-danger/20 h-10 w-full rounded border bg-white px-3 text-sm outline-none focus:ring-2 disabled:cursor-not-allowed"
              {...registerInfo('fullName')}
            />
            {infoErrors.fullName ? (
              <p id="fullName-error" className="text-danger mt-1.5 text-[13px] leading-[18px]">
                {infoErrors.fullName.message}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="email"
              className="text-fg-muted mb-1.5 block text-xs font-semibold tracking-[0.05em]"
            >
              Email đăng ký
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="Ví dụ: 20012345.a@student.iuh.edu.vn"
              aria-describedby={infoErrors.email ? 'email-error' : undefined}
              aria-invalid={Boolean(infoErrors.email)}
              disabled={isCheckingInfo}
              className="border-line-strong text-fg placeholder:text-fg-muted/70 focus:border-accent-strong focus:ring-accent/20 disabled:bg-surface-2 aria-invalid:border-danger aria-invalid:ring-danger/20 h-10 w-full rounded border bg-white px-3 text-sm outline-none focus:ring-2 disabled:cursor-not-allowed"
              {...registerInfo('email')}
            />
            {infoErrors.email ? (
              <p id="email-error" className="text-danger mt-1.5 text-[13px] leading-[18px]">
                {infoErrors.email.message}
              </p>
            ) : null}
          </div>

          {serverError ? (
            <p
              role="alert"
              className="bg-danger-soft text-danger rounded px-3 py-2 text-[13px] leading-[18px]"
            >
              {serverError}
            </p>
          ) : null}

          <Button
            type="submit"
            disabled={isCheckingInfo}
            className="bg-accent-strong hover:bg-accent focus-visible:border-accent focus-visible:ring-accent/30 active:hover:bg-accent-strong h-10 w-full rounded px-4 text-sm font-medium text-white shadow-sm"
          >
            {isCheckingInfo ? (
              <>
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                Đang kiểm tra...
              </>
            ) : (
              'Kiểm tra'
            )}
          </Button>
        </form>
      )}

      {/* STEP 2: NHẬP MÃ OTP */}
      {step === 2 && (
        <div className="space-y-5">
          <p className="text-fg-muted text-center text-sm">
            Mã OTP đã được gửi đến <strong className="text-accent">{studentEmail}</strong>.
          </p>
          <div>
            <label
              htmlFor="otp"
              className="text-fg-muted mb-1.5 block text-xs font-semibold tracking-[0.05em]"
            >
              Mã OTP
            </label>
            <input
              id="otp"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  otp.length === 6 &&
                  !isVerifyingOtp &&
                  otpTimerSeconds > 0
                ) {
                  e.preventDefault();
                  void onVerifyOtp();
                }
              }}
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-invalid={Boolean(otpError)}
              className="border-line-strong focus:border-accent-strong focus:ring-accent/20 h-12 w-full rounded border px-3 text-center font-mono text-xl tracking-[0.45em] outline-none focus:ring-2"
            />
          </div>
          <p className="text-fg-muted text-center text-sm">
            Mã có hiệu lực:{' '}
            <strong>
              {otpMinutes}:{otpSeconds}
            </strong>
          </p>
          {otpError ? (
            <p role="alert" className="bg-danger-soft text-danger rounded px-3 py-2 text-sm">
              {otpError}
            </p>
          ) : null}
          <Button
            type="button"
            onClick={() => void onVerifyOtp()}
            disabled={isVerifyingOtp || otp.length !== 6 || otpTimerSeconds === 0}
            className="bg-accent-strong hover:bg-accent h-10 w-full rounded text-white"
          >
            {isVerifyingOtp ? (
              <>
                <LoaderCircle aria-hidden="true" className="animate-spin" /> Đang xác thực
              </>
            ) : (
              'Xác nhận'
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => void onResendOtp()}
            disabled={isResending || resendCooldown > 0}
            className="border-accent-strong text-accent-strong h-10 w-full rounded"
          >
            {isResending
              ? 'Đang gửi lại...'
              : resendCooldown > 0
                ? `Gửi lại sau (${resendCooldown}s)`
                : 'Gửi lại mã'}
          </Button>
        </div>
      )}

      {/* STEP 3: ĐẶT LẠI MẬT KHẨU MỚI */}
      {step === 3 && (
        <form className="space-y-4" noValidate onSubmit={onResetPassword}>
          <div>
            <label
              htmlFor="new-password"
              className="text-fg-muted mb-1.5 block text-xs font-semibold tracking-[0.05em]"
            >
              Mật khẩu mới
            </label>
            <div className="relative">
              <input
                id="new-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Tối thiểu 8 ký tự"
                aria-describedby={passwordErrors.password ? 'new-password-error' : undefined}
                aria-invalid={Boolean(passwordErrors.password)}
                disabled={isResettingPassword}
                className="border-line-strong text-fg placeholder:text-fg-muted/70 focus:border-accent-strong focus:ring-accent/20 disabled:bg-surface-2 aria-invalid:border-danger aria-invalid:ring-danger/20 h-10 w-full rounded border bg-white px-3 pr-10 text-sm outline-none focus:ring-2 disabled:cursor-not-allowed"
                {...registerPassword('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={isResettingPassword}
                className="text-fg-subtle hover:text-fg disabled:text-line-strong absolute top-1/2 right-3 -translate-y-1/2 transition disabled:cursor-not-allowed"
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {passwordErrors.password ? (
              <p id="new-password-error" className="text-danger mt-1.5 text-[13px] leading-[18px]">
                {passwordErrors.password.message}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="confirm-password"
              className="text-fg-muted mb-1.5 block text-xs font-semibold tracking-[0.05em]"
            >
              Xác nhận mật khẩu mới
            </label>
            <div className="relative">
              <input
                id="confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Nhập lại mật khẩu mới"
                aria-describedby={
                  passwordErrors.confirmPassword ? 'confirm-password-error' : undefined
                }
                aria-invalid={Boolean(passwordErrors.confirmPassword)}
                disabled={isResettingPassword}
                className="border-line-strong text-fg placeholder:text-fg-muted/70 focus:border-accent-strong focus:ring-accent/20 disabled:bg-surface-2 aria-invalid:border-danger aria-invalid:ring-danger/20 h-10 w-full rounded border bg-white px-3 pr-10 text-sm outline-none focus:ring-2 disabled:cursor-not-allowed"
                {...registerPassword('confirmPassword')}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                disabled={isResettingPassword}
                className="text-fg-subtle hover:text-fg disabled:text-line-strong absolute top-1/2 right-3 -translate-y-1/2 transition disabled:cursor-not-allowed"
                aria-label={showConfirmPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showConfirmPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {passwordErrors.confirmPassword ? (
              <p
                id="confirm-password-error"
                className="text-danger mt-1.5 text-[13px] leading-[18px]"
              >
                {passwordErrors.confirmPassword.message}
              </p>
            ) : null}
          </div>

          {serverError ? (
            <p
              role="alert"
              className="bg-danger-soft text-danger rounded px-3 py-2 text-[13px] leading-[18px]"
            >
              {serverError}
            </p>
          ) : null}

          <Button
            type="submit"
            disabled={isResettingPassword}
            className="bg-accent-strong hover:bg-accent focus-visible:border-accent focus-visible:ring-accent/30 active:hover:bg-accent-strong h-10 w-full rounded px-4 text-sm font-medium text-white shadow-sm"
          >
            {isResettingPassword ? (
              <>
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                Đang đặt lại mật khẩu...
              </>
            ) : (
              'Đặt lại mật khẩu'
            )}
          </Button>
        </form>
      )}

      {/* Return to Login link */}
      {step !== 2 && (
        <div className="border-line/60 border-t pt-4 text-center">
          <Link
            href="/login"
            className="text-fg-muted hover:text-accent-strong inline-flex items-center gap-1.5 text-xs font-semibold transition-colors"
          >
            <ArrowLeft className="size-3.5" /> Quay lại trang đăng nhập
          </Link>
        </div>
      )}
    </div>
  );
}
