import { School } from "lucide-react";
import Header from "@/components/layout/Header";
import CoursesFooter from "@/components/courses/CoursesFooter";
import PublicClassCard from "@/components/classes/PublicClassCard";
import { formatPersianGrade } from "@/lib/persian";
import { prisma } from "@/lib/prisma";
import { formatAcademicField } from "@/lib/academic-fields";

export const dynamic = "force-dynamic";

export default async function ClassesPage() {
  const currentYear = await prisma.academicYear.findFirst({
    where: { isCurrent: true },
    select: {
      title: true,
      classes: {
        where: { isActive: true },
        orderBy: [{ grade: "asc" }, { name: "asc" }],
        select: {
          id: true,
          grade: true,
          academicField: true,
          name: true,
          enrollments: {
            where: { student: { isActive: true } },
            orderBy: [{ student: { lastName: "asc" } }, { student: { firstName: "asc" } }],
            select: {
              student: {
                select: {
                  firstName: true,
                  lastName: true,
                },
              },
            },
          },
        },
      },
    },
  });

  return (
    <>
      <Header />
      <main dir="rtl" className="min-h-screen bg-[#FAF8F3] px-5 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto max-w-[1100px]">
          <div className="rounded-[22px] border border-[#DBE7C1] bg-white p-7 sm:p-10">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DBE7C1]/60">
              <School className="h-7 w-7 text-[#194342]" />
            </div>
            <h1 className="mt-5 text-2xl font-bold text-[#194342]">کلاس‌ها</h1>
            <p className="mt-3 text-sm leading-8 text-[#667085]">
              کلاس‌های فعال {currentYear ? `سال تحصیلی ${currentYear.title}` : "مدرسه"} در این بخش نمایش داده می‌شوند.
            </p>
          </div>

          {currentYear?.classes.length ? (
            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              {currentYear.classes.map((schoolClass) => (
                <PublicClassCard
                  key={schoolClass.id}
                  name={schoolClass.name}
                  gradeLabel={formatPersianGrade(schoolClass.grade) ?? "پایه نامشخص"}
                  academicFieldLabel={formatAcademicField(schoolClass.academicField)}
                  students={schoolClass.enrollments.map((enrollment) => enrollment.student)}
                />
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-[#DBE7C1] bg-white p-10 text-center text-sm text-[#667085]">
              هنوز کلاس فعالی برای نمایش ثبت نشده است.
            </div>
          )}
        </div>
      </main>
      <CoursesFooter />
    </>
  );
}
