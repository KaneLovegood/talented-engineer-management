'use client';

import { ArrowLeft, LoaderCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  resendStudentRegistrationOtp,
  verifyStudentRegistration,
} from '@/features/auth/api/auth.api';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

interface PendingRegistration {
  cohort: string;
  email: string;
  registrationToken: string;
}

export function StudentRegistrationVerifyForm() {
  const router = useRouter();
  const [pending, setPending] = useState<PendingRegistration | null>(null);
  const [otp, setOtp] = useState('');
  const [seconds, setSeconds] = useState(300);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  useEffect(() => {
    try {
      const stored = window.sessionStorage.getItem('student-registration');
      if (!stored) {
        router.replace('/register/student');
        return;
      }
      setPending(JSON.parse(stored) as PendingRegistration);
    } catch {
      router.replace('/register/student');
    }
  }, [router]);
  useEffect(() => {
    if (seconds <= 0) {
      return;
    }
    const timer = window.setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1_000);
    return () => window.clearInterval(timer);
  }, [seconds]);

  async function verify() {
    if (!pending || !/^\d{6}$/.test(otp)) {
      setError('Vui lòng nhập đủ 6 chữ số OTP.');
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      await verifyStudentRegistration(pending.registrationToken, otp);
      window.sessionStorage.removeItem('student-registration');
      notification.success('Đăng ký tài khoản thành công. Vui lòng đăng nhập.');
      router.replace('/login');
    } catch (submissionError) {
      setError(
        getApiErrorMessage(submissionError, { fallback: 'Mã OTP không hợp lệ hoặc đã hết hạn.' }),
      );
    } finally {
      setIsSubmitting(false);
    }
  }
  async function resend() {
    if (!pending) {
      return;
    }
    setError(null);
    setIsResending(true);
    try {
      await resendStudentRegistrationOtp(pending.registrationToken);
      setSeconds(300);
      setOtp('');
      notification.success('Mã OTP mới đã được gửi đến email sinh viên.');
    } catch (resendError) {
      setError(getApiErrorMessage(resendError, { fallback: 'Không thể gửi lại OTP lúc này.' }));
    } finally {
      setIsResending(false);
    }
  }
  if (!pending) {
    return null;
  }
  const minutes = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const remainingSeconds = (seconds % 60).toString().padStart(2, '0');
  return (
    <div className="mt-8 space-y-5">
      <p className="text-fg-muted text-center text-sm">
        Mã OTP đã được gửi đến <strong className="text-accent">{pending.email}</strong>.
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
          onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-invalid={Boolean(error)}
          className="border-line-strong focus:border-accent-strong focus:ring-accent/20 h-12 w-full rounded border px-3 text-center font-mono text-xl tracking-[0.45em] outline-none focus:ring-2"
        />
      </div>
      <p className="text-fg-muted text-center text-sm">
        Mã có hiệu lực:{' '}
        <strong>
          {minutes}:{remainingSeconds}
        </strong>
      </p>
      {error ? (
        <p role="alert" className="bg-danger-soft text-danger rounded px-3 py-2 text-sm">
          {error}
        </p>
      ) : null}
      <Button
        type="button"
        onClick={() => void verify()}
        disabled={isSubmitting || seconds === 0}
        className="bg-accent-strong hover:bg-accent h-10 w-full rounded text-white"
      >
        {isSubmitting ? (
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
        onClick={() => void resend()}
        disabled={isResending}
        className="border-accent-strong text-accent-strong h-10 w-full rounded"
      >
        {isResending ? 'Đang gửi lại...' : 'Gửi lại mã'}
      </Button>
      <Link
        href="/login"
        className="focus-visible:outline-accent inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 focus-visible:outline-2"
      >
        <ArrowLeft className="size-4" />
        <span>Quay lại đăng nhập</span>
      </Link>
    </div>
  );
}
