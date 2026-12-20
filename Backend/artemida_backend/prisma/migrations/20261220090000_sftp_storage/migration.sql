CREATE TYPE "SftpState" AS ENUM ('STAGING', 'READY', 'DELETING');

-- Existing rows keep their PostgreSQL bytes and a NULL SFTP state.
ALTER TABLE "PrivateFile"
    ALTER COLUMN "content" DROP NOT NULL,
    ADD COLUMN "sftpState" "SftpState",
    ADD COLUMN "sha256" TEXT,
    ADD CONSTRAINT "PrivateFile_storage_check" CHECK (
      ("sftpState" IS NULL AND "content" IS NOT NULL AND "sha256" IS NULL)
      OR ("sftpState" IS NOT NULL AND "content" IS NULL AND "sha256" IS NOT NULL
          AND ("sftpState" = 'READY' OR NOT "bound"))
    );
CREATE INDEX "PrivateFile_sftpState_createdAt_idx" ON "PrivateFile"("sftpState", "createdAt");
