export const APP_NAME = 'AI Interview Copilot';
export const APP_DESCRIPTION =
  'Practice interviews with an AI interviewer, get rubric-based feedback, and track your progress.';

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;
export const MAX_EMAIL_LENGTH = 254;
export const MAX_FULL_NAME_LENGTH = 120;

export const DEFAULT_LOCALE = 'en';
export const DEFAULT_SESSION_QUESTION_COUNT = 10;

export const ACCESS_TOKEN_TTL_SECONDS = 60 * 15; // 15 minutes
export const REFRESH_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
export const EMAIL_TOKEN_TTL_HOURS = 24;
export const PASSWORD_RESET_TOKEN_TTL_MINUTES = 15;
export const OAUTH_STATE_TTL_SECONDS = 60 * 10; // 10 minutes

export const OAuthProviderSlugs = ['google', 'github'] as const;

export const MAX_RESUME_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MiB
export const MAX_RESUME_FILENAME_LENGTH = 255;
export const ALLOWED_RESUME_EXTENSIONS = ['.pdf', '.docx'] as const;
