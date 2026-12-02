import Link from "next/link";
import { ArrowLeft, Award } from "lucide-react";
import { prisma } from "@/lib/prisma";

const semesterLabel = { FIRST: "نوبت اول", SECOND: "نوبت دوم" } as const;

export default async function OutstandingStudentsPreview() {
  const records = await prisma.outstandingStudent.findMany({ where: { isPublished: true, student: { isActive: true } }, orderBy: [{ academicYear: { title: "desc" } }, { semester: "asc" }, { student: { lastName: "asc" } }], take: 6, select: { semester: true, gpa: true, student: { select: { firstName: true, lastName: true } }, academicYear: { select: { title: true } } } });
  if (!records.length) return null;
  return <section className="border-t border-[#E8E3D8] bg-[#FAF8F3] px-5 py-14 sm:px-8 md:py-20"><div className="mx-auto max-w-7xl"><div className="mb-8 flex items-center justify-between gap-4"><div><p className="mb-2 text-xs font-semibold text-[#B86F5B]">کوشش تحصیلی</p><h2 className="text-xl font-bold text-[#194342] md:text-2xl">دانش‌آموزان ممتاز</h2></div><Link href="/outstanding-students" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#194342]">مشاهده همه<ArrowLeft className="h-3.5 w-3.5" /></Link></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{records.map((record, index) => <article key={`${record.student.firstName}-${record.student.lastName}-${record.academicYear.title}-${record.semester}-${index}`} className="rounded-2xl border border-[#DBE7C1] bg-white p-5"><Award className="h-5 w-5 text-[#B86F5B]" /><h3 className="mt-4 font-bold">{record.student.firstName} {record.student.lastName}</h3><p className="mt-2 text-xs text-[#667085]">{semesterLabel[record.semester]} · سال تحصیلی {record.academicYear.title}</p>{record.gpa && <p className="mt-2 text-xs font-semibold text-[#194342]">معدل: {record.gpa.toString()}</p>}</article>)}</div></div></section>;
}
