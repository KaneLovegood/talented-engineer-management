import { randomBytes } from 'node:crypto';

import type { Logger } from '@nestjs/common';

import type { MailerService } from '../notifications/mailer.service';

export function generateRandomUserPassword(): string {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  const specialChars = '!@#$%&*';
  const bytes = randomBytes(6);
  let rand = '';
  for (let i = 0; i < 4; i++) {
    rand += chars[bytes[i] % chars.length];
  }
  const special = specialChars[bytes[4] % specialChars.length];
  const num = (10 + (bytes[5] % 90)).toString();
  return `Kstn@${rand}${special}${num}`;
}

function escapeHtml(str?: string): string {
  return (str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export async function sendUserWelcomeMail(
  mailerService: MailerService | undefined,
  logger: Logger,
  to: string,
  name: string,
  institutionalCode: string,
  password: string,
): Promise<void> {
  if (!to || !mailerService) {
    return;
  }
  try {
    await mailerService.sendMail({
      to,
      subject: 'Thông tin tài khoản hệ thống KSTN IUH',
      text: `Xin chào ${name},\n\nTài khoản của bạn đã được tạo thành công trên Hệ thống KSTN IUH.\n- Mã định danh: ${institutionalCode}\n- Email: ${to}\n- Mật khẩu khởi tạo: ${password}\n\nVui lòng đăng nhập và đổi mật khẩu trong lần đầu tiên sử dụng.`,
      html: `
<div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
  <h2 style="color: #1a428a; margin-top: 0;">Thông tin tài khoản KSTN IUH</h2>
  <p>Xin chào <strong>${escapeHtml(name)}</strong>,</p>
  <p>Tài khoản của bạn đã được tạo thành công trên <strong>Hệ thống Quản lý Kỹ sư Tài năng (KSTN) - Trường Đại học Công nghiệp TP.HCM</strong>.</p>
  <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0;">
    <p style="margin: 4px 0;"><strong>Mã định danh:</strong> ${escapeHtml(institutionalCode)}</p>
    <p style="margin: 4px 0;"><strong>Email đăng nhập:</strong> ${escapeHtml(to)}</p>
    <p style="margin: 4px 0;"><strong>Mật khẩu khởi tạo:</strong> <code style="font-size: 16px; font-weight: bold; color: #1a428a; background: #e0e7ff; padding: 2px 8px; border-radius: 4px;">${escapeHtml(password)}</code></p>
  </div>
  <p style="color: #e11d48; font-size: 13px; font-weight: 600;">* Vui lòng đăng nhập và đổi lại mật khẩu trong lần đầu tiên sử dụng.</p>
  <p style="color: #64748b; font-size: 13px; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 12px;">Nếu bạn có thắc mắc, vui lòng liên hệ với Ban quản trị KSTN để được trợ giúp.</p>
</div>`,
    });
  } catch (error) {
    logger.warn(
      `Could not send welcome email to ${to}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

export async function sendPasswordResetMail(
  mailerService: MailerService | undefined,
  logger: Logger,
  to: string,
  name: string,
  newPassword: string,
): Promise<void> {
  if (!to || !mailerService) {
    return;
  }
  try {
    await mailerService.sendMail({
      to,
      subject: 'Cấp lại mật khẩu - KSTN IUH',
      text: `Xin chào ${name},\n\nMật khẩu tài khoản KSTN của bạn vừa được cấp lại bởi Quản trị viên.\n- Email: ${to}\n- Mật khẩu mới: ${newPassword}\n\nVui lòng đăng nhập và đổi mật khẩu ngay để đảm bảo an toàn.`,
      html: `
<div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
  <h2 style="color: #1a428a; margin-top: 0;">Cấp lại mật khẩu KSTN IUH</h2>
  <p>Xin chào <strong>${escapeHtml(name)}</strong>,</p>
  <p>Mật khẩu tài khoản của bạn trên <strong>Hệ thống Quản lý Kỹ sư Tài năng (KSTN) - Trường Đại học Công nghiệp TP.HCM</strong> vừa được cấp lại bởi Quản trị viên.</p>
  <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0;">
    <p style="margin: 4px 0;"><strong>Tài khoản:</strong> ${escapeHtml(to)}</p>
    <p style="margin: 4px 0;"><strong>Mật khẩu mới:</strong> <code style="font-size: 16px; font-weight: bold; color: #1a428a; background: #e0e7ff; padding: 2px 8px; border-radius: 4px;">${escapeHtml(newPassword)}</code></p>
  </div>
  <p style="color: #e11d48; font-size: 13px; font-weight: 600;">* Vui lòng đăng nhập và đổi lại mật khẩu ngay để đảm bảo an toàn thông tin.</p>
  <p style="color: #64748b; font-size: 13px; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 12px;">Nếu bạn không yêu cầu hành động này, vui lòng liên hệ ngay với Ban quản trị KSTN.</p>
</div>`,
    });
  } catch (error) {
    logger.warn(
      `Could not send password reset email to ${to}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

export async function sendAccountLockedMail(
  mailerService: MailerService | undefined,
  logger: Logger,
  to: string,
  name: string,
): Promise<void> {
  if (!to || !mailerService) {
    return;
  }
  try {
    await mailerService.sendMail({
      to,
      subject: 'Thông báo khóa tài khoản - KSTN IUH',
      text: `Xin chào ${name},\n\nTài khoản KSTN của bạn đã bị khóa bởi Quản trị viên hệ thống. Tất cả các phiên đăng nhập hiện tại đã bị hủy bỏ ngay lập tức.\nNếu bạn có thắc mắc hoặc cần hỗ trợ, vui lòng liên hệ với Ban quản trị KSTN.`,
      html: `
<div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
  <h2 style="color: #dc2626; margin-top: 0;">Thông báo khóa tài khoản</h2>
  <p>Xin chào <strong>${escapeHtml(name)}</strong>,</p>
  <p>Tài khoản của bạn trên <strong>Hệ thống Quản lý Kỹ sư Tài năng (KSTN) - Trường Đại học Công nghiệp TP.HCM</strong> đã bị <strong style="color: #dc2626;">khóa</strong> bởi Quản trị viên.</p>
  <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 16px; margin: 20px 0;">
    <p style="margin: 4px 0; color: #991b1b;">Tất cả các phiên làm việc đang hoạt động của bạn đã bị chấm dứt và tài khoản tạm thời không thể đăng nhập vào hệ thống.</p>
  </div>
  <p style="color: #64748b; font-size: 13px; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 12px;">Nếu bạn cho rằng đây là sự nhầm lẫn, vui lòng liên hệ với Ban quản trị KSTN để được trợ giúp.</p>
</div>`,
    });
  } catch (error) {
    logger.warn(
      `Could not send account locked email to ${to}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

export async function sendAccountUnlockedMail(
  mailerService: MailerService | undefined,
  logger: Logger,
  to: string,
  name: string,
): Promise<void> {
  if (!to || !mailerService) {
    return;
  }
  try {
    await mailerService.sendMail({
      to,
      subject: 'Thông báo mở khóa tài khoản - KSTN IUH',
      text: `Xin chào ${name},\n\nTài khoản KSTN của bạn đã được mở khóa bởi Quản trị viên hệ thống. Bạn hiện có thể đăng nhập và tiếp tục sử dụng hệ thống bình thường.`,
      html: `
<div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
  <h2 style="color: #16a34a; margin-top: 0;">Thông báo mở khóa tài khoản</h2>
  <p>Xin chào <strong>${escapeHtml(name)}</strong>,</p>
  <p>Tài khoản của bạn trên <strong>Hệ thống Quản lý Kỹ sư Tài năng (KSTN) - Trường Đại học Công nghiệp TP.HCM</strong> đã được <strong style="color: #16a34a;">mở khóa</strong> bởi Quản trị viên.</p>
  <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 16px; margin: 20px 0;">
    <p style="margin: 4px 0; color: #166534;">Bạn hiện đã có thể đăng nhập và sử dụng hệ thống bình thường.</p>
  </div>
  <p style="color: #64748b; font-size: 13px; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 12px;">Nếu bạn gặp khó khăn khi đăng nhập, vui lòng liên hệ với Ban quản trị KSTN để được trợ giúp.</p>
</div>`,
    });
  } catch (error) {
    logger.warn(
      `Could not send account unlocked email to ${to}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
