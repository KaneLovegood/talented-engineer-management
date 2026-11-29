'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Eye, EyeOff, LoaderCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Select } from '@/components/ui/select';
import { getStudentMajors, registerStudent, type StudentMajor } from '@/features/auth/api/auth.api';
import { sanitizeFullName } from '@/features/auth/utils/name-sanitizer.util';
import { generateStudentEmail } from '@/features/auth/utils/student-email.util';
import { getApiErrorMessage } from '@/lib/api-error';

import { TurnstileCaptcha, type TurnstileCaptchaRef } from './turnstile-captcha';

const schema = z
  .object({
    cohort: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập khóa sinh viên.')
      .regex(
        /^(?:K)?(1[6-9]|2[0-5])$/i,
        'Khóa sinh viên không hợp lệ (Ví dụ: 19 hoặc K19, hợp lệ từ K16 đến K25).',
      ),
    confirmPassword: z.string().min(8, 'Mật khẩu cần có ít nhất 8 ký tự.'),
    fullName: z
      .string()
      .trim()
      .min(2, 'Vui lòng nhập họ và tên.')
      .max(120)
      .refine(
        (val) => {
          const parts = val.split(/\s+/).filter(Boolean);
          if (parts.length === 0) {
            return false;
          }
          const last = parts[parts.length - 1] ?? '';
          const cleaned = last
            .toLowerCase()
            .replace(/đ/g, 'd')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]/g, '');
          return cleaned.length > 0;
        },
        { message: 'Tên không hợp lệ để tạo email sinh viên.' },
      ),
    majorId: z.string().min(1, 'Vui lòng chọn ngành đào tạo.'),
    password: z.string().min(8, 'Mật khẩu cần có ít nhất 8 ký tự.').max(128),
    studentCode: z
      .string()
      .trim()
      .regex(/^\d{8}$/, 'Mã số sinh viên IUH phải gồm đúng 8 chữ số (Ví dụ: 22684551).'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Mật khẩu nhập lại không khớp.',
    path: ['confirmPassword'],
  });
type FormValues = z.infer<typeof schema>;

const inputClass =
  'h-9.5 w-full rounded border border-line-strong px-3 text-sm outline-none focus:border-accent-strong focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:bg-surface-2';

const FACULTY_NAMES: Record<string, string> = {
  FIT: 'Khoa Công nghệ Thông tin',
  FEE: 'Khoa Công nghệ Điện',
  FET: 'Khoa Công nghệ Điện tử',
  FME: 'Khoa Công nghệ Cơ khí',
  FCE: 'Khoa Công nghệ Hóa học',
  FFT: 'Khoa Công nghệ Thực phẩm',
  FBA: 'Khoa Quản trị Kinh doanh',
};

interface StudentRegistrationFormProps {
  turnstileSiteKey?: string;
}

export function StudentRegistrationForm({ turnstileSiteKey }: StudentRegistrationFormProps = {}) {
  const router = useRouter();
  const captchaRef = useRef<TurnstileCaptchaRef>(null);
  const [majors, setMajors] = useState<StudentMajor[]>([]);
  const [selectedFacultyCode, setSelectedFacultyCode] = useState<string>('');
  const [loadingMajors, setLoadingMajors] = useState(true);
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isVerifyingCaptcha, setIsVerifyingCaptcha] = useState(false);
  const {
    clearErrors,
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    setError,
    setValue,
    watch,
  } = useForm<FormValues>({
    mode: 'onChange',
    defaultValues: {
      cohort: '',
      confirmPassword: '',
      fullName: '',
      majorId: '',
      password: '',
      studentCode: '',
    },
    resolver: zodResolver(schema as never),
  });

  const selectedMajorId = watch('majorId');

  useEffect(() => {
    void getStudentMajors()
      .then(setMajors)
      .catch(() => {
        setServerError('Không thể tải danh sách khoa/ngành. Vui lòng thử lại.');
      })
      .finally(() => setLoadingMajors(false));
  }, []);

  const faculties = useMemo(() => {
    const map = new Map<string, { code: string; name: string }>();
    majors.forEach((m) => {
      if (!map.has(m.facultyCode)) {
        const name = m.facultyName || FACULTY_NAMES[m.facultyCode] || m.facultyCode;
        map.set(m.facultyCode, { code: m.facultyCode, name });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }, [majors]);

  // When majors load, if only 1 faculty exists, auto-select it for convenience
  useEffect(() => {
    if (faculties.length === 1 && !selectedFacultyCode) {
      setSelectedFacultyCode(faculties[0]!.code);
    }
  }, [faculties, selectedFacultyCode]);

  const availableMajors = useMemo(() => {
    if (!selectedFacultyCode) {
      return [];
    }
    return majors.filter((m) => m.facultyCode === selectedFacultyCode);
  }, [majors, selectedFacultyCode]);

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);

    const sanitizedName = sanitizeFullName(values.fullName);
    const generatedEmail = generateStudentEmail(values.studentCode, sanitizedName);
    if (!generatedEmail) {
      setServerError('Không thể tạo email sinh viên từ MSSV và họ tên đã nhập.');
      return;
    }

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
          : 'Vui lòng hoàn thành kiểm tra bảo mật Turnstile trước khi đăng ký.',
      );
      return;
    } finally {
      setIsVerifyingCaptcha(false);
    }

    try {
      const rawCohort = values.cohort.trim().toUpperCase();
      const formattedCohort = rawCohort.startsWith('K') ? rawCohort : `K${rawCohort}`;
      const pending = await registerStudent({
        captchaToken,
        cohort: formattedCohort,
        confirmPassword: values.confirmPassword,
        email: generatedEmail,
        fullName: sanitizedName,
        majorId: values.majorId,
        password: values.password,
        studentCode: values.studentCode,
      });
      window.sessionStorage.setItem('student-registration', JSON.stringify(pending));
      router.push('/register/student/verify');
    } catch (error) {
      captchaRef.current?.reset();
      const apiMessage = getApiErrorMessage(error, {
        fallback: 'Không thể gửi mã OTP. Vui lòng thử lại.',
      });
      setServerError(apiMessage);
      if (/mã số sinh viên|mssv|student code/i.test(apiMessage)) {
        setError('studentCode', { type: 'manual', message: apiMessage });
      }
    }
  });

  return (
    <form className="mt-5 space-y-3" noValidate onSubmit={onSubmit}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField
          label="Họ và tên"
          required
          error={errors.fullName?.message}
          htmlFor="fullName"
          className="sm:col-span-2"
        >
          <input
            id="fullName"
            autoComplete="name"
            placeholder="Ví dụ: Nguyễn Văn A"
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
            placeholder="Ví dụ: 22684551"
            disabled={isSubmitting}
            className={inputClass}
            {...register('studentCode')}
          />
        </FormField>

        <FormField label="Khóa sinh viên" required error={errors.cohort?.message} htmlFor="cohort">
          <input
            id="cohort"
            inputMode="numeric"
            placeholder="Ví dụ: 19 hoặc K19"
            disabled={isSubmitting}
            className={inputClass}
            {...register('cohort')}
          />
        </FormField>

        <FormField
          label="Khoa"
          required
          error={!selectedFacultyCode && errors.majorId ? 'Vui lòng chọn khoa.' : undefined}
          htmlFor="facultyCode"
        >
          <Select
            id="facultyCode"
            disabled={isSubmitting || loadingMajors}
            value={selectedFacultyCode}
            onChange={(e) => {
              const code = e.target.value;
              setSelectedFacultyCode(code);
              setValue('majorId', '', { shouldValidate: false });
              clearErrors('majorId');
            }}
          >
            <option value="">{loadingMajors ? 'Đang tải...' : 'Chọn khoa'}</option>
            {faculties.map((faculty) => (
              <option key={faculty.code} value={faculty.code}>
                {faculty.name} ({faculty.code})
              </option>
            ))}
          </Select>
        </FormField>

        <FormField
          label="Ngành đào tạo"
          required
          error={selectedFacultyCode ? errors.majorId?.message : undefined}
          htmlFor="majorId"
        >
          <Select
            id="majorId"
            disabled={isSubmitting || loadingMajors || !selectedFacultyCode}
            error={selectedFacultyCode ? errors.majorId?.message : undefined}
            value={selectedMajorId}
            {...register('majorId', {
              onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
                const val = e.target.value;
                if (val) {
                  clearErrors('majorId');
                }
              },
            })}
          >
            <option value="">
              {!selectedFacultyCode
                ? 'Chọn ngành đào tạo'
                : availableMajors.length === 0
                  ? 'Khoa chưa có ngành mở tuyển'
                  : 'Chọn ngành đào tạo'}
            </option>
            {availableMajors.map((major) => (
              <option key={major.id} value={major.id}>
                {major.name} ({major.code})
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="Mật khẩu" required error={errors.password?.message} htmlFor="password">
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Tối thiểu 8 ký tự"
              disabled={isSubmitting}
              className={`${inputClass} pr-9`}
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-700"
              tabIndex={-1}
              title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </FormField>

        <FormField
          label="Nhập lại mật khẩu"
          required
          error={errors.confirmPassword?.message}
          htmlFor="confirmPassword"
        >
          <div className="relative">
            <input
              id="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu"
              disabled={isSubmitting}
              className={`${inputClass} pr-9`}
              {...register('confirmPassword')}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-700"
              tabIndex={-1}
              title={showConfirmPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              {showConfirmPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </FormField>
      </div>

      {serverError ? (
        <p
          role="alert"
          className="bg-danger-soft text-danger rounded px-3 py-2 text-xs font-semibold"
        >
          {serverError}
        </p>
      ) : null}

      <TurnstileCaptcha ref={captchaRef} action="student_register" siteKey={turnstileSiteKey} />

      <Button
        type="submit"
        disabled={isSubmitting || loadingMajors}
        className="bg-accent-strong hover:bg-accent h-10 w-full cursor-pointer rounded text-sm font-semibold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSubmitting ? (
          <>
            <LoaderCircle aria-hidden="true" className="mr-1.5 size-4 animate-spin" />
            {isVerifyingCaptcha ? 'Đang xác thực bảo mật...' : 'Đang gửi OTP...'}
          </>
        ) : (
          'Đăng ký'
        )}
      </Button>

      <Link
        href="/login"
        className="focus-visible:outline-accent inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 focus-visible:outline-2"
      >
        <ArrowLeft className="size-4" />
        <span>Quay lại đăng nhập</span>
      </Link>
      <p className="text-fg-muted text-center text-xs">
        Đã có tài khoản?{' '}
        <Link
          href="/login"
          className="text-accent-strong font-bold underline-offset-2 hover:underline"
        >
          Đăng nhập
        </Link>
      </p>
    </form>
  );
}
