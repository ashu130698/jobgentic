# AI Interview Copilot — SaaS Blueprint (Phase 1)

> A production-ready, end-to-end blueprint for an AI-powered interview preparation
> platform targeting **students, job seekers, and working professionals**.
> Phase 1 delivers a **design blueprint only** — no application code.

---

## 1. Core Features & MVP Scope

### 1.1 Product Vision

An AI Interview Copilot that simulates realistic interviews, transcribes the
candidate's spoken or typed answers, scores them against a rubric, and delivers
actionable, role-specific feedback with progress analytics — so users can
practice until they are genuinely interview-ready.

### 1.2 MVP Feature Set

| Area | Feature | Priority | In MVP |
| --- | --- | --- | --- |
| **Auth & Accounts** | Email/password + OAuth (Google, GitHub), email verification, password reset, refresh-token rotation | P0 | Yes |
| **Onboarding** | Profile (name, headline, experience level, target roles), resume upload (PDF → text extraction) | P0 | Yes |
| **Interview Simulation** | Pick role type, difficulty, and interview kind (behavioral / technical / system-design / general) | P0 | Yes |
| **AI Interviewer** | Conversational Q&A with an LLM interviewer that adapts follow-ups to the user's answers | P0 | Yes |
| **Answer Capture** | Typed answers (MVP) + voice answers via STT (Web Speech API / cloud STT) | P0 | Yes |
| **AI Feedback Engine** | Per-answer and per-session scoring, rubric breakdown, ideal-answer comparison, improvement tips | P0 | Yes |
| **Analytics Dashboard** | Score trends over time, category strengths/weaknesses, completion stats, interview history | P0 | Yes |
| **Question Bank** | Curated + generated questions with category, difficulty, and expected-answer hints | P0 | Yes |
| **Usage & Quotas** | Metered AI usage per plan (interview minutes / sessions per month) | P0 | Yes |
| **Billing** | Stripe checkout, subscription plans, webhook-driven lifecycle, invoices | P1 | Yes |
| **Notifications** | Email (welcome, verification, plan changes, session summary) | P1 | Yes |
| **Admin Portal** | User management, content/plan management, usage monitoring, audit log | P1 | Partial |
| **Mobile/Offline** | Native apps, offline practice | P2 | No |
| **Peer Review / Community** | Share sessions, mock-interview scheduling with humans | P2 | No |

### 1.3 Explicitly Out of Scope (Phase 1)

- Real-time video interview practice
- Native mobile apps
- Multi-tenant B2B employer workflows
- Marketplace / coach matching

### 1.4 Key Non-Functional Requirements

- **Security:** OWASP-aligned auth, encryption at rest (AES-256), HTTPS-only, secrets in a vault (no client exposure), CORS allow-lists, rate limiting, and audit logging.
- **Privacy:** GDPR/CCPA-ready — right to export & delete user data, data-retention policy for transcripts/audio.
- **Performance:** p95 response < 500ms for API reads; AI scoring runs async via job queue; content delivered via CDN.
- **Reliability:** 99.9% API uptime target, automated health checks, structured logging + tracing (OpenTelemetry).
- **Scalability:** Stateless API behind a load balancer, Postgres primary/replica, Redis cache + BullMQ queues, S3-compatible object storage.
- **Testability:** Unit, integration, and e2e test suites in CI; seeded staging data.

---

## 2. The User Journey

```mermaid
graph TD
    A["Landing Page / Sign Up"] --> B["Email Verification"]
    B --> C["Onboarding: Profile + Target Role"]
    C --> D["Plan Selection (Free / Pro)"]
    D --> E["Create Interview Session"]
    E --> F["Configure: Role + Type + Difficulty"]
    F --> G["AI Interviewer Asks Q1"]
    G --> H["User Answers (Voice or Text)"]
    H --> I{"More Questions?"}
    I -- Yes --> G
    I -- No --> J["Session Ends"]
    J --> K["AI Generates Session Report"]
    K --> L["View Feedback + Rubric Scores"]
    L --> M["Dashboard Analytics & Trends"]
    M --> N["Retry / Iterate / Upgrade"]
    N --> E
```

### 2.1 Step-by-Step Walkthrough

1. **Sign up** — Email/password or OAuth. A verification email is sent; JWT
   access + refresh tokens are issued on confirmation.
2. **Onboarding** — The user fills in experience level, target roles, and uploads
   a resume. This seed data personalizes interview questions.
3. **Plan selection** — Free tier (e.g., 2 sessions/month) or Pro (unlimited
   practice) via Stripe Checkout. Webhooks keep the subscription in sync.
4. **Session setup** — User picks an interview type (behavioral, technical,
   system-design, general) and difficulty; the system drafts a question list.
5. **Interview loop** — The AI interviewer asks one question at a time; the user
   answers by voice (STT) or text; the AI may ask contextual follow-ups.
6. **Session completion** — The session is finalized and queued for deep
   analysis (scoring, transcript clean-up, audio retention rules).
7. **Feedback report** — Per-answer rubric scores (clarity, structure,
   relevance, technical accuracy), an overall score, and improvement tips with
   ideal answers.
8. **Analytics** — Score trends, weak categories, and history drive the user's
   next practice session.
9. **Retention loop** — Notifications (session summary, streak reminders, plan
   limits) bring the user back.

---

## 3. Database Design

### 3.1 Conventions

- **Engine:** PostgreSQL 16 (transactional core) + Prisma ORM + migrations.
- **Soft deletes:** `deleted_at` timestamp on user-generated tables.
- **Audit columns:** `created_at`, `updated_at` everywhere; `created_by`/`updated_by` where relevant.
- **Money:** integer minor units (cents); never floats.
- **IDs:** `cuid`/`uuid` v4 for public-facing rows; auto-increment only for internal lookup tables.
- **Timestamps:** `timestamptz` UTC.

### 3.2 ER Diagram

```mermaid
erDiagram
    USERS ||--o| PROFILES : has
    USERS ||--o{ INTERVIEW_SESSIONS : owns
    USERS ||--o{ SUBSCRIPTIONS : has
    USERS ||--o{ REFRESH_TOKENS : issues
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ USAGE_LOGS : generates

    PROFILES ||--o{ RESUMES : contains
    RESUMES ||--o{ RESUME_PARSES : results_in

    PLANS ||--o{ SUBSCRIPTIONS : priced_by
    SUBSCRIPTIONS ||--o{ INVOICES : billed_by
    USERS ||--o{ INVOICES : pays

    INTERVIEW_SESSIONS ||--o{ SESSION_QUESTIONS : contains
    QUESTION_CATEGORIES ||--o{ QUESTIONS : groups
    QUESTIONS ||--o{ SESSION_QUESTIONS : asked_as
    INTERVIEW_SESSIONS ||--o{ SESSION_REPORTS : produces
    SESSION_QUESTIONS ||--o| ANSWER_ANALYTICS : scored_by
    SESSION_REPORTS ||--o{ REPORT_SECTIONS : composed_of

    SUBSCRIPTIONS ||--o{ BILLING_EVENTS : logs
```

### 3.3 Relational Schema

#### Identity & Access

**`users`** — core identity
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `email` | citext unique not null | normalized lowercase |
| `password_hash` | text nullable | null for OAuth-only accounts |
| `full_name` | varchar(120) | |
| `role` | enum (`USER`,`ADMIN`,`SUPPORT`) default `USER` | RBAC |
| `email_verified_at` | timestamptz null | |
| `status` | enum (`ACTIVE`,`SUSPENDED`,`DELETED`) default `ACTIVE` | |
| `locale` | varchar(10) default `en` | |
| `last_login_at` | timestamptz null | |
| `created_at` / `updated_at` / `deleted_at` | timestamptz | soft delete |

**`profiles`** — user details for personalization (1:1)
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `user_id` | uuid FK → users, unique | |
| `headline` | varchar(200) | |
| `experience_level` | enum (`ENTRY`,`JUNIOR`,`MID`,`SENIOR`,`LEAD`) | |
| `current_role` | varchar(120) | |
| `target_roles` | jsonb | array of strings |
| `skills` | jsonb | array of strings |
| `bio` | text | |
| `avatar_url` | text | S3 presigned object URL |
| `timezone` | varchar(50) | |

**`resumes`** — uploaded CV files (1 profile → N)
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `profile_id` | uuid FK → profiles | |
| `original_filename` | varchar(255) | |
| `storage_key` | text | S3 object key (private bucket) |
| `mime_type` | varchar(100) | |
| `size_bytes` | bigint | |
| `is_current` | boolean default false | exactly one current per profile |
| `created_at` | timestamptz | |

**`resume_parses`** — extracted text/structured data per resume (1 resume → 1)
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `resume_id` | uuid FK → resumes | |
| `raw_text` | text | extracted via OCR/parser |
| `structured_json` | jsonb | roles, skills, education |
| `parse_status` | enum (`PENDING`,`SUCCEEDED`,`FAILED`) | |
| `error_message` | text null | |

**`refresh_tokens`** — refresh-token rotation (user → N)
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `user_id` | uuid FK → users, index | |
| `token_hash` | text unique not null | SHA-256 of raw token |
| `expires_at` | timestamptz not null | |
| `revoked_at` | timestamptz null | |
| `replaced_by_id` | uuid null | rotation chain |
| `user_agent` / `ip_address` | text / inet | security telemetry |

**`email_tokens`** — verification & password reset
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `user_id` | uuid FK → users | |
| `kind` | enum (`VERIFY_EMAIL`,`RESET_PASSWORD`) | |
| `token_hash` | text unique | |
| `expires_at` | timestamptz | |
| `used_at` | timestamptz null | |

#### Catalog & Content

**`question_categories`** — interview type taxonomy
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `slug` | varchar(60) unique | e.g. `behavioral`, `system-design` |
| `name` | varchar(120) | |
| `description` | text | |
| `is_active` | boolean default true | |

**`questions`** — curated + generated question bank
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `category_id` | uuid FK → question_categories | |
| `title` | text | the question |
| `difficulty` | enum (`EASY`,`MEDIUM`,`HARD`) | |
| `expected_answer_hint` | text null | rubric anchor for scoring |
| `tags` | jsonb | e.g. `["starr-method","leadership"]` |
| `source` | enum (`CURATED`,`AI_GENERATED`,`USER_SUBMITTED`) | |
| `is_active` | boolean default true | |

#### Interview Sessions

**`interview_sessions`** — one practice session (user → N)
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `user_id` | uuid FK → users, index | |
| `title` | varchar(200) | e.g. "Backend Engineer — System Design" |
| `status` | enum (`DRAFT`,`IN_PROGRESS`,`COMPLETED`,`EXPIRED`,`CANCELLED`) | |
| `category_id` | uuid FK → question_categories | |
| `difficulty` | enum (`EASY`,`MEDIUM`,`HARD`) | |
| `mode` | enum (`TEXT`,`VOICE`,`MIXED`) | answer-capture mode |
| `target_role` | varchar(120) null | snapshot at creation |
| `question_count` | int default 10 | target length |
| `ai_model` | varchar(60) | LLM version used |
| `total_ai_tokens_in` / `total_ai_tokens_out` | bigint | usage metering |
| `ai_latency_ms` | bigint null | aggregate |
| `started_at` / `completed_at` | timestamptz null | |
| `created_at` / `updated_at` / `deleted_at` | timestamptz | |

**`session_questions`** — pivot: asked question + user answer + score (session → N)
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `session_id` | uuid FK → interview_sessions, index | |
| `question_id` | uuid FK → questions nullable | null if AI-generated ad-hoc |
| `order_index` | int | sequence in session |
| `question_text` | text | snapshot (avoids join to mutable bank) |
| `user_answer_text` | text null | typed answer |
| `answer_audio_url` | text null | voice answer object key |
| `answer_transcript` | text null | STT output |
| `follow_up_questions` | jsonb | AI follow-ups asked |
| `ai_score` | numeric(4,1) null | 0–10 |
| `status` | enum (`ASKED`,`ANSWERED`,`SKIPPED`,`ANALYZING`,`ANALYZED`,`FAILED`) | |
| `analysis_error` | text null | for retry/ops |

**`answer_analytics`** — rubric breakdown per answer (1:1 with session_questions)
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `session_question_id` | uuid FK → session_questions, unique | |
| `rubric_json` | jsonb | e.g. clarity, structure, relevance, technical accuracy |
| `ideal_answer` | text | model-generated ideal answer |
| `improvement_tips` | jsonb | list of actionable tips |
| `keyword_matches` | jsonb | detected keywords vs expected |
| `sentiment` | varchar(20) null | confidence/hesitation proxy |

**`session_reports`** — aggregate report per completed session (1:1)
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `session_id` | uuid FK → interview_sessions, unique | |
| `overall_score` | numeric(4,1) | weighted |
| `summary` | text | narrative feedback |
| `strengths` | jsonb | |
| `weaknesses` | jsonb | |
| `recommended_focus` | jsonb | categories/topics to practice |
| `generated_at` | timestamptz | |

**`report_sections`** — modular sections of a report (report → N)
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `report_id` | uuid FK → session_reports | |
| `section_type` | enum (`COMMUNICATION`,`TECHNICAL`,`STAR_METHOD`,`GENERAL`) | |
| `title` | varchar(200) | |
| `score` | numeric(4,1) | |
| `content` | text | model-generated narrative |
| `order_index` | int | |

#### Billing & Metering

**`plans`** — subscription catalog
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `stripe_price_id` | varchar(100) unique | |
| `name` | varchar(80) | Free / Pro / (future) Team |
| `interval` | enum (`MONTHLY`,`YEARLY`,`ONCE`) | |
| `price_cents` | bigint | |
| `currency` | char(3) default `usd` | |
| `features_json` | jsonb | session quota, AI minutes, extras |
| `is_active` | boolean default true | |

**`subscriptions`** — user's live plan state
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `user_id` | uuid FK → users, unique (active) | |
| `plan_id` | uuid FK → plans | |
| `stripe_subscription_id` | varchar(100) unique | |
| `status` | enum (`TRIALING`,`ACTIVE`,`PAST_DUE`,`CANCELED`,`EXPIRED`,`UNPAID`) | mirrors Stripe |
| `current_period_start` / `current_period_end` | timestamptz | quota window |
| `cancel_at_period_end` | boolean default false | |
| `seats` | int default 1 | |

**`invoices`** — billing documents
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `user_id` | uuid FK → users | |
| `subscription_id` | uuid FK → subscriptions nullable | |
| `stripe_invoice_id` | varchar(100) unique | |
| `amount_cents` | bigint | |
| `currency` | char(3) | |
| `status` | enum (`DRAFT`,`OPEN`,`PAID`,`VOID`,`UNCOLLECTIBLE`) | |
| `paid_at` | timestamptz null | |
| `invoice_pdf_url` | text null | |

**`billing_events`** — immutable webhook ledger (subscription → N)
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `subscription_id` | uuid FK → subscriptions | |
| `event_type` | varchar(80) | Stripe event name |
| `stripe_event_id` | varchar(100) unique | idempotency |
| `payload` | jsonb | raw webhook body |
| `processed_at` | timestamptz | |
| `error_message` | text null | DLQ/retry info |

**`usage_logs`** — per-session AI usage metering (user → N)
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `user_id` | uuid FK → users, index | |
| `session_id` | uuid FK → interview_sessions nullable | |
| `kind` | enum (`INTERVIEW_MINUTES`,`AI_TOKENS`,`STT_SECONDS`,`STT_CHARS`) | |
| `quantity` | numeric(12,2) | |
| `recorded_at` | timestamptz | |

#### Engagement

**`notifications`** — in-app + email queue
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `user_id` | uuid FK → users, index | |
| `kind` | enum (`EMAIL`,`IN_APP`) | |
| `channel` | varchar(60) | template id |
| `subject` | varchar(200) null | |
| `body` | text null | rendered HTML |
| `payload` | jsonb | template variables |
| `status` | enum (`QUEUED`,`SENT`,`DELIVERED`,`FAILED`) | |
| `read_at` | timestamptz null | |
| `sent_at` | timestamptz null | |

#### Admin

**`admin_audit_logs`** — immutable trail for privileged actions
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `admin_user_id` | uuid FK → users | |
| `action` | varchar(100) | e.g. `USER.SUSPEND` |
| `target_type` / `target_id` | varchar / uuid | polymorphic target |
| `before_json` / `after_json` | jsonb | diff snapshot |
| `ip_address` | inet | |
| `created_at` | timestamptz | |

### 3.4 Relationship Summary

- `users` **1:1** `profiles`, **1:N** `interview_sessions`, `refresh_tokens`, `notifications`, `usage_logs`, `subscriptions`, `invoices`
- `profiles` **1:N** `resumes`; `resumes` **1:1** `resume_parses`
- `interview_sessions` **1:N** `session_questions`; `session_questions` **1:1** `answer_analytics`
- `interview_sessions` **1:1** `session_reports`; `session_reports` **1:N** `report_sections`
- `question_categories` **1:N** `questions`; `questions` **1:N** `session_questions`
- `plans` **1:N** `subscriptions`; `subscriptions` **1:N** `invoices` / `billing_events`

### 3.5 Indexing & Partitioning Notes

- Composite indexes on hot paths: `(user_id, created_at)` on sessions; `(session_id, order_index)` on session_questions.
- Partial unique index for one active subscription per user: `WHERE status IN ('TRIALING','ACTIVE','PAST_DUE')`.
- `usage_logs` and `billing_events` are append-heavy → **partition by month** from day one.
- `admin_audit_logs` → yearly partitions.
- Transcript/audio blobs live in S3, not Postgres; DB stores keys only.

---

## 4. Proposed Folder Structure

### 4.1 Monorepo Layout (pnpm workspaces + Turborepo)

```
ai-interview-copilot/
├── apps/
│   ├── api/                        # NestJS — REST + WebSocket gateway
│   ├── web/                        # Next.js (App Router) — user-facing SaaS
│   ├── admin/                      # Next.js — internal admin portal
│   └── worker/                     # NestJS standalone — queues (BullMQ)
├── packages/
│   ├── db/                         # Prisma schema, migrations, seed, db client
│   ├── shared/                     # DTOs, zod schemas, enums, types, utils
│   ├── config/                     # env validation (zod), typed config
│   ├── ai/                         # LLM provider abstraction (OpenAI/Anthropic)
│   ├── stt/                        # Speech-to-text provider abstraction
│   ├── email/                      # Email provider adapter (Resend/Postmark)
│   ├── billing/                    # Stripe adapter + webhook handlers
│   ├── storage/                    # S3-compatible object storage client
│   ├── security/                   # JWT, hashing, rate-limit guards, RBAC
│   ├── observability/              # structured logging, OpenTelemetry, Sentry
│   └── testing/                    # test utilities, fixtures, factories
├── infra/
│   ├── docker/                     # Dockerfiles per service
│   ├── docker-compose.yml          # local dev: pg, redis, s3(minio), mailpit
│   ├── terraform/                  # prod infra-as-code (optional in phase 2)
│   └── nginx/                      # reverse proxy, TLS templates
├── .github/workflows/              # CI/CD pipelines
├── docs/                           # blueprints, ADRs, runbooks
├── turbo.json
├── pnpm-workspace.yaml
└── .env.example
```

### 4.2 API Service (`apps/api`) — NestJS modular monolith

```
apps/api/src/
├── main.ts                       # bootstrap: helmet, CORS, global pipes, swagger
├── app.module.ts                 # root composition root
├── config/                       # typed env config (from @repo/config)
├── common/
│   ├── decorators/               # @CurrentUser, @Roles, @Public
│   ├── guards/                   # JwtAuthGuard, RolesGuard, ThrottlerGuard
│   ├── filters/                  # global exception filter (→ RFC 7807 errors)
│   ├── interceptors/             # logging, timing, transform
│   ├── pipes/                    # zod validation pipe, parse uuid pipe
│   ├── middleware/               # request id, cors, rate limit
│   └── dto/                      # shared zod schemas
├── modules/
│   ├── auth/                     # register, login, refresh, logout, oauth, tokens
│   ├── users/                    # profile, resume CRUD, account deletion
│   ├── interviews/               # session lifecycle, question orchestration
│   │   └── sessions/
│   │   └── questions/
│   │   └── feedback/             # triggers async scoring jobs
│   ├── analytics/                # dashboard aggregates (read models)
│   ├── billing/                  # plans, subscriptions, webhooks, usage quotas
│   ├── notifications/            # email queue, in-app inbox
│   ├── admin/                    # user/content/usage management endpoints
│   └── health/                   # liveness, readiness (db, redis, queue)
├── jobs/                         # BullMQ job definitions & processors
│   ├── session-scoring.processor.ts
│   ├── resume-parse.processor.ts
│   └── email-send.processor.ts
├── events/                       # domain events (session.completed, sub.renewed)
├── websocket/                    # Socket.IO gateway for live interview stream
└── database/                     # Prisma client re-export, transactions, repos
```

### 4.3 Web App (`apps/web`) — Next.js App Router

```
apps/web/src/
├── app/
│   ├── (marketing)/              # landing, pricing, docs, legal
│   ├── (auth)/                   # sign-in, sign-up, verify-email, reset-password
│   ├── (dashboard)/
│   │   ├── dashboard/            # analytics home
│   │   ├── interviews/           # session list, create, live, report/[id]
│   │   ├── profile/              # profile, resume, settings
│   │   ├── billing/              # plans, invoices, usage meters
│   │   └── notifications/        # in-app inbox
│   ├── api/                      # Next.js route handlers: proxy to API, auth cookie refresh
│   ├── layout.tsx
│   └── error.tsx / not-found.tsx
├── components/
│   ├── ui/                       # primitives (button, input, dialog, toast)
│   ├── forms/                    # react-hook-form + zod forms
│   ├── dashboard/                # charts, score cards, trend widgets
│   ├── interview/                # session player, mic recorder, chat bubbles
│   └── shared/                   # navbar, footer, avatar, guards
├── lib/
│   ├── api-client.ts             # typed fetch client (RPC-style, zod-validated)
│   ├── auth/                     # session helpers, middleware.ts guards
│   ├── analytics/                # PostHog/GA wrapper
│   └── utils/                    # cn, formatters, constants
├── hooks/                        # useSession, useRecorder, useQueries
├── providers/                    # theme, query client, auth, socket
└── styles/
```

### 4.4 Worker Service (`apps/worker`) — decoupled async processing

```
apps/worker/src/
├── main.ts                       # standalone bootstrap (no HTTP)
├── queues/                       # queue names, concurrency config
├── processors/
│   ├── session-scoring.processor.ts   # LLM scoring + report generation
│   ├── resume-parse.processor.ts      # PDF → text → structured JSON
│   ├── stt.processor.ts               # voice answer transcription
│   └── email.processor.ts             # transactional emails
└── schedulers/                   # cron: quota reset, session expiry, report cleanup
```

### 4.5 Database Package (`packages/db`)

```
packages/db/
├── prisma/
│   ├── schema.prisma            # single source of truth
│   ├── migrations/              # versioned SQL migrations
│   ├── seed.ts                  # plans, categories, question bank, demo users
│   └── types.ts                 # generated Prisma types re-export
└── src/
    ├── client.ts                # singleton PrismaClient (dev hot-reload safe)
    ├── repositories/            # data-access layer per aggregate (auth, sessions…)
    └── enums.ts                 # shared DB enums as const objects
```

### 4.6 Layering & Dependency Rules (enforced via ESLint import rules)

```
┌─────────────────────────────────────────────────────┐
│  Presentation  (controllers, pages, components)      │
├─────────────────────────────────────────────────────┤
│  Application   (services, use-cases, domain events)  │
├─────────────────────────────────────────────────────┤
│  Data Access   (repositories, Prisma, adapters)      │
└─────────────────────────────────────────────────────┘
```

- Dependencies point **inward** only: presentation → application → data access.
- `packages/shared` is consumed by all layers (DTOs/enums only, no logic).
- Business rules live in **application services**, never in controllers or schema.
- Repositories hide Prisma so the DB engine can be swapped without touching services.

### 4.7 Async Architecture (Phase 1 backbone)

```mermaid
graph LR
    WEB["Next.js Web"] -->|REST/WebSocket| API["API (NestJS)"]
    API --> PG[("Postgres")]
    API --> REDIS[("Redis")]
    API -->|publish jobs| BQ["BullMQ"]
    BQ --> WK["Worker (NestJS standalone)"]
    WK --> LLM["LLM Provider"]
    WK --> STT["STT Provider"]
    WK --> EMAIL["Email Provider"]
    API --> STRIPE["Stripe (webhooks)"]
    API --> S3[("S3 Object Storage")]
```

---

## 5. Technology Stack (Proposed)

| Layer | Choice | Rationale |
| --- | --- | --- |
| Language | TypeScript (strict) everywhere | single language, shared types across stack |
| Monorepo | pnpm workspaces + Turborepo | fast builds, shared packages, isolated deps |
| API | NestJS (modular monolith) | DI, guards, WS gateway, structured modules |
| Web | Next.js 15 App Router + React 19 | SSR/SEO for marketing, SPA-grade dashboard |
| Worker | NestJS standalone + BullMQ | decoupled heavy AI/STT/email work |
| ORM | Prisma | typed schema, migrations, great DX |
| DB | PostgreSQL 16 | relational integrity, JSONB, partitioning |
| Cache/Queue | Redis (BullMQ) | job queues, rate limits, caching, pub/sub |
| Object Storage | S3-compatible (AWS/MinIO) | audio, resume PDFs, report artifacts |
| Auth | JWT (access 15m) + rotated refresh tokens | stateless scaling, revocable sessions |
| Billing | Stripe (Checkout + webhooks) | subscription lifecycle, invoicing |
| STT | Web Speech API (MVP) → Deepgram/Whisper API | fast ramp, provider abstraction |
| LLM | OpenAI + Anthropic behind adapter | model-agnostic, cost routing |
| Email | Resend/Postmark | transactional templates, webhooks |
| Observability | OpenTelemetry + Sentry + structured logs | tracing across API/worker |
| Tests | Vitest (unit), Supertest (integration), Playwright (e2e) | full pyramid |
| Infra | Docker Compose (dev) → Fly.io/Render/AWS (prod) | consistent env, cheap start |

---

## 6. Feedback & Suggestions

To make the app more **secure, scalable, and responsive**, consider adding:

1. **Idempotency everywhere** — idempotency keys for Stripe webhooks, AI scoring, and session completion; prevents double-billing and duplicate jobs.
2. **Async-first UX** — stream AI interviewer responses via SSE/WebSocket (token-by-token) for a responsive feel; score generation runs in the background while the user sees a partial report.
3. **Prompt-injection & data safety** — sanitize resume/user text before LLM calls; treat transcripts as untrusted input; never let user content override system prompts; add output filtering.
4. **Secrets & key rotation** — all secrets in a vault (AWS Secrets Manager / Doppler), never in `.env`; automated rotation and a "no secrets in logs" policy (pino redaction).
5. **Rate limiting & abuse protection** — per-user and per-IP throttling on auth, AI, and STT endpoints; CAPTCHA on signup; lockout policies on failed logins; anomaly detection on usage.
6. **Cost governance** — hard token budgets per session, per-user monthly spend caps, model routing (cheap model for classification, premium for final scoring), and LLM caching.
7. **Data retention & GDPR** — automated lifecycle policies: delete audio after N days, transcripts on account deletion, export endpoints, and consent records.
8. **Horizontal scaling from day one** — stateless API with Postgres connection pooling (PGBouncer), read replicas for analytics, Redis-backed sessions/queues, and partitioned time-series tables.
9. **Observability & SLOs** — distributed tracing across API/worker, per-endpoint latency alerts, error budget tracking, and dashboard metrics for p95 latency, AI cost per session, and job failure rates.
10. **Backup & DR** — automated Postgres backups (PITR), point-in-time recovery, cross-region object storage replication, and documented restore runbooks with periodic drills.
11. **A/B experimentation** — feature-flag service (e.g., OpenFeature/Flagsmith) early on; lets you tune pricing pages, question flows, and LLM prompts without redeploys.
12. **Accessibility & mobile-first** — responsive practice UI, keyboard-navigable interview player, WCAG 2.1 AA compliance; voice practice is a differentiator on mobile.
13. **Performance budgets** — Core Web Vitals budgets on marketing pages, code-split the dashboard, lazy-load the audio recorder, and cache static content via CDN.
14. **Seamless plan transition UX** — prevent quota dead-ends: alert users at 80% usage, soft-block instead of hard-fail, and allow free-trial degradation without data loss.
