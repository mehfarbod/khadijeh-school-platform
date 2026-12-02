import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, ClipboardList } from "lucide-react";
import { notFound } from "next/navigation";
import Header from "@/components/layout/Header";
import CoursesFooter from "@/components/courses/CoursesFooter";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function ScientificGroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const group = await prisma.scientificGroup.findFirst({
    where: { id, isPublished: true },
    select: {
      name: true, description: true,
      leader: { select: { firstName: true, lastName: true, subject: true } },
      _count: { select: { members: true } },
      minutes: {
        where: { isPublished: true }, orderBy: [{ heldOn: "desc" }, { createdAt: "desc" }],
        select: { id: true, title: true, heldOn: true, topics: true, decisions: true, followUpActions: true, responsiblePerson: true, content: true, imageUrls: true },
      },
    },
  });
  if (!group) notFound();

  return <><Header /><main dir="rtl" className="min-h-screen bg-[#FAF8F3] px-5 py-12 sm:px-6"><div className="mx-auto max-w-[900px]">
    <Link href="/scientific-groups" className="inline-flex items-center gap-2 text-xs font-semibold text-[#194342]"><ArrowRight className="h-4 w-4" />بازگشت به گروه‌های علمی</Link>
    <header className="mt-6 rounded-2xl border border-[#DBE7C1] bg-white p-7"><h1 className="text-2xl font-bold text-[#194342]">{group.name}</h1>{group.description && <p className="mt-3 text-sm leading-8 text-[#667085]">{group.description}</p>}<div className="mt-4 flex flex-wrap gap-2 text-xs text-[#475467]">{group.leader && <span className="rounded-full bg-[#F1F5E8] px-3 py-1.5">مسئول: {group.leader.firstName} {group.leader.lastName}{group.leader.subject ? ` — ${group.leader.subject}` : ""}</span>}<span className="rounded-full bg-[#F1F5E8] px-3 py-1.5">{group._count.members} عضو</span></div></header>
    <div className="mt-6 space-y-4">{group.minutes.length ? group.minutes.map((minute) => <article key={minute.id} className="rounded-2xl border border-[#DBE7C1] bg-white p-6"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-bold text-[#1F2933]">{minute.title}</h2>{minute.heldOn && <span className="inline-flex items-center gap-1.5 text-xs text-[#667085]"><CalendarDays className="h-4 w-4" />{new Intl.DateTimeFormat("fa-IR-u-ca-persian", { dateStyle: "long" }).format(minute.heldOn)}</span>}</div><div className="mt-5 grid gap-4 sm:grid-cols-2">{minute.topics && <Detail title="موضوعات جلسه" text={minute.topics} icon={<ClipboardList className="h-4 w-4" />} />}{minute.decisions && <Detail title="تصمیمات" text={minute.decisions} icon={<CheckCircle2 className="h-4 w-4" />} />}{minute.followUpActions && <Detail title="اقدامات پیگیری" text={minute.followUpActions} />}{minute.responsiblePerson && <Detail title="مسئول پیگیری" text={minute.responsiblePerson} />}</div>{minute.content && <div className="mt-5 border-t border-[#EEEAE3] pt-5"><h3 className="text-xs font-bold text-[#194342]">متن کامل صورت‌جلسه</h3><div className="mt-2 whitespace-pre-wrap text-sm leading-8 text-[#475467]">{minute.content}</div></div>}<MinuteImages title={minute.title} imageUrls={minute.imageUrls} /></article>) : <div className="rounded-2xl border border-dashed border-[#DBE7C1] bg-white p-10 text-center text-sm text-[#667085]">هنوز صورت‌جلسه‌ای منتشر نشده است.</div>}</div>
  </div></main><CoursesFooter /></>;
}

function MinuteImages({ title, imageUrls }: { title: string; imageUrls: string[] }) {
  if (!imageUrls.length) return null;
  return <div className="mt-5"><h3 className="text-xs font-bold text-[#194342]">تصاویر صورت‌جلسه</h3><div className="mt-3 grid gap-3 sm:grid-cols-2">{imageUrls.map((imageUrl) => <a key={imageUrl} href={imageUrl} target="_blank" rel="noreferrer"><img src={imageUrl} alt={`تصویر صورت‌جلسه ${title}`} className="h-48 w-full rounded-xl border border-[#EEEAE3] object-cover" /></a>)}</div></div>;
}

function Detail({ title, text, icon }: { title: string; text: string; icon?: React.ReactNode }) {
  return <section className="rounded-xl bg-[#FAF8F5] p-4"><h3 className="flex items-center gap-2 text-xs font-bold text-[#194342]">{icon}{title}</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-[#667085]">{text}</p></section>;
}
