import { Injectable, Inject, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { eq, and, gt } from 'drizzle-orm';
import * as bcrypt from 'bcryptjs';
import { DRIZZLE } from '../database/database.provider';
import type { DrizzleDB } from '../database/database.provider';
import * as schema from '../database/schema';
import { EmailService } from '../email/email.service';

@Injectable()
export class AuthService {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService,
  ) {}

  async sendOtp(email: string): Promise<void> {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const codeHash = await bcrypt.hash(code, 10);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await this.db.insert(schema.otpCodes).values({
      email,
      codeHash,
      expiresAt,
    });

    // Send OTP via email (falls back to logging if RESEND_API_KEY not set)
    console.log(`[DEV] OTP for ${email}: ${code}`);
    await this.emailService.sendOtpEmail({ email, code, expiryMinutes: 10 });
  }

  async verifyOtp(email: string, code: string) {
    const now = new Date();
    const otpRecords = await this.db
      .select()
      .from(schema.otpCodes)
      .where(and(eq(schema.otpCodes.email, email), gt(schema.otpCodes.expiresAt, now)))
      .orderBy(schema.otpCodes.createdAt)
      .limit(5);

    const latestOtp = otpRecords[otpRecords.length - 1];
    if (!latestOtp) {
      throw new UnauthorizedException('No valid OTP found');
    }

    if (latestOtp.attempts >= 3) {
      throw new BadRequestException('Too many attempts. Request a new OTP.');
    }

    await this.db
      .update(schema.otpCodes)
      .set({ attempts: latestOtp.attempts + 1 })
      .where(eq(schema.otpCodes.id, latestOtp.id));

    const valid = await bcrypt.compare(code, latestOtp.codeHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid OTP');
    }

    // Clean up used OTP codes for this email
    await this.db.delete(schema.otpCodes).where(eq(schema.otpCodes.email, email));

    // Find or create user
    let [user] = await this.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .limit(1);

    if (!user) {
      [user] = await this.db
        .insert(schema.users)
        .values({ email })
        .returning();
    }

    const token = await this.jwtService.signAsync({
      sub: user!.id,
      email: user!.email,
      role: user!.role,
    });

    return {
      token,
      user: {
        id: user!.id,
        email: user!.email,
        username: user!.username,
        role: user!.role,
      },
    };
  }
}
