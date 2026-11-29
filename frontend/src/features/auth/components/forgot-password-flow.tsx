'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Eye, EyeOff, LoaderCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import {
  resendForgotPasswordOtp,
  resetForgotPassword,
  verifyForgotPasswordOtp,
  verifyStudentForgotPassword,
} from '@/features/auth/api/auth.api';
import { sanitizeFullName } from '@/features/auth/utils/name-sanitizer.util';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

import {
  newPasswordSchema,
  type NewPasswordValues,
  studentInfoSchema,
  type StudentInfoValues,
} from './forgot-password-schemas';
import { ForgotPasswordStepOtp } from './forgot-password-step-otp';
import { TurnstileCaptcha, type TurnstileCaptchaRef } from './turnstile-captcha';

interface ForgotPasswordFlowProps {
  turnstileSiteKey?: string;
}

export function ForgotPasswordFlow({ turnstileSiteKey }: ForgotPasswordFlowProps = {}) {
  const router = useRouter();
  const captchaRef = useRef<TurnstileCaptchaRef>(null);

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
  const [isVerifyingCaptcha, setIsVerifyingCaptcha] = useState<boolean>(false);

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

    let captchaToken: string;
    setIsVerifyingCaptcha(true);
    try {
      if (!captchaRef.current) {
        throw new Error('Không thể khởi tạo xác thực bảo mật Cloudflare Turnstile.');
      }
      captchaToken = await captchaRef.current.execute();
    } catch (error) {
      setServerError(
        error instanceof Error && error.message
          ? error.message
          : 'Vui lòng hoàn thành kiểm tra bảo mật Turnstile trước khi tiếp tục.',
      );
      return;
    } finally {
      setIsVerifyingCaptcha(false);
    }

    try {
      const cleanValues = {
        ...values,
        captchaToken,
        fullName: sanitizeFullName(values.fullName),
      };
      const response = await verifyStudentForgotPassword(cleanValues);
      setResetToken(response.resetToken);
      setStudentEmail(response.email);
      setOtp('');
      setOtpError(null);
      setOtpTimerSeconds(300);
      setResendCooldown(60);
      setStep(2);
      notification.success(
        response.message ||
          'Nếu thông tin chính xác, mã xác nhận OTP đã được gửi về email của bạn.',
      );
    } catch (error) {
      captchaRef.current?.reset();
      setServerError(
        getApiErrorMessage(error, {
          fallback: 'Không thể gửi yêu cầu đặt lại mật khẩu. Vui lòng thử lại.',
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
              placeholder="Ví dụ: 22684551"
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
              placeholder="Ví dụ: 22684551.a@student.iuh.edu.vn"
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

          <TurnstileCaptcha ref={captchaRef} action="forgot_password" siteKey={turnstileSiteKey} />

          <Button
            type="submit"
            disabled={isCheckingInfo}
            className="bg-accent-strong hover:bg-accent focus-visible:border-accent focus-visible:ring-accent/30 active:hover:bg-accent-strong h-10 w-full rounded px-4 text-sm font-medium text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isCheckingInfo ? (
              <>
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                {isVerifyingCaptcha ? 'Đang xác thực bảo mật...' : 'Đang kiểm tra...'}
              </>
            ) : (
              'Kiểm tra'
            )}
          </Button>
        </form>
      )}

      {/* STEP 2: NHẬP MÃ OTP */}
      {step === 2 && (
        <ForgotPasswordStepOtp
          isResending={isResending}
          isVerifyingOtp={isVerifyingOtp}
          onResendOtp={onResendOtp}
          onVerifyOtp={onVerifyOtp}
          otp={otp}
          otpError={otpError}
          otpTimerSeconds={otpTimerSeconds}
          resendCooldown={resendCooldown}
          setOtp={setOtp}
          studentEmail={studentEmail}
        />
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
