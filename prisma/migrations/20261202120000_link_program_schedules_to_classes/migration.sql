-- Link new weekly/exam schedule entries to an exact class while preserving
-- existing name-only entries as nullable legacy records.
ALTER TABLE "WeeklyScheduleEntry" ADD COLUMN "classId" TEXT;
ALTER TABLE "ExamScheduleEntry" ADD COLUMN "classId" TEXT;

DROP INDEX "WeeklyScheduleEntry_scheduleId_className_day_startTime_key";

CREATE UNIQUE INDEX "WeeklyScheduleEntry_scheduleId_classId_day_startTime_key"
  ON "WeeklyScheduleEntry"("scheduleId", "classId", "day", "startTime");
CREATE INDEX "WeeklyScheduleEntry_classId_idx" ON "WeeklyScheduleEntry"("classId");
CREATE INDEX "ExamScheduleEntry_classId_idx" ON "ExamScheduleEntry"("classId");

ALTER TABLE "WeeklyScheduleEntry"
  ADD CONSTRAINT "WeeklyScheduleEntry_classId_fkey"
  FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ExamScheduleEntry"
  ADD CONSTRAINT "ExamScheduleEntry_classId_fkey"
  FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE SET NULL ON UPDATE CASCADE;
