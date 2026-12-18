ALTER TABLE "Submission" ADD COLUMN "individualStudentId" TEXT;
ALTER TABLE "SubmissionVersion" ADD COLUMN "requestId" TEXT;
CREATE UNIQUE INDEX "SubmissionVersion_submissionId_requestId_key"
    ON "SubmissionVersion" ("submissionId", "requestId");

-- Legacy and group submissions continue to use SubmissionMember. Do not
-- arbitrarily select a winner where historical membership is ambiguous.
CREATE UNIQUE INDEX "Submission_active_individual_key"
    ON "Submission" ("assignmentId", "individualStudentId")
    WHERE "deletedAt" IS NULL AND "individualStudentId" IS NOT NULL;
