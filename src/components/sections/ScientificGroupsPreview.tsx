import Link from "next/link";
import { ArrowLeft, FlaskConical } from "lucide-react";

import { prisma } from "@/lib/prisma";

export default async function ScientificGroupsPreview() {
  const groups = await prisma.scientificGroup.findMany({
    where: { isPublished: true },
    orderBy: { name: "asc" },
    take: 6,
    select: {
      id: true,
      name: true,
      description: true,
      _count: { select: { minutes: { where: { isPublished: true } } } },
    },
  });

  if (groups.length === 0) return null;

  return (
    <section className="border-t border-[#E8E3D8] bg-white px-5 py-14 sm:px-8 md:py-20">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div><p className="mb-2 text-xs font-semibold text-[#B86F5B]">فعالیت علمی</p><h2 className="text-xl font-bold text-[#194342] md:text-2xl">گروه‌های علمی</h2></div>
          <Link href="/scientific-groups" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#194342]">مشاهده همه<ArrowLeft className="h-3.5 w-3.5" /></Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{groups.map((group) => <Link key={group.id} href={`/scientific-groups/${group.id}`} className="rounded-2xl border border-[#DBE7C1] bg-[#FAF8F3] p-5 transition hover:border-[#194342]/30 hover:shadow-sm"><FlaskConical className="h-5 w-5 text-[#194342]" /><h3 className="mt-4 font-bold text-[#1F2933]">{group.name}</h3>{group.description && <p className="mt-2 line-clamp-2 text-xs leading-6 text-[#667085]">{group.description}</p>}<p className="mt-4 text-[11px] text-[#667085]">{group._count.minutes} صورت‌جلسه منتشرشده</p></Link>)}</div>
      </div>
    </section>
  );
}
