import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface SendEmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly apiKey: string;
  private readonly fromEmail: string;
  private readonly apiUrl = 'https://api.resend.com/emails';

  constructor(private configService: ConfigService) {
    this.apiKey = this.configService.get<string>('RESEND_API_KEY', '');
    this.fromEmail = this.configService.get<string>(
      'EMAIL_FROM',
      'UseAI <noreply@useai.dev>',
    );

    if (!this.apiKey) {
      this.logger.warn(
        'RESEND_API_KEY not set. Email sending will be disabled.',
      );
    }
  }

  async send(options: SendEmailOptions): Promise<{ id: string } | null> {
    if (!this.apiKey) {
      this.logger.warn('Email not sent - RESEND_API_KEY not configured');
      return null;
    }

    try {
      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.fromEmail,
          to: Array.isArray(options.to) ? options.to : [options.to],
          subject: options.subject,
          html: options.html,
          text: options.text,
          reply_to: options.replyTo,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        this.logger.error(`Failed to send email: ${error}`);
        return null;
      }

      const data = await response.json();
      this.logger.log(`Email sent successfully: ${data.id}`);
      return data;
    } catch (error: any) {
      this.logger.error(`Failed to send email: ${error.message}`);
      return null;
    }
  }

  async sendOtpEmail(options: {
    email: string;
    code: string;
    expiryMinutes: number;
  }): Promise<{ id: string } | null> {
    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 0; background-color: #0f0e0c;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #0f0e0c; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 480px;">
          <!-- Header -->
          <tr>
            <td style="padding: 30px 40px 20px; text-align: center;">
              <h1 style="color: #d4a04a; margin: 0; font-size: 22px; font-weight: 600; letter-spacing: 0.5px;">UseAI</h1>
            </td>
          </tr>

          <!-- Card -->
          <tr>
            <td style="background-color: #1a1816; border-radius: 12px; padding: 40px;">
              <h2 style="color: #e8e0d4; margin: 0 0 8px; font-size: 20px; font-weight: 600;">Your login code</h2>
              <p style="color: #9a9082; margin: 0 0 32px; font-size: 14px; line-height: 1.5;">
                Enter this code to sign in to your UseAI account.
              </p>

              <!-- OTP Code -->
              <div style="background-color: #0f0e0c; border: 1px solid #2a2520; border-radius: 8px; padding: 24px; text-align: center; margin-bottom: 32px;">
                <span style="color: #d4a04a; font-size: 36px; font-weight: 700; letter-spacing: 10px; font-family: 'SF Mono', 'Fira Code', 'Fira Mono', 'Roboto Mono', monospace;">
                  ${options.code}
                </span>
              </div>

              <p style="color: #9a9082; margin: 0 0 8px; font-size: 13px; line-height: 1.5;">
                This code expires in <strong style="color: #e8e0d4;">${options.expiryMinutes} minutes</strong>.
              </p>
              <p style="color: #9a9082; margin: 0; font-size: 13px; line-height: 1.5;">
                If you didn't request this code, you can safely ignore this email.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 24px 40px; text-align: center;">
              <p style="color: #5a5248; margin: 0; font-size: 12px;">
                UseAI &mdash; Track your AI-assisted development
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

    const text = `Your UseAI login code is: ${options.code}

This code expires in ${options.expiryMinutes} minutes.

If you didn't request this code, you can safely ignore this email.
`;

    return this.send({
      to: options.email,
      subject: `${options.code} is your UseAI login code`,
      html,
      text,
    });
  }
}
