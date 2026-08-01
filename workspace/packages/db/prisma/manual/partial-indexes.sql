-- =============================================================================
-- Partial unique indexes that Prisma cannot express in schema.prisma.
--
-- Apply these manually in a deployment step (or fold into the relevant
-- migration) after the base tables exist:
--
--   psql $DATABASE_URL -f prisma/manual/partial-indexes.sql
-- =============================================================================

-- Enforces "at most one active subscription per user" (TRIALING / ACTIVE /
-- PAST_DUE are the only statuses that consume quota).
CREATE UNIQUE INDEX IF NOT EXISTS "subscriptions_one_active_per_user"
  ON "Subscription" ("userId")
  WHERE "status" IN ('TRIALING', 'ACTIVE', 'PAST_DUE');
