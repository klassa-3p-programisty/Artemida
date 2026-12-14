-- CreateEnum
CREATE TYPE "SubmissionStatus" AS ENUM ('PENDING', 'IN_REVIEW', 'REVIEWED', 'RETURNED');

-- AlterTable
ALTER TABLE "SubmissionVersion" ADD COLUMN     "status" "SubmissionStatus" NOT NULL DEFAULT 'PENDING';
