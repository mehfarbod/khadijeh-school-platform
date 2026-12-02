import { redirect } from "next/navigation";
import { LockKeyhole } from "lucide-react";

import { getAuthenticatedStudent } from "@/lib/auth/student-session";
import { getCurrentStudentEnrollment } from "@/lib/student-current-grade";
import { getPersianGradeName } from "@/lib/persian";
import StudentPortalShell from "@/components/student/StudentPortalShell";
import SchoolEntityAvatar from "@/components/ui/SchoolEntityAvatar";

export const metadata = {
  title: "پروفایل دانش‌آموز | دبیرستان شاهد حضرت خدیجه (ص)",
};

function InfoItem({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="rounded-xl border border-[#E7E2DA] bg-[#FCFDF9] p-4">
      <p className="text-[11px] text-[#98A2B3]">{label}</p>
      <p className="mt-1 text-sm font-medium text-[#344054]">{value || "ثبت نشده"}</p>
    </div>
  );
}

function maskNationalId(nationalId: string | null) {
  return nationalId ? `••••••${nationalId.slice(-4)}` : null;
}

export default async function StudentProfilePage() {
  const student = await getAuthenticatedStudent();

  if (!student) redirect("/portal/login");
  if (student.studentAccount?.mustChangePassword) redirect("/portal/change-password");

  const enrollment = getCurrentStudentEnrollment(student.enrollments);

  return (
    <StudentPortalShell title="پروفایل" description="اطلاعات شخصی، تحصیلی و اطلاعات تماس">
      <section className="rounded-2xl border border-[#E7E2DA] bg-white p-5 shadow-[0_10px_35px_rgba(26,35,50,0.05)] sm:p-6">
        <div className="flex items-center gap-4">
          <SchoolEntityAvatar variant="student" alt={`تصویر ${student.firstName} ${student.lastName}`} className="h-12 w-12 ring-[#DBE7C1]" />
          <div>
            <p className="text-xs text-[#98A2B3]">حساب دانش‌آموزی</p>
            <h2 className="mt-1 text-lg font-bold text-[#1A2332]">{student.firstName} {student.lastName}</h2>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#1A2332]">اطلاعات هویتی</h2>
          <p className="mt-1 text-xs text-[#667085]">این اطلاعات توسط مدرسه مدیریت می‌شوند.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <InfoItem label="نام" value={student.firstName} />
          <InfoItem label="نام خانوادگی" value={student.lastName} />
          <InfoItem label="کد ملی" value={maskNationalId(student.nationalId)} />
          <InfoItem label="تاریخ تولد" value={student.birthday ? new Intl.DateTimeFormat("fa-IR").format(student.birthday) : null} />
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#1A2332]">اطلاعات تحصیلی</h2>
          <p className="mt-1 text-xs text-[#667085]">پایه و کلاس توسط مدرسه تعیین می‌شود.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <InfoItem label="سال تحصیلی" value={enrollment?.academicYear.title} />
          <InfoItem label="پایه" value={getPersianGradeName(enrollment?.grade)} />
          <InfoItem label="کلاس" value={enrollment?.className} />
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#1A2332]">اطلاعات تماس</h2>
          <p className="mt-1 text-xs text-[#667085]">اطلاعات ثبت‌شده در پرونده دانش‌آموزی شما</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <InfoItem label="شماره موبایل دانش‌آموز" value={student.mobile} />
          <InfoItem label="موبایل پدر" value={student.fatherMobile} />
          <InfoItem label="موبایل مادر" value={student.motherMobile} />
          <InfoItem label="تلفن ثابت" value={student.landline} />
          <InfoItem label="ایمیل" value={student.email} />
          <InfoItem label="آدرس" value={student.address} />
        </div>
      </section>

      <section className="rounded-2xl border border-[#E7E2DA] bg-[#F7F8F2] p-4">
        <div className="flex items-start gap-3">
          <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-[#194342]" />
          <div>
            <p className="text-xs font-semibold text-[#344054]">اطلاعات پروفایل فقط قابل مشاهده است</p>
            <p className="mt-1 text-xs leading-5 text-[#667085]">برای درخواست اصلاح اطلاعات هویتی، تحصیلی یا تماس، لطفاً با مدرسه هماهنگ کنید.</p>
          </div>
        </div>
      </section>
    </StudentPortalShell>
  );
}
