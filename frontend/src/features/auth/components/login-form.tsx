'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, LoaderCircle, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { login } from '@/features/auth/api/auth.api';
import { canAccessDashboardPath } from '@/features/auth/authorization';
import type { AuthUser } from '@/features/auth/types/auth.types';
import { getSystemConfig } from '@/features/system-config/api/system-config.api';
import { getApiErrorMessage } from '@/lib/api-error';

import { TurnstileCaptcha, type TurnstileCaptchaRef } from './turnstile-captcha';

const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập mã số sinh viên hoặc email.')
    .max(254, 'Tên đăng nhập quá dài.'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu.').max(128, 'Mật khẩu quá dài.'),
});

type LoginValues = z.infer<typeof loginSchema>;

function safeRedirectPath(user: AuthUser): string {
  const redirect = new URLSearchParams(window.location.search).get('redirect');
  const defaultPath = '/dashboard';

  if (
    redirect?.startsWith('/dashboard') &&
    !redirect.startsWith('//') &&
    canAccessDashboardPath(user.roleCodes, redirect.split(/[?#]/, 1)[0], user.permissions)
  ) {
    return redirect;
  }

  return defaultPath;
}

interface LoginFormProps {
  turnstileSiteKey?: string;
}

export function LoginForm({ turnstileSiteKey }: LoginFormProps = {}) {
  const router = useRouter();
  const captchaRef = useRef<TurnstileCaptchaRef>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isVerifyingCaptcha, setIsVerifyingCaptcha] = useState(false);
  const [isMaintenanceMode, setIsMaintenanceMode] = useState(false);

  useEffect(() => {
    let active = true;
    void getSystemConfig()
      .then((cfg) => {
        if (active) {
          setIsMaintenanceMode(Boolean(cfg.maintenanceMode));
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema as never),
    defaultValues: {
      identifier: '',
      password: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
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
          : 'Vui lòng hoàn thành kiểm tra bảo mật Turnstile trước khi đăng nhập.',
      );
      return;
    } finally {
      setIsVerifyingCaptcha(false);
    }

    try {
      const user = await login({
        ...values,
        captchaToken,
      });
      router.replace(safeRedirectPath(user));
      router.refresh();
    } catch (error) {
      setServerError(getApiErrorMessage(error));
      captchaRef.current?.reset();
    }
  });

  return (
    <form className="mt-8 space-y-5" noValidate onSubmit={onSubmit}>
      {isMaintenanceMode ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs leading-relaxed text-rose-800"
        >
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-rose-600" aria-hidden="true" />
          <span>
            Hệ thống đang ở <strong>chế độ bảo trì</strong>: sinh viên tạm thời không thể đăng nhập.
            Quản trị viên và cán bộ hội đồng vẫn đăng nhập bình thường.
          </span>
        </div>
      ) : null}

      <div className="space-y-4">
        <div>
          <label
            htmlFor="identifier"
            className="text-fg-muted mb-1.5 block text-xs font-semibold tracking-[0.05em]"
          >
            Mã số sinh viên / Email
          </label>
          <input
            id="identifier"
            type="text"
            autoComplete="username"
            placeholder="Ví dụ: 20012345 hoặc email@iuh.edu.vn"
            aria-describedby={errors.identifier ? 'identifier-error' : undefined}
            aria-invalid={Boolean(errors.identifier)}
            disabled={isSubmitting}
            className="border-line-strong text-fg placeholder:text-fg-muted/70 focus:border-accent-strong focus:ring-accent/20 disabled:bg-surface-2 aria-invalid:border-danger aria-invalid:ring-danger/20 h-10 w-full rounded border bg-white px-3 text-sm outline-none focus:ring-2 disabled:cursor-not-allowed"
            {...register('identifier')}
          />
          {errors.identifier ? (
            <p id="identifier-error" className="text-danger mt-1.5 text-[13px] leading-[18px]">
              {errors.identifier.message}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="password"
            className="text-fg-muted mb-1.5 block text-xs font-semibold tracking-[0.05em]"
          >
            Mật khẩu
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Nhập mật khẩu"
              aria-describedby={errors.password ? 'password-error' : undefined}
              aria-invalid={Boolean(errors.password)}
              disabled={isSubmitting}
              className="border-line-strong text-fg placeholder:text-fg-muted/70 focus:border-accent-strong focus:ring-accent/20 disabled:bg-surface-2 aria-invalid:border-danger aria-invalid:ring-danger/20 h-10 w-full rounded border bg-white px-3 pr-10 text-sm outline-none focus:ring-2 disabled:cursor-not-allowed"
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              disabled={isSubmitting}
              className="text-fg-subtle hover:text-fg disabled:text-line-strong absolute top-1/2 right-3 -translate-y-1/2 transition disabled:cursor-not-allowed"
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          {errors.password ? (
            <p id="password-error" className="text-danger mt-1.5 text-[13px] leading-[18px]">
              {errors.password.message}
            </p>
          ) : null}
          <div className="mt-2 flex justify-end">
            <Link
              href="/forgot-password"
              className="text-accent-strong hover:text-accent text-[13px] font-medium transition-colors hover:underline"
            >
              Quên mật khẩu?
            </Link>
          </div>
        </div>
      </div>

      {serverError ? (
        <p
          role="alert"
          className="bg-danger-soft text-danger rounded px-3 py-2 text-[13px] leading-[18px]"
        >
          {serverError}
        </p>
      ) : null}

      <TurnstileCaptcha ref={captchaRef} action="login" siteKey={turnstileSiteKey} />

      <Button
        type="submit"
        disabled={isSubmitting}
        className="bg-accent-strong hover:bg-accent focus-visible:border-accent focus-visible:ring-accent/30 active:hover:bg-accent-strong h-10 w-full rounded px-4 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSubmitting ? (
          <>
            <LoaderCircle aria-hidden="true" className="animate-spin" />
            {isVerifyingCaptcha ? 'Đang xác thực bảo mật...' : 'Đang đăng nhập'}
          </>
        ) : (
          'Đăng nhập'
        )}
      </Button>

      <p className="text-fg-muted text-center text-[13px] leading-[18px]">
        Sinh viên chưa có tài khoản?{' '}
        <Link
          href="/register/student"
          className="text-accent-strong font-semibold underline-offset-2 hover:underline"
        >
          Đăng ký tại đây
        </Link>
      </p>
    </form>
  );
}
