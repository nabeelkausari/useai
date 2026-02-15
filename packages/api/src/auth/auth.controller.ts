import { Controller, Post, Body, BadRequestException } from '@nestjs/common';
import { AuthService } from './auth.service';

@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('send-otp')
  async sendOtp(@Body() body: { email?: string }) {
    if (!body.email) {
      throw new BadRequestException('Email is required');
    }
    await this.authService.sendOtp(body.email);
    return { message: 'OTP sent' };
  }

  @Post('verify-otp')
  async verifyOtp(@Body() body: { email?: string; code?: string }) {
    if (!body.email || !body.code) {
      throw new BadRequestException('Email and code are required');
    }
    const result = await this.authService.verifyOtp(body.email, body.code);
    return result;
  }
}
