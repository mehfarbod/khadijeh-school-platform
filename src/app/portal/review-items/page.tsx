import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertCircle, CalendarDays, CheckCircle2, Clock3, Eye, Info, UserCheck } from "lucide-react";

import { getAuthenticatedStudent } from "@/lib/auth/student-session";
import { prisma } from "@/lib/prisma";
import StudentPortalShell from "@/components/student/StudentPortalShell";

export const metadata = {
  title: "کارنمای تربیتی | دبیرستان شاهد حضرت خدیجه (ص)",
};

const typeLabels = { ATTENDANCE: "حضور", ABSENCE: "غیبت", LATE: "تأخیر", DISCIPLINE: "انضباطی", GENERAL: "سایر موارد" } as const;
const typeIcons = { ATTENDANCE: UserCheck, ABSENCE: CalendarDays, LATE: Clock3, DISCIPLINE: AlertCircle, GENERAL: Info } as const;
const statusLabels = { OPEN: "نیازمند پیگیری", REVIEWED: "بررسی شده", RESOLVED: "مختومه" } as const;
const statusStyles = {
  OPEN: "bg-[#FDF0EC] text-[#A45F4D]",
  REVIEWED: "bg-[#EEF4FA] text-[#335F85]",
  RESOLVED: "bg-[#F1F5E8] text-[#27745A]",
} as const;
const statusIcons = { OPEN: AlertCircle, REVIEWED: Eye, RESOLVED: CheckCircle2 } as const;
const recordTypes = ["ATTENDANCE", "ABSENCE", "LATE", "DISCIPLINE", "GENERAL"] as const;
const categoryFilters = [
  { key: "ATTENDANCE", label: "حضور و غیاب", types: ["ATTENDANCE", "ABSENCE"] },
  { key: "LATE", label: "تأخیر", types: ["LATE"] },
  { key: "DISCIPLINE", label: "انضباط", types: ["DISCIPLINE"] },
  { key: "GENERAL", label: "ارزیابی عمومی", types: ["GENERAL"] },
] as const;

type PageProps = {
  searchParams: Promise<{ category?: string }>;
};

export default async function StudentReviewItemsPage({ searchParams }: PageProps) {
  const student = await getAuthenticatedStudent();

  if (!student) redirect("/portal/login");
  if (student.studentAccount?.mustChangePassword) redirect("/portal/change-password");

  const params = await searchParams;
  const selectedCategory = categoryFilters.find((filter) => filter.key === params.category) ?? null;

  const items = await prisma.studentReviewItem.findMany({
    where: { studentId: student.id, isVisible: true },
    select: {
      id: true,
      type: true,
      title: true,
      description: true,
      occurredAt: true,
      status: true,
      createdAt: true,
    },
    orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
  });
  const statusCounts = {
    OPEN: items.filter((item) => item.status === "OPEN").length,
    REVIEWED: items.filter((item) => item.status === "REVIEWED").length,
    RESOLVED: items.filter((item) => item.status === "RESOLVED").length,
  };
  const profileTypes = recordTypes.map((type) => ({
    type,
    count: items.filter((item) => item.type === type).length,
  }));
  const chronologicalItems = [...items].sort((first, second) => {
    const firstDate = first.occurredAt ?? first.createdAt;
    const secondDate = second.occurredAt ?? second.createdAt;
    return secondDate.getTime() - firstDate.getTime();
  });
  const filteredItems = selectedCategory
    ? chronologicalItems.filter((item) => selectedCategory.types.includes(item.type as never))
    : chronologicalItems;

  return (
    <StudentPortalShell title="کارنمای تربیتی" description="حضور، غیبت، تأخیر و سوابق انضباطی ثبت‌شده توسط مدرسه">
      {items.length === 0 ? (
        <section className="rounded-2xl border border-[#E7E2DA] bg-white p-10 text-center shadow-[0_10px_35px_rgba(26,35,50,0.05)]">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F1F5E8] text-[#27745A]">
            <CheckCircle2 className="h-7 w-7" strokeWidth={1.7} />
          </div>
          <h2 className="mt-4 font-bold text-[#1A2332]">موردی برای بررسی وجود ندارد</h2>
          <p className="mt-2 text-xs leading-6 text-[#667085]">در حال حاضر سابقه آموزشی یا رفتاری قابل نمایشی برای شما ثبت نشده است.</p>
        </section>
      ) : (
        <div className="space-y-5">
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-label="خلاصه کارنمای تربیتی">
            {profileTypes.map(({ type, count }) => {
              const TypeIcon = typeIcons[type];
              return (
                <div key={type} className="rounded-xl border border-[#E7E2DA] bg-white p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-[#667085]">{typeLabels[type]}</span>
                    <TypeIcon className="h-4 w-4 text-[#194342]" aria-hidden="true" />
                  </div>
                  <p className="mt-2 text-xl font-bold text-[#1A2332]">{count}</p>
                </div>
              );
            })}
          </section>

          <section className="grid gap-3 sm:grid-cols-3" aria-label="خلاصه وضعیت موارد">
            {(["OPEN", "REVIEWED", "RESOLVED"] as const).map((status) => {
              const StatusIcon = statusIcons[status];

              return (
                <div key={status} className="rounded-xl border border-[#E7E2DA] bg-white p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-[#667085]">{statusLabels[status]}</span>
                    <StatusIcon className="h-4 w-4 text-[#194342]" aria-hidden="true" />
                  </div>
                  <p className="mt-2 text-xl font-bold text-[#1A2332]">{statusCounts[status]}</p>
                </div>
              );
            })}
          </section>

          <nav className="flex flex-wrap gap-2 rounded-2xl border border-[#E7E2DA] bg-white p-3" aria-label="فیلتر دسته‌بندی سوابق">
            <Link
              href="/portal/review-items"
              aria-current={selectedCategory === null ? "page" : undefined}
              className={`rounded-full px-3 py-2 text-xs font-medium transition-colors ${selectedCategory === null ? "bg-[#194342] text-white" : "bg-[#FAF8F5] text-[#667085] hover:text-[#194342]"}`}
            >
              همه موارد ({items.length})
            </Link>
            {categoryFilters.map((filter) => {
              const count = items.filter((item) => filter.types.includes(item.type as never)).length;
              return (
              <Link
                key={filter.key}
                href={`/portal/review-items?category=${filter.key}`}
                aria-current={selectedCategory?.key === filter.key ? "page" : undefined}
                className={`rounded-full px-3 py-2 text-xs font-medium transition-colors ${selectedCategory?.key === filter.key ? "bg-[#194342] text-white" : "bg-[#FAF8F5] text-[#667085] hover:text-[#194342]"}`}
              >
                {filter.label} ({count})
              </Link>
              );
            })}
          </nav>

          {filteredItems.length === 0 ? (
            <section className="rounded-2xl border border-dashed border-[#D8D2C8] bg-white p-8 text-center">
              <p className="text-sm font-medium text-[#667085]">در این دسته سابقه‌ای ثبت نشده است.</p>
            </section>
          ) : (
            <section
              className="relative space-y-4 before:absolute before:bottom-6 before:right-[21px] before:top-6 before:w-px before:bg-[#DCE5D4]"
              aria-label="خط زمانی کارنمای تربیتی"
            >
              {filteredItems.map((item) => {
                const isOpen = item.status === "OPEN";
                const Icon = typeIcons[item.type as keyof typeof typeIcons] ?? Info;
                const status = item.status as keyof typeof statusLabels;
                const StatusIcon = statusIcons[status] ?? Info;
                const recordDate = item.occurredAt ?? item.createdAt;

                return (
                  <article key={item.id} className="relative pr-16">
                    <div className={`absolute right-0 top-5 z-10 flex h-11 w-11 items-center justify-center rounded-xl ring-4 ring-[#FAF8F5] ${isOpen ? "bg-[#FDF0EC] text-[#B86F5B]" : "bg-[#F1F5E8] text-[#27745A]"}`}>
                      <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                    </div>
                    <div className="rounded-2xl border border-[#E7E2DA] bg-white p-5 shadow-[0_8px_25px_rgba(26,35,50,0.04)]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-semibold text-[#98A2B3]">{typeLabels[item.type as keyof typeof typeLabels]}</span>
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-medium ${statusStyles[status] ?? "bg-[#F3F4F6] text-[#667085]"}`}>
                          <StatusIcon className="h-3 w-3" aria-hidden="true" />
                          {statusLabels[status] ?? "نامشخص"}
                        </span>
                      </div>
                      <h2 className="mt-2 font-semibold text-[#1A2332]">
                        {item.title || typeLabels[item.type as keyof typeof typeLabels]}
                      </h2>
                      {item.description ? (
                        <div className="mt-3 rounded-xl bg-[#FAF8F5] p-3">
                          <p className="text-[10px] font-semibold text-[#98A2B3]">توضیحات مدرسه</p>
                          <p className="mt-1 whitespace-pre-wrap text-sm leading-7 text-[#667085]">{item.description}</p>
                        </div>
                      ) : null}
                      {isOpen ? (
                        <p className="mt-3 text-xs font-semibold text-[#A45F4D]">
                          این مورد هنوز باز است و نیاز به توجه یا پیگیری شما دارد.
                        </p>
                      ) : null}
                      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[#98A2B3]">
                        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                        {new Intl.DateTimeFormat("fa-IR-u-ca-persian", { dateStyle: "medium" }).format(recordDate)}
                      </p>
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </div>
      )}
    </StudentPortalShell>
  );
}
