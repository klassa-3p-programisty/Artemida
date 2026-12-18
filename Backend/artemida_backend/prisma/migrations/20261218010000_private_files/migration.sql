CREATE TABLE "PrivateFile" (
    "id" TEXT PRIMARY KEY,
    "ownerId" INTEGER NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "content" BYTEA NOT NULL,
    "bound" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "PrivateFile_bound_createdAt_idx" ON "PrivateFile"("bound", "createdAt");
