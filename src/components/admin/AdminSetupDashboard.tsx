"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import AdminLayout from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { formatPersianGrade } from "@/lib/persian";
import { cn } from "@/lib/utils";

type SetupStatus = {
  sections: Record<
    "academicYears" | "classes" | "subjects" | "classSubjects" | "teacherAssignments"
    | "students" | "enrollments" | "staff" | "staffAccounts",
    number
  >;
  missing: Record<
    "classesWithoutSubjects" | "classSubjectsWithoutTeachers" | "studentsWithoutEnrollments" | "staffWithoutAccounts",
    number
  >;
  missingDetails: {
    classesWithoutSubjects: Array<{ id: string; name: string; grade: string }>;
    classSubjectsWithoutTeachers: Array<{
      id: string;
      className: string;
      subjectName: string;
      academicYear: string;
    }>;
    studentsWithoutEnrollments: Array<{ id: string; firstName: string; lastName: string }>;
    staffWithoutAccounts: Array<{ id: string; firstName: string; lastName: string }>;
  };
  legacy: Record<"teacherAssignments" | "grades" | "assessments", {
    total: number;
    linked: number;
    unlinked: number;
    reasons: Array<{ label: string; count: number }>;
  }>;
};

export default function AdminSetupDashboard() {
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/setup-status", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "دریافت وضعیت راه‌اندازی انجام نشد.");
      setStatus(data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "دریافت وضعیت راه‌اندازی انجام نشد.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const sections = useMemo(() => status ? [
    { label: "سال‌های تحصیلی", description: "سال جاری و بازه زمانی مدرسه را تعریف کنید.", total: status.sections.academicYears, missing: 0, href: "/admin/academic-years", ready: status.sections.academicYears > 0 },
    { label: "کلاس‌ها و پایه‌ها", description: "کلاس‌ها را برای سال تحصیلی و پایه درست بسازید.", total: status.sections.classes, missing: 0, href: "/admin/classes", ready: status.sections.classes > 0 },
    { label: "کاتالوگ درس‌ها", description: "نام استاندارد درس‌ها را یک‌بار در کاتالوگ ثبت کنید.", total: status.sections.subjects, missing: 0, href: "/admin/subjects", ready: status.sections.subjects > 0 },
    { label: "درس‌های تخصیص‌یافته به کلاس", description: "درس‌های کاتالوگ را به کلاس‌های مربوط متصل کنید.", total: status.sections.classSubjects, missing: status.missing.classesWithoutSubjects, missingDetails: status.missingDetails.classesWithoutSubjects.map((item) => ({ id: item.id, label: `کلاس ${item.name}، ${formatPersianGrade(item.grade) ?? item.grade}، درس تخصیص داده نشده است.` })), href: "/admin/subjects", ready: status.sections.classSubjects > 0 && status.missing.classesWithoutSubjects === 0 },
    { label: "تخصیص معلم", description: "معلم هر درس و کلاس را مشخص کنید.", total: status.sections.teacherAssignments, missing: status.missing.classSubjectsWithoutTeachers, missingDetails: status.missingDetails.classSubjectsWithoutTeachers.map((item) => ({ id: item.id, label: `کلاس ${item.className}، درس ${item.subjectName}، سال تحصیلی ${item.academicYear}، معلم ندارد.` })), href: "/admin/classes", ready: status.sections.teacherAssignments > 0 && status.missing.classSubjectsWithoutTeachers === 0 },
    { label: "دانش‌آموزان", description: "پرونده دانش‌آموزان را از فرم مدیریت ثبت کنید.", total: status.sections.students, missing: 0, href: "/admin/students", ready: status.sections.students > 0 },
    { label: "ثبت‌نام‌های تحصیلی", description: "هر دانش‌آموز را در سال، پایه و کلاس صحیح ثبت‌نام کنید.", total: status.sections.enrollments, missing: status.missing.studentsWithoutEnrollments, missingDetails: status.missingDetails.studentsWithoutEnrollments.map((item) => ({ id: item.id, label: `دانش‌آموز ${item.firstName} ${item.lastName}، ثبت‌نام تحصیلی ندارد.` })), href: "/admin/students", ready: status.sections.enrollments > 0 && status.missing.studentsWithoutEnrollments === 0 },
    { label: "کادر مدرسه", description: "اطلاعات هر عضو کادر را مستقل ثبت و مدیریت کنید.", total: status.sections.staff, missing: 0, href: "/admin/staff", ready: status.sections.staff > 0 },
    { label: "حساب‌های مستقل کادر", description: "برای کادر مجاز حساب مستقل با نقش مناسب ایجاد کنید.", total: status.sections.staffAccounts, missing: status.missing.staffWithoutAccounts, missingDetails: status.missingDetails.staffWithoutAccounts.map((item) => ({ id: item.id, label: `عضو کادر ${item.firstName} ${item.lastName}، حساب ورود ندارد.` })), href: "/admin/users", ready: status.sections.staffAccounts > 0 && status.missing.staffWithoutAccounts === 0 },
  ] : [], [status]);

  return <AdminLayout>
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#B86F5B]">آماده‌سازی اطلاعات واقعی مدرسه</p>
          <h1 className="mt-2 text-2xl font-bold">داشبورد راه‌اندازی مدرسه</h1>
          <p className="mt-2 max-w-3xl text-sm leading-7 text-[#667085]">
            اطلاعات را به‌ترتیب سال تحصیلی، کلاس، درس، تخصیص درس و معلم، سپس کادر و دانش‌آموزان از فرم‌های سایت وارد کنید. این صفحه هیچ داده آزمایشی ایجاد نمی‌کند.
          </p>
        </div>
        <Button type="button" variant="outline" disabled={loading} onClick={() => void load()} className="gap-2">
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> به‌روزرسانی وضعیت
        </Button>
      </header>

      {loading && !status ? <div className="rounded-2xl border bg-white p-10 text-center text-sm text-[#667085]">در حال دریافت وضعیت...</div> :
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {sections.map((section) => <Link key={section.label} href={section.href} className="rounded-2xl border border-[#E7E2DA] bg-white p-5 transition hover:border-[#B9C99B] hover:shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold">{section.label}</h2>
                <p className="mt-2 text-2xl font-bold text-[#194342]">{section.total.toLocaleString("fa-IR")}</p>
              </div>
              <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold", section.ready ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800")}>
                {section.ready ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
                {section.ready ? "آماده" : "نیازمند تکمیل"}
              </span>
            </div>
            <p className="mt-3 text-xs leading-6 text-[#667085]">{section.description}</p>
            {section.missingDetails && section.missingDetails.length > 0 && <ul className="mt-2 space-y-1.5 text-xs leading-5 text-amber-800">
              {section.missingDetails.map((detail) => <li key={detail.id}>• {detail.label}</li>)}
            </ul>}
            <p className="mt-4 text-xs font-medium text-[#194342]">ورود دستی به بخش مدیریت ←</p>
          </Link>)}
        </div>}

      {status && <section className="rounded-2xl border border-[#E7E2DA] bg-white p-5">
        <h2 className="font-bold">گزارش فقط‌خواندنی پیوند سوابق قدیمی درس</h2>
        <p className="mt-1 text-xs leading-6 text-[#667085]">این گزارش هیچ رکوردی را ادغام یا اصلاح نمی‌کند. موارد مبهم باید پس از بررسی انسانی تعیین تکلیف شوند.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {Object.entries({ teacherAssignments: "تخصیص‌های معلم", grades: "نمره‌ها", assessments: "ارزیابی‌ها" }).map(([key, label]) => {
            const item = status.legacy[key as keyof SetupStatus["legacy"]];
            return <div key={key} className="rounded-xl bg-[#FAF8F5] p-4 text-xs">
              <h3 className="text-sm font-bold">{label}</h3>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <span>کل<br /><b>{item.total.toLocaleString("fa-IR")}</b></span>
                <span>پیوندشده<br /><b>{item.linked.toLocaleString("fa-IR")}</b></span>
                <span>بدون پیوند<br /><b>{item.unlinked.toLocaleString("fa-IR")}</b></span>
              </div>
              {item.reasons.length > 0 && <ul className="mt-3 space-y-1.5 text-[#667085]">{item.reasons.map((reason) => <li key={reason.label}>• {reason.label}: {reason.count.toLocaleString("fa-IR")}</li>)}</ul>}
            </div>;
          })}
        </div>
      </section>}
    </div>
  </AdminLayout>;
}
