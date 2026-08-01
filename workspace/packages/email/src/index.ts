/**
 * @repo/email
 * ===========
 * Transactional email delivery with a pluggable provider.
 *
 * - `NoopEmailProvider`: logs emails in development/test (no external calls).
 * - `ResendEmailProvider`: production delivery via the Resend HTTP API.
 * - `EmailService`: the higher-level API the application uses.
 */

export * from './provider';
export * from './service';
