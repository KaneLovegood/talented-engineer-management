import { Transform } from 'class-transformer';
import { IsBoolean, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

const toOptionalNumber = ({ value }: { value: unknown }) => {
  if (value === '' || value === null || value === undefined) {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isNaN(parsed) ? undefined : parsed;
};

export class TestSmtpDto {
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  toEmail?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  smtpHost?: string;

  @Transform(toOptionalNumber)
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(65535)
  smtpPort?: number;

  @IsOptional()
  @IsBoolean()
  smtpSecure?: boolean;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  smtpUser?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  smtpPassword?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  smtpFromEmail?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  smtpFromName?: string;
}

export function buildSmtpTestMailOptions(params: {
  fromEmail: string;
  fromName: string;
  host: string;
  port: number;
  targetEmail: string;
}) {
  const { fromEmail, fromName, host, port, targetEmail } = params;
  const nowText = new Date().toLocaleString('vi-VN');
  return {
    from: `"${fromName}" <${fromEmail}>`,
    html: `<div style="font-family: Arial, sans-serif; padding: 20px; line-height: 1.6; color: #1e293b;">
      <h2 style="color: #1e40af; margin-bottom: 8px;">[KSTN IUH] Kiểm tra kết nối SMTP thành công</h2>
      <p>Xin chào,</p>
      <p>Đây là email kiểm tra kết nối máy chủ gửi thư tự động từ <strong>Hệ thống Quản lý Kỹ sư tài năng - IUH</strong>.</p>
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 14px; border-radius: 8px; margin: 16px 0;">
        <p style="margin: 0;"><strong>Máy chủ (Host):</strong> ${host}:${port}</p>
        <p style="margin: 4px 0 0 0;"><strong>Tài khoản gửi:</strong> ${fromEmail}</p>
        <p style="margin: 4px 0 0 0;"><strong>Thời gian kiểm tra:</strong> ${nowText}</p>
      </div>
      <p style="color: #16a34a; font-weight: bold; margin-top: 12px;">✅ Cấu hình SMTP của hệ thống đã sẵn sàng hoạt động!</p>
    </div>`,
    subject: '[KSTN IUH] Thử nghiệm cấu hình máy chủ Email (SMTP)',
    text: `Xin chào,\n\nĐây là email kiểm tra kết nối máy chủ gửi thư (SMTP) từ Hệ thống Quản lý Kỹ sư tài năng - IUH.\nMáy chủ: ${host}:${port}\nThời gian gửi: ${nowText}\n\nCấu hình SMTP đã hoạt động chính xác!`,
    to: targetEmail.trim(),
  };
}
