import { Cake, Sparkles } from "lucide-react";
import SchoolEntityAvatar from "@/components/ui/SchoolEntityAvatar";
import { SCHOOL_TIME_ZONE } from "@/lib/school-date";

type BirthdayStudent = {
  id: string;
  firstName: string;
  lastName: string;
  grade: string;
  type: "student" | "staff" | "manual";
};

function todayLabel() {
  return new Intl.DateTimeFormat("fa-IR", {
    calendar: "persian",
    timeZone: SCHOOL_TIME_ZONE,
    day: "numeric",
    month: "long",
  }).format(new Date());
}

export default function SchoolCelebrations({
  birthdays,
}: {
  birthdays: BirthdayStudent[];
}) {
  if (birthdays.length === 0) return null;

  return (
    <section className="border-t border-[#E8E3D8] bg-[#FAF8F3] px-5 py-14 sm:px-8 md:py-16">
      <div className="mx-auto max-w-7xl">
        <div className="mb-9 text-center">
          <div className="flex items-center justify-center gap-3">
            <Cake className="h-6 w-6 text-[#194342]" strokeWidth={1.7} />
            <span className="text-[13px] font-semibold text-[#667085]">
              {todayLabel()}
            </span>
            <span className="h-4 w-px bg-[#D5DAD2]" />
            <h2 className="text-[22px] font-bold text-[#194342]">
              جشن‌های کوچک مدرسه
            </h2>
          </div>

          <p className="mt-2 text-[13px] text-[#667085]">
            امروز یک بهانه برای شادی داریم
          </p>
        </div>

        <div className="mx-auto flex max-w-4xl flex-wrap justify-center gap-4">
          {birthdays.map((student) => (
            <article
              key={`${student.type}-${student.id}-birthday`}
              className="flex w-full max-w-[360px] items-center gap-4 rounded-2xl border border-[#DBE7C1] bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
            >
              <SchoolEntityAvatar
                variant={student.type === "staff" ? "staff-birthday" : "student-birthday"}
                alt={
                  student.type === "staff"
                    ? `تصویر تولد ${student.firstName} ${student.lastName} از کادر مدرسه`
                    : `تصویر تولد دانش‌آموز ${student.firstName} ${student.lastName}`
                }
                className="h-16 w-16 ring-[#DBE7C1]"
              />

              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-bold text-[#1F2933]">
                  {student.firstName} {student.lastName}
                </h3>

                <div className="mt-1 flex items-center gap-2">
                  <span className="rounded-full bg-[#F1F5E8] px-2 py-0.5 text-[10px] font-semibold text-[#194342]">
                    {student.type === "staff" ? "کادر مدرسه" : "دانش‌آموز"}
                  </span>
                  {student.type !== "staff" && (
                    <p className="text-xs text-[#667085]">{student.grade}</p>
                  )}
                </div>
              </div>

              <div className="hidden shrink-0 items-center gap-1.5 rounded-lg bg-[#DBE7C1] px-3 py-2 sm:flex">
                <Sparkles
                  className="h-3.5 w-3.5 text-[#194342]"
                  strokeWidth={1.7}
                />
                <span className="text-[10px] font-semibold text-[#194342]">
                  روز شادی
                </span>
              </div>
            </article>
          ))}
        </div>

        <p className="mt-6 text-center text-xs text-[#667085]">
          تولدتان مبارک؛ امیدواریم سالی پر از موفقیت و شادی داشته باشید 🌱
        </p>
      </div>
    </section>
  );
}
