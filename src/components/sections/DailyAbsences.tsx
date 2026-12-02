import { prisma } from "@/lib/prisma";
import { getSchoolDayRange } from "@/lib/school-date";
import DailyAbsencesSlider from "./DailyAbsencesSlider";

export default async function DailyAbsences() {
  const { dateKey: today, start, end } = getSchoolDayRange();
  const [legacyAbsences, studentAbsences] = await Promise.all([
    prisma.dailyAbsence.findMany({
      where: { dateKey: today },
      select: { firstName: true, lastName: true, grade: true },
    }),
    prisma.studentReviewItem.findMany({
      where: {
        type: "ABSENCE",
        isVisible: true,
        occurredAt: { gte: start, lt: end },
      },
      select: {
        student: {
          select: {
            firstName: true,
            lastName: true,
            enrollments: {
              where: { academicYear: { isCurrent: true } },
              select: {
                className: true,
                class: { select: { name: true } },
              },
              take: 1,
            },
          },
        },
      },
    }),
  ]);

  const combined = [
    ...legacyAbsences.map((item) => ({
      firstName: item.firstName,
      lastName: item.lastName,
      className: item.grade,
    })),
    ...studentAbsences.map((item) => ({
      firstName: item.student.firstName,
      lastName: item.student.lastName,
      className: item.student.enrollments[0]?.class?.name
        ?? item.student.enrollments[0]?.className
        ?? "کلاس ثبت نشده",
    })),
  ];
  const absences = Array.from(
    new Map(combined.map((item) => [`${item.firstName.trim()}|${item.lastName.trim()}|${item.className}`, item])).values(),
  ).sort((first, second) =>
    `${first.className}|${first.lastName}|${first.firstName}`.localeCompare(`${second.className}|${second.lastName}|${second.firstName}`, "fa"),
  );


  if (absences.length === 0) return null;

  return <DailyAbsencesSlider absences={absences} />;
}
