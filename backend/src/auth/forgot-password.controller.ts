import { Body, Controller, Ip, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';

import { Public } from './decorators/public.decorator';
import { ResendForgotPasswordOtpDto } from './dto/resend-forgot-password-otp.dto';
import { ResetForgotPasswordDto } from './dto/reset-forgot-password.dto';
import { VerifyForgotPasswordOtpDto } from './dto/verify-forgot-password-otp.dto';
import { VerifyStudentForgotPasswordDto } from './dto/verify-student-forgot-password.dto';
import { ForgotPasswordService } from './forgot-password.service';
import { TurnstileService } from './turnstile.service';

@ApiTags('Authentication')
@Controller('auth/forgot-password')
export class ForgotPasswordController {
  constructor(
    private readonly forgotPasswordService: ForgotPasswordService,
    private readonly turnstileService: TurnstileService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('verify-student')
  async verifyStudent(@Body() dto: VerifyStudentForgotPasswordDto, @Ip() clientIp: string) {
    await this.turnstileService.verifyToken(dto.captchaToken, clientIp);
    return this.forgotPasswordService.verifyStudentAndSendOtp(dto);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('verify-otp')
  verifyOtp(@Body() dto: VerifyForgotPasswordOtpDto) {
    return this.forgotPasswordService.verifyOtp(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('resend-otp')
  resendOtp(@Body() dto: ResendForgotPasswordOtpDto) {
    return this.forgotPasswordService.resendOtp(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('reset')
  resetPassword(@Body() dto: ResetForgotPasswordDto) {
    return this.forgotPasswordService.resetPassword(dto);
  }
}
