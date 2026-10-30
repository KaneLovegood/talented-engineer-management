import { z } from 'zod';

// Step 1 schema: Check student info
export const studentInfoSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập địa chỉ email.')
    .email('Định dạng email không hợp lệ.')
    .regex(
      /^[^@\s]+@(student|sv)\.iuh\.edu\.vn$/i,
      'Email phải thuộc tên miền @student.iuh.edu.vn hoặc @sv.iuh.edu.vn.',
    )
    .max(254, 'Email quá dài.'),
  fullName: z.string().trim().min(2, 'Vui lòng nhập họ và tên.').max(120, 'Họ và tên quá dài.'),
  studentCode: z
    .string()
    .trim()
    .regex(/^\d{8}$/, 'Mã số sinh viên IUH phải gồm đúng 8 chữ số (Ví dụ: 22684551).'),
});

export type StudentInfoValues = z.infer<typeof studentInfoSchema>;

// Step 3 schema: New password
export const newPasswordSchema = z
  .object({
    confirmPassword: z.string().min(1, 'Vui lòng nhập lại mật khẩu mới.'),
    password: z.string().min(8, 'Mật khẩu phải có ít nhất 8 ký tự.').max(128, 'Mật khẩu quá dài.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp.',
    path: ['confirmPassword'],
  });

export type NewPasswordValues = z.infer<typeof newPasswordSchema>;
