import type { Logger } from '@repo/observability';

export interface EmailAddress {
  email: string;
  name?: string;
}

export interface EmailPayload {
  to: EmailAddress;
  subject: string;
  /** Rendered HTML body. */
  html: string;
  /** Plain-text fallback for clients without HTML. */
  text?: string;
}

/** Adapter contract — swap providers without touching callers. */
export interface EmailProvider {
  readonly name: string;
  send(payload: EmailPayload): Promise<void>;
}

/** Development/test provider: logs the email instead of sending it. */
export class NoopEmailProvider implements EmailProvider {
  readonly name = 'noop';

  constructor(private readonly logger: Logger) {}

  async send(payload: EmailPayload): Promise<void> {
    this.logger.info(
      { to: payload.to.email, subject: payload.subject, html: payload.html },
      '[email:noop] email logged, not sent',
    );
  }
}

/** Production provider backed by the Resend HTTP API. */
export class ResendEmailProvider implements EmailProvider {
  readonly name = 'resend';

  constructor(private readonly apiKey: string, private readonly from: string) {}

  async send(payload: EmailPayload): Promise<void> {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: this.from,
        to: [payload.to.email],
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`[email:resend] send failed (${res.status}): ${body}`);
    }
  }
}

/** Builds the right provider from environment configuration. */
export function createEmailProvider(
  apiKey: string,
  fromAddress: string,
  logger: Logger,
  nodeEnv = process.env.NODE_ENV,
): EmailProvider {
  if (nodeEnv === 'production' && !apiKey.trim()) {
    throw new Error('[email] Production requires RESEND_API_KEY; noop email is not permitted.');
  }
  return apiKey ? new ResendEmailProvider(apiKey, fromAddress) : new NoopEmailProvider(logger);
}
