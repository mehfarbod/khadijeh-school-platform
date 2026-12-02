import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import SchoolEntityAvatar from "@/components/ui/SchoolEntityAvatar";
import { prisma } from "@/lib/prisma";

export default async function GraduatesPreview() {
  const graduates = await prisma.graduate.findMany({
    where: { isPublished: true },
    orderBy: [{ entranceExamYear: "desc" }, { lastName: "asc" }],
    take: 6,
    select: { firstName: true, lastName: true, entranceExamYear: true, major: true, university: true },
  });
  if (graduates.length === 0) return null;

  return (
    <section className="border-t border-[#E8E3D8] bg-white px-5 py-14 sm:px-8 md:py-20">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex items-center justify-between gap-4"><div className="flex items-center gap-3"><SchoolEntityAvatar variant="graduate" alt="تصویر فارغ‌التحصیلان مدرسه" className="h-14 w-14 ring-[#DBE7C1] sm:h-16 sm:w-16" /><div><p className="mb-2 text-xs font-semibold text-[#B86F5B]">افتخار مدرسه</p><h2 className="text-xl font-bold text-[#194342] md:text-2xl">فارغ‌التحصیلان</h2></div></div><Link href="/graduates" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#194342]">مشاهده همه<ArrowLeft className="h-3.5 w-3.5" /></Link></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{graduates.map((graduate, index) => <article key={`${graduate.firstName}-${graduate.lastName}-${index}`} className="rounded-2xl border border-[#DBE7C1] bg-[#FAF8F3] p-5"><SchoolEntityAvatar variant="graduate" alt={`تصویر فارغ‌التحصیل ${graduate.firstName} ${graduate.lastName}`} className="h-12 w-12 ring-[#DBE7C1]" /><h3 className="mt-4 font-bold">{graduate.firstName} {graduate.lastName}</h3><p className="mt-2 text-xs leading-6 text-[#667085]">{graduate.major} · {graduate.university}</p><p className="mt-3 text-[11px] text-[#667085]">سال کنکور {graduate.entranceExamYear}</p></article>)}</div>
      </div>
    </section>
  );
}
