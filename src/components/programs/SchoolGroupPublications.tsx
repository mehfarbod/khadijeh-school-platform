import Link from "next/link";
import { CalendarDays } from "lucide-react";

import { prisma } from "@/lib/prisma";

const typeLabels = {
  MINUTES: "صورت‌جلسه",
  REPORT: "گزارش جلسه",
  INFORMATION: "محتوای اطلاع‌رسانی",
} as const;

const PAGE_SIZE = 10;

export default async function SchoolGroupPublications({ programId, page, basePath, showEmpty = true }: { programId: string; page: number; basePath: string; showEmpty?: boolean }) {
  const safePage = Math.max(1, page);
  const where = { programId, status: "PUBLISHED" as const };
  const total = await prisma.schoolGroupPublication.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(safePage, totalPages);
  const items = await prisma.schoolGroupPublication.findMany({
    where,
    orderBy: [{ displayOrder: "asc" }, { heldOn: "desc" }, { createdAt: "desc" }],
    skip: (currentPage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: { id: true, type: true, title: true, heldOn: true, topics: true, decisions: true, content: true },
  });

  if (items.length === 0) {
    return showEmpty ? <div className="rounded-2xl bg-[#FAF8F5] px-5 py-12 text-center text-sm text-[#98A2B3]">هنوز محتوای منتشرشده‌ای برای این گروه وجود ندارد.</div> : null;
  }

  return (
    <section className="space-y-4" aria-label="محتواها و صورت‌جلسات منتشرشده">
      {items.map((item) => (
        <article key={item.id} className="rounded-2xl border border-[#DBE7C1] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="rounded-full bg-[#F1F5E8] px-3 py-1 text-[11px] font-semibold text-[#194342]">{typeLabels[item.type]}</span>
            {item.heldOn && <span className="inline-flex items-center gap-1.5 text-xs text-[#667085]"><CalendarDays className="h-4 w-4" />{new Intl.DateTimeFormat("fa-IR-u-ca-persian", { dateStyle: "medium" }).format(item.heldOn)}</span>}
          </div>
          <h2 className="mt-4 text-base font-bold text-[#1F2933]">{item.title}</h2>
          {item.topics && <div className="mt-4 rounded-xl bg-[#FAF8F5] p-4"><h3 className="text-xs font-bold text-[#194342]">موضوعات مطرح‌شده</h3><p className="mt-2 whitespace-pre-wrap text-xs leading-7 text-[#667085]">{item.topics}</p></div>}
          {item.decisions && <div className="mt-3 rounded-xl bg-[#F5F8EE] p-4"><h3 className="text-xs font-bold text-[#194342]">تصمیم‌ها و نتایج</h3><p className="mt-2 whitespace-pre-wrap text-xs leading-7 text-[#667085]">{item.decisions}</p></div>}
          <div className="mt-4 whitespace-pre-wrap text-sm leading-8 text-[#475467]">{item.content}</div>
        </article>
      ))}
      {totalPages > 1 && <nav aria-label="صفحه‌بندی محتواهای گروه" className="flex items-center justify-center gap-3 pt-3"><Link aria-disabled={currentPage <= 1} className={`rounded-lg border px-4 py-2 text-xs ${currentPage <= 1 ? "pointer-events-none opacity-40" : "hover:bg-white"}`} href={`${basePath}?page=${currentPage - 1}`}>صفحه قبل</Link><span className="text-xs text-[#667085]">صفحه {currentPage} از {totalPages}</span><Link aria-disabled={currentPage >= totalPages} className={`rounded-lg border px-4 py-2 text-xs ${currentPage >= totalPages ? "pointer-events-none opacity-40" : "hover:bg-white"}`} href={`${basePath}?page=${currentPage + 1}`}>صفحه بعد</Link></nav>}
    </section>
  );
}
