'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { LoaderCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Select } from '@/components/ui/select';
import { getStudentMajors, registerStudent, type StudentMajor } from '@/features/auth/api/auth.api';
import { getApiErrorMessage } from '@/lib/api-error';

const schema = z
  .object({
    confirmPassword: z.string().min(8, 'Mật khẩu cần có ít nhất 8 ký tự.'),
    emailLocalPart: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập email sinh viên.')
      .max(230)
      .regex(/^[^@\s]+$/, 'Chỉ nhập phần trước ký tự @.'),
    fullName: z.string().trim().min(2, 'Vui lòng nhập họ và tên.').max(120),
    majorId: z.string().min(1, 'Vui lòng chọn khoa/ngành.'),
    password: z.string().min(8, 'Mật khẩu cần có ít nhất 8 ký tự.').max(128),
    studentCode: z.string().regex(/^\d+$/, 'MSSV chỉ gồm chữ số.').max(32),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Mật khẩu nhập lại không khớp.',
    path: ['confirmPassword'],
  });
type FormValues = z.infer<typeof schema>;

const inputClass =
  'h-10 w-full rounded border border-[#c4c6d2] px-3 text-sm outline-none focus:border-[#1a428a] focus:ring-2 focus:ring-[#1a428a]/20 disabled:cursor-not-allowed disabled:bg-[#f2f4f7]';

export function StudentRegistrationForm() {
  const router = useRouter();
  const [majors, setMajors] = useState<StudentMajor[]>([]);
  const [loadingMajors, setLoadingMajors] = useState(true);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    watch,
  } = useForm<FormValues>({
    defaultValues: {
      confirmPassword: '',
      emailLocalPart: '',
      fullName: '',
      majorId: '',
      password: '',
      studentCode: '',
    },
    resolver: zodResolver(schema as never),
  });
  const emailLocalPart = watch('emailLocalPart');
  const cohort = useMemo(() => `K${18 + (new Date().getFullYear() - 2022)}`, []);
  const email = emailLocalPart ? `${emailLocalPart}@student.iuh.edu.vn` : '';

  useEffect(() => {
    void getStudentMajors()
      .then(setMajors)
      .catch(() => {
        setServerError('Không thể tải danh sách khoa/ngành. Vui lòng thử lại.');
      })
      .finally(() => setLoadingMajors(false));
  }, []);

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      const pending = await registerStudent({
        confirmPassword: values.confirmPassword,
        email,
        fullName: values.fullName,
        majorId: values.majorId,
        password: values.password,
        studentCode: values.studentCode,
      });
      window.sessionStorage.setItem('student-registration', JSON.stringify(pending));
      router.push('/register/student/verify');
    } catch (error) {
      setServerError(
        getApiErrorMessage(error, { fallback: 'Không thể gửi mã OTP. Vui lòng thử lại.' }),
      );
    }
  });

  return (
    <form className="mt-8 space-y-4" noValidate onSubmit={onSubmit}>
      <FormField label="Họ và tên" required error={errors.fullName?.message} htmlFor="fullName">
        <input
          id="fullName"
          autoComplete="name"
          disabled={isSubmitting}
          className={inputClass}
          {...register('fullName')}
        />
      </FormField>
      <FormField
        label="Mã số sinh viên"
        required
        error={errors.studentCode?.message}
        htmlFor="studentCode"
      >
        <input
          id="studentCode"
          inputMode="numeric"
          autoComplete="username"
          disabled={isSubmitting}
          className={inputClass}
          {...register('studentCode')}
        />
      </FormField>
      <FormField label="Khoa / ngành" required error={errors.majorId?.message} htmlFor="majorId">
        <Select
          id="majorId"
          disabled={isSubmitting || loadingMajors}
          error={errors.majorId?.message}
          {...register('majorId')}
        >
          <option value="">{loadingMajors ? 'Đang tải...' : 'Chọn khoa / ngành'}</option>
          {majors.map((major) => (
            <option key={major.id} value={major.id}>
              {major.name} ({major.code})
            </option>
          ))}
        </Select>
      </FormField>
      <FormField
        label="Email sinh viên"
        required
        error={errors.emailLocalPart?.message}
        helper="Hệ thống mặc định hậu tố email IUH."
      >
        <div className="flex">
          <input
            aria-label="Phần trước @ của email sinh viên"
            disabled={isSubmitting}
            className="h-10 min-w-0 flex-1 rounded-l border border-[#c4c6d2] px-3 text-sm outline-none focus:z-10 focus:border-[#1a428a] focus:ring-2 focus:ring-[#1a428a]/20"
            {...register('emailLocalPart')}
          />
          <span
            aria-hidden="true"
            className="flex h-10 items-center rounded-r border border-l-0 border-[#c4c6d2] bg-[#f2f4f7] px-3 text-xs text-[#434651]"
          >
            @student.iuh.edu.vn
          </span>
        </div>
      </FormField>
      <FormField label="Mật khẩu" required error={errors.password?.message} htmlFor="password">
        <input
          id="password"
          type="password"
          autoComplete="new-password"
          disabled={isSubmitting}
          className={inputClass}
          {...register('password')}
        />
      </FormField>
      <FormField
        label="Nhập lại mật khẩu"
        required
        error={errors.confirmPassword?.message}
        htmlFor="confirmPassword"
      >
        <input
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          disabled={isSubmitting}
          className={inputClass}
          {...register('confirmPassword')}
        />
      </FormField>
      {serverError ? (
        <p role="alert" className="rounded bg-[#ffdad6] px-3 py-2 text-sm text-[#93000a]">
          {serverError}
        </p>
      ) : null}
      <Button
        type="submit"
        disabled={isSubmitting || loadingMajors}
        className="h-10 w-full rounded bg-[#1a428a] text-white hover:bg-[#002b6b]"
      >
        {isSubmitting ? (
          <>
            <LoaderCircle aria-hidden="true" className="animate-spin" /> Đang gửi OTP
          </>
        ) : (
          'Đăng ký'
        )}
      </Button>
      <p className="text-center text-sm text-[#434651]">
        Đã có tài khoản?{' '}
        <Link
          href="/login"
          className="font-semibold text-[#1a428a] underline-offset-2 hover:underline"
        >
          Đăng nhập
        </Link>
      </p>
    </form>
  );
}
