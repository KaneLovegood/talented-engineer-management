'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, LoaderCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { login } from '@/features/auth/api/auth.api';
import { canAccessDashboardPath } from '@/features/auth/authorization';
import type { AuthUser } from '@/features/auth/types/auth.types';
import { getApiErrorMessage } from '@/lib/api-error';

const demoAccounts = [
  { label: 'Quản trị hệ thống', identifier: 'admin.demo' },
  { label: 'Quản trị khoa', identifier: 'faculty.demo' },
  { label: 'Chủ nhiệm ngành', identifier: 'major.demo' },
  { label: 'Sinh viên', identifier: 'student.demo' },
  {
    label: 'Ban lãnh đạo nhà trường',
    identifier: 'school-leadership.demo',
  },
  {
    label: 'Đại diện phòng đào tạo',
    identifier: 'academic-affairs.demo',
  },
  {
    label: 'Người phụ trách KSTN',
    identifier: 'kstn-coordinator.demo',
  },
  {
    label: 'Đại diện ban lãnh đạo khoa',
    identifier: 'faculty-leadership.demo',
  },
] as const;

const DEMO_PASSWORD = 'Demo@123';

const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập mã số sinh viên.')
    .max(254, 'Tên đăng nhập quá dài.'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu.').max(128, 'Mật khẩu quá dài.'),
});

type LoginValues = z.infer<typeof loginSchema>;

function safeRedirectPath(user: AuthUser): string {
  const redirect = new URLSearchParams(window.location.search).get('redirect');
  const isStudent = user.roleCodes.includes('STUDENT');
  const defaultPath = isStudent ? '/dashboard' : '/dashboard/programs';

  if (
    redirect?.startsWith('/dashboard') &&
    !redirect.startsWith('//') &&
    (redirect !== '/dashboard' || isStudent) &&
    canAccessDashboardPath(user.roleCodes, redirect.split(/[?#]/, 1)[0])
  ) {
    return redirect;
  }

  return defaultPath;
}

export function LoginForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    setValue,
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema as never),
    defaultValues: {
      identifier: '',
      password: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);

    try {
      const user = await login(values);
      router.replace(safeRedirectPath(user));
      router.refresh();
    } catch (error) {
      setServerError(getApiErrorMessage(error));
    }
  });

  return (
    <form className="mt-8 space-y-5" noValidate onSubmit={onSubmit}>
      <div className="space-y-4">
        <div>
          <label
            htmlFor="identifier"
            className="mb-1.5 block text-xs font-semibold tracking-[0.05em] text-[#434651]"
          >
            Mã số sinh viên
          </label>
          <input
            id="identifier"
            type="text"
            autoComplete="username"
            placeholder="Ví dụ: 20012345"
            aria-describedby={errors.identifier ? 'identifier-error' : undefined}
            aria-invalid={Boolean(errors.identifier)}
            disabled={isSubmitting}
            className="h-10 w-full rounded border border-[#c4c6d2] bg-white px-3 text-sm text-[#191c1e] outline-none placeholder:text-[#434651]/70 focus:border-[#1a428a] focus:ring-2 focus:ring-[#1a428a]/20 disabled:cursor-not-allowed disabled:bg-[#f2f4f7] aria-invalid:border-[#ba1a1a] aria-invalid:ring-[#ba1a1a]/20"
            {...register('identifier')}
          />
          {errors.identifier ? (
            <p id="identifier-error" className="mt-1.5 text-[13px] leading-[18px] text-[#ba1a1a]">
              {errors.identifier.message}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-xs font-semibold tracking-[0.05em] text-[#434651]"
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
              className="h-10 w-full rounded border border-[#c4c6d2] bg-white px-3 pr-10 text-sm text-[#191c1e] outline-none placeholder:text-[#434651]/70 focus:border-[#1a428a] focus:ring-2 focus:ring-[#1a428a]/20 disabled:cursor-not-allowed disabled:bg-[#f2f4f7] aria-invalid:border-[#ba1a1a] aria-invalid:ring-[#ba1a1a]/20"
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              disabled={isSubmitting}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-[#747782] transition hover:text-[#191c1e] disabled:cursor-not-allowed disabled:text-[#c4c6d2]"
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          {errors.password ? (
            <p id="password-error" className="mt-1.5 text-[13px] leading-[18px] text-[#ba1a1a]">
              {errors.password.message}
            </p>
          ) : null}
        </div>
      </div>

      {serverError ? (
        <p
          role="alert"
          className="rounded bg-[#ffdad6] px-3 py-2 text-[13px] leading-[18px] text-[#93000a]"
        >
          {serverError}
        </p>
      ) : null}

      <Button
        type="submit"
        disabled={isSubmitting}
        className="h-10 w-full rounded bg-[#1a428a] px-4 text-sm font-medium text-white hover:bg-[#002b6b] focus-visible:border-[#002b6b] focus-visible:ring-[#1a428a]/30 active:bg-[#001f4e]"
      >
        {isSubmitting ? (
          <>
            <LoaderCircle aria-hidden="true" className="animate-spin" />
            Đang đăng nhập
          </>
        ) : (
          'Đăng nhập'
        )}
      </Button>

      <p className="text-center text-[13px] leading-[18px] text-[#434651]">
        Sinh viên chưa có tài khoản?{' '}
        <Link
          href="/register/student"
          className="font-semibold text-[#1a428a] underline-offset-2 hover:underline"
        >
          Đăng ký tại đây
        </Link>
      </p>
      <div className="rounded-md bg-[#f2f6ff] p-3" aria-label="Tài khoản demo">
        <p className="text-center text-xs text-[#434651]">
          Mật khẩu chung: <strong className="text-[#002b6b]">{DEMO_PASSWORD}</strong>
        </p>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {demoAccounts.map((account) => (
            <button
              key={account.identifier}
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                setServerError(null);
                setValue('identifier', account.identifier, {
                  shouldValidate: true,
                });
                setValue('password', DEMO_PASSWORD, { shouldValidate: true });
              }}
              className="rounded border border-[#c4c6d2] bg-white px-2 py-1.5 text-left text-xs leading-4 text-[#1a428a] transition-colors hover:border-[#1a428a] hover:bg-[#e8f0ff] focus-visible:ring-2 focus-visible:ring-[#1a428a]/30 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            >
              {account.label}
            </button>
          ))}
        </div>
      </div>
    </form>
  );
}
