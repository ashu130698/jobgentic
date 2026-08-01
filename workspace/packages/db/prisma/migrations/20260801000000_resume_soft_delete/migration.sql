-- Soft-delete support for resumes: files stay in object storage, the row gets a tombstone.

-- AlterTable
ALTER TABLE "Resume" ADD COLUMN "deletedAt" TIMESTAMPTZ(6);

-- CreateIndex
CREATE INDEX "Resume_deletedAt_idx" ON "Resume"("deletedAt");
