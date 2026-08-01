import type { Logger } from '@repo/observability';
import { APP_NAME } from '@repo/shared';

import type { EmailProvider } from './provider';

export interface VerificationEmailData {
  fullName: string;
  verificationUrl: string;
}

export interface PasswordResetEmailData {
  fullName: string;
  resetUrl: string;
}

/**
 * High-level email API used by services.
 *
 * Templates are inline for now; move to a template engine (React Email /
 * MJML) when the template set grows.
 */
export class EmailService {
  constructor(
    private readonly provider: EmailProvider,
    private readonly logger: Logger,
    private readonly fromAddress: string,
  ) {}

  async sendVerificationEmail(to: string, data: VerificationEmailData): Promise<void> {
    const html = `
      <p>Hi ${escapeHtml(data.fullName)},</p>
      <p>Welcome to ${APP_NAME}. Please verify your email address:</p>
      <p><a href="${escapeHtml(data.verificationUrl)}">Verify my email</a></p>
      <p>This link expires in 24 hours.</p>
    `;
    await this.send({ to, subject: `Verify your email — ${APP_NAME}`, html });
  }

  async sendPasswordResetEmail(to: string, data: PasswordResetEmailData): Promise<void> {
    const html = `
      <p>Hi ${escapeHtml(data.fullName)},</p>
      <p>We received a request to reset your password:</p>
      <p><a href="${escapeHtml(data.resetUrl)}">Reset my password</a></p>
      <p>This link expires in 15 minutes. If you didn't request this, ignore this email.</p>
    `;
    await this.send({ to, subject: `Reset your password — ${APP_NAME}`, html });
  }

  private async send(payload: { to: string; subject: string; html: string }): Promise<void> {
    try {
      await this.provider.send({
        to: { email: payload.to },
        subject: payload.subject,
        html: payload.html,
      });
    } catch (err) {
      // Emails are best-effort for authentication flows; never fail the
      // request because of a delivery problem. Log for observability.
      this.logger.error({ err, to: payload.to }, 'failed to send email');
    }
  }

  get from(): string {
    return this.fromAddress;
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return map[ch];
  });
}
