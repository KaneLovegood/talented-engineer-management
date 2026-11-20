import { Body, Controller, Get, Ip, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';

import { Public } from './decorators/public.decorator';
import { ResendStudentRegistrationOtpDto } from './dto/resend-student-registration-otp.dto';
import { StudentRegisterDto } from './dto/student-register.dto';
import { VerifyStudentRegistrationDto } from './dto/verify-student-registration.dto';
import { StudentRegistrationService } from './student-registration.service';
import { TurnstileService } from './turnstile.service';

@Controller()
export class StudentRegistrationController {
  constructor(
    private readonly studentRegistrationService: StudentRegistrationService,
    private readonly turnstileService: TurnstileService,
  ) {}

  @Public()
  @Get('majors')
  listMajors() {
    return this.studentRegistrationService.listMajors();
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('auth/student/register')
  async register(@Body() dto: StudentRegisterDto, @Ip() clientIp: string) {
    await this.turnstileService.verifyToken(dto.captchaToken, clientIp);
    return this.studentRegistrationService.register(dto);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('auth/student/register/verify')
  verify(@Body() dto: VerifyStudentRegistrationDto) {
    return this.studentRegistrationService.verify(dto).then(() => ({ success: true }));
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('auth/student/register/resend-otp')
  resendOtp(@Body() dto: ResendStudentRegistrationOtpDto) {
    return this.studentRegistrationService.resendOtp(dto).then(() => ({ success: true }));
  }
}
