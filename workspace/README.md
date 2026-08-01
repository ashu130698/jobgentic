# AI Interview Copilot

Production-ready AI Interview Copilot SaaS — a pnpm + Turborepo monorepo.

## Stack

| Layer     | Tech                                          |
| --------- | --------------------------------------------- |
| Monorepo  | pnpm workspaces + Turborepo                   |
| API       | NestJS 11 (modular monolith) + Passport/JWT   |
| Web       | Next.js 15 (App Router)                       |
| Worker    | NestJS standalone + BullMQ                    |
| DB        | PostgreSQL 16 + Prisma                        |
| Queue     | Redis (BullMQ)                                |

## Layout

```
apps/
  api/       REST API (auth, users, health) + OpenAPI docs at /api/docs
  web/       Next.js marketing shell
  worker/    BullMQ consumer processes
packages/
  shared/    Zod DTOs, enums, constants (leaf)
  config/    Zod-validated environment configuration
  db/        Prisma schema, migrations, repositories
  security/  password hashing, token digest, password policy
  queue/     BullMQ queue names + shared job payloads
  observability/ pino logger with secret redaction
  email/     transactional email (noop dev provider + Resend)
  ai, stt, billing, storage, testing/  provider-abstraction shells
```

## Getting started

```bash
# 1. Install dependencies
pnpm install

# 2. Start local infrastructure (Postgres, Redis, MinIO, Mailpit)
docker compose -f infra/docker/docker-compose.yml up -d

# 3. Create your .env from the template
cp .env.example .env

# 4. Generate the Prisma client + apply migrations + seed
pnpm db:generate
pnpm db:migrate
pnpm db:seed

# 5. Run everything in watch mode
pnpm dev
```

- API: http://localhost:3001/api (Swagger: http://localhost:3001/api/docs)
- Web: http://localhost:3000
- Mailpit UI: http://localhost:8025

## Database

- Schema source of truth: `packages/db/prisma/schema.prisma`
- Migrations: `packages/db/prisma/migrations`
- Manual SQL (partial indexes, partitioning): `packages/db/prisma/manual/`

## Common commands

```bash
pnpm build          # build all packages + apps
pnpm lint           # eslint (enforces inward-only dependency flow)
pnpm typecheck      # tsc --noEmit across the repo
pnpm test           # vitest suites
pnpm db:studio      # Prisma Studio
```

## Dependency flow (enforced by ESLint)

```
apps/*  ->  packages/*   (allowed)
packages/*  ->  apps/*   (FORBIDDEN — blocked by packages/.eslintrc.cjs)
```

## Phase roadmap

- Phase 1: Blueprint (`docs/PHASE-1_BLUEPRINT.md`)
- Phase 2: Monorepo scaffold + database schema + auth/security (current)
- Phase 3+: Interview engine, analytics, billing, admin
