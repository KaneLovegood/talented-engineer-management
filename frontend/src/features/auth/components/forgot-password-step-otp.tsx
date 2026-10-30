import { LoaderCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface ForgotPasswordStepOtpProps {
  isResending: boolean;
  isVerifyingOtp: boolean;
  onResendOtp: () => void;
  onVerifyOtp: () => void;
  otp: string;
  otpError: string | null;
  otpTimerSeconds: number;
  resendCooldown: number;
  setOtp: (value: string) => void;
  studentEmail: string;
}

export function ForgotPasswordStepOtp({
  isResending,
  isVerifyingOtp,
  onResendOtp,
  onVerifyOtp,
  otp,
  otpError,
  otpTimerSeconds,
  resendCooldown,
  setOtp,
  studentEmail,
}: ForgotPasswordStepOtpProps) {
  const otpMinutes = Math.floor(otpTimerSeconds / 60)
    .toString()
    .padStart(2, '0');
  const otpSeconds = (otpTimerSeconds % 60).toString().padStart(2, '0');

  return (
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
            if (e.key === 'Enter' && otp.length === 6 && !isVerifyingOtp && otpTimerSeconds > 0) {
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
  );
}
