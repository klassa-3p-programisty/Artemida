-- Add shared-calendar metadata without changing or exposing existing personal records.
CREATE TYPE "CalendarEventKind" AS ENUM ('LESSON', 'EXAM', 'ASSIGNMENT', 'MEETING', 'HOLIDAY', 'OTHER');
CREATE TYPE "CalendarEventVisibility" AS ENUM ('SCHOOL', 'CLASS', 'LEGACY_PRIVATE');

ALTER TABLE "CalendarEvent" RENAME COLUMN "type" TO "legacyType";
ALTER TABLE "CalendarEvent"
  ADD COLUMN "type" "CalendarEventKind" NOT NULL DEFAULT 'OTHER',
  ADD COLUMN "allDay" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "visibility" "CalendarEventVisibility" NOT NULL DEFAULT 'LEGACY_PRIVATE',
  ADD COLUMN "classId" INTEGER;

ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_classId_fkey"
  FOREIGN KEY ("classId") REFERENCES "SchoolClass"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Old timestamps are TIMESTAMP(3) and are treated as UTC by Prisma/the API.
-- Legacy records can have no end time; shared events must have a valid interval.
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_shared_state_check" CHECK (
  "visibility" = 'LEGACY_PRIVATE' OR (
    "endsAt" IS NOT NULL AND "startsAt" < "endsAt"
    AND length(btrim("title")) BETWEEN 1 AND 160
    AND ("description" IS NULL OR length("description") <= 5000)
    AND (("visibility" = 'SCHOOL' AND "classId" IS NULL)
      OR ("visibility" = 'CLASS' AND "classId" IS NOT NULL))
    AND (NOT "allDay" OR (
      "startsAt" = date_trunc('day', "startsAt")
      AND "endsAt" = date_trunc('day', "endsAt")
    ))
  )
);

CREATE INDEX "CalendarEvent_visibility_deletedAt_startsAt_idx" ON "CalendarEvent"("visibility", "deletedAt", "startsAt");
CREATE INDEX "CalendarEvent_classId_deletedAt_startsAt_idx" ON "CalendarEvent"("classId", "deletedAt", "startsAt");
CREATE INDEX "CalendarEvent_type_startsAt_idx" ON "CalendarEvent"("type", "startsAt");
CREATE INDEX "CalendarEvent_endsAt_idx" ON "CalendarEvent"("endsAt");
