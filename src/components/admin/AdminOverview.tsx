"use client";

import AdminLayout from "@/components/admin/AdminLayout";
import { useAuth } from "@/hooks/use-auth";
import { canAccessAdminNavigation } from "@/lib/admin-navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  ClipboardPenLine,
  FileText,
  GraduationCap,
  MessageSquare,
  Newspaper,
  School,
  Users,
} from "lucide-react";
import {
  formatAcademicField,
  type AcademicFieldValue,
} from "@/lib/academic-fields";
import { formatPersianGrade } from "@/lib/persian";

interface OverviewStats {
  studentCount: number;
  staffCount: number;
  courseCount: number;
  unreadMessages: number;
  pendingAdmissionApplications: number;
  pendingCourseRegistrations: number;
}

interface StatCard {
  label: string;
  value: number | undefined;
  icon: typeof Users;
  href: string;
  iconClass: string;
}

interface TeacherClass {
  id: string;
  name: string;
  grade: string;
  academicField: AcademicFieldValue | null;
  academicYear: { title: string; isCurrent: boolean };
}

const quickActions = [
  {
    label: "افزودن دانش‌آموز",
    description: "ثبت اطلاعات دانش‌آموز جدید",
    href: "/admin/students",
    icon: Users,
  },
  {
    label: "مدیریت دوره‌ها",
    description: "مشاهده و مدیریت دوره‌ها",
    href: "/admin/courses",
    icon: BookOpen,
  },
  {
    label: "ثبت‌نام‌های جدید",
    description: "بررسی ثبت‌نام دوره‌ها",
    href: "/admin/registrations",
    icon: ClipboardPenLine,
  },
  {
    label: "پیام‌های رسیده",
    description: "مشاهده پیام‌های تماس",
    href: "/admin/messages",
    icon: MessageSquare,
  },
];

export default function AdminOverview() {
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const { isLoading, user } = useAuth();
  const isTeacher = user?.role === "TEACHER";
  const canViewDashboard = canAccessAdminNavigation(
    "/admin",
    user?.role,
    user?.permissions ?? [],
  );

  useEffect(() => {
    if (isLoading || isTeacher || !canViewDashboard) return;

    const loadOverview = async () => {
      try {
        const response = await fetch("/api/admin/overview", {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("خطا در دریافت اطلاعات داشبورد");
        }

        const data = await response.json();
        setStats(data);
      } catch (error) {
        console.error("Failed to load overview:", error);
      }
    };

    loadOverview();
  }, [canViewDashboard, isLoading, isTeacher]);

  if (!isLoading && isTeacher) {
    return <TeacherAssignedClasses />;
  }

  if (!isLoading && !canViewDashboard) {
    return (
      <AdminLayout>
        <div className="mx-auto max-w-2xl rounded-[14px] border border-[#E7E2DA] bg-white p-6 text-center">
          <h1 className="text-base font-bold text-[#1A2332]">دسترسی به داشبورد</h1>
          <p className="mt-2 text-sm leading-7 text-[#667085]">
            دسترسی مشاهده داشبورد برای این حساب تعریف نشده است. از بخش‌های مجاز منو استفاده کنید.
          </p>
        </div>
      </AdminLayout>
    );
  }

  const canAccess = (href: string) =>
    canAccessAdminNavigation(href, user?.role, user?.permissions ?? []);

  const statCards: StatCard[] = [
    {
      label: "دانش‌آموزان",
      value: stats?.studentCount,
      icon: Users,
      href: "/admin/students",
      iconClass: "bg-[#F1F5E8] text-[#194342]",
    },
    {
      label: "کادر",
      value: stats?.staffCount,
      icon: GraduationCap,
      href: "/admin/staff",
      iconClass: "bg-[#F8ECE8] text-[#B86F5B]",
    },
    {
      label: "دوره فعال",
      value: stats?.courseCount,
      icon: BookOpen,
      href: "/admin/courses",
      iconClass: "bg-[#F8F2DF] text-[#A8893F]",
    },
    {
      label: "پیش‌ثبت‌نام‌ها",
      value: stats?.pendingAdmissionApplications,
      icon: ClipboardPenLine,
      href: "/admin/admission-applications",
      iconClass: "bg-[#EEF3F5] text-[#536B78]",
    },
    {
      label: "ثبت‌نام دوره‌ها",
      value: stats?.pendingCourseRegistrations,
      icon: FileText,
      href: "/admin/registrations",
      iconClass: "bg-[#F1F5E8] text-[#194342]",
    },
    {
      label: "پیام جدید",
      value: stats?.unreadMessages,
      icon: MessageSquare,
      href: "/admin/messages",
      iconClass: "bg-[#F8ECE8] text-[#B86F5B]",
    },
  ].filter((card) => canAccess(card.href));
  const visibleQuickActions = quickActions.filter((action) =>
    canAccess(action.href),
  );
  const canViewMessages = canAccess("/admin/messages");
  const canViewAdmissions = canAccess("/admin/admission-applications");
  const canViewRegistrations = canAccess("/admin/registrations");
  const canViewNews = canAccess("/admin/news");
  const canViewEvents = canAccess("/admin/events");
  const canViewAnnouncements = canAccess("/admin/announcements");

  return (
    <AdminLayout>
      <div className="mx-auto max-w-[1500px]">
        <section className="mb-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="mb-2 text-xs font-medium text-[#B86F5B]">
                پنل مدیریت مدرسه
              </p>

              <h1 className="text-2xl font-bold tracking-tight text-[#1A2332] sm:text-[28px]">
                داشبورد مدیریت
              </h1>

              <p className="mt-2 text-sm leading-6 text-[#667085]">
                نمای کلی وضعیت مدرسه و دسترسی سریع به بخش‌های مدیریتی
              </p>
            </div>

          </div>
        </section>

        {statCards.length > 0 && <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {statCards.map((card) => (
            <Link
              key={card.label}
              href={card.href}
              className="group rounded-[14px] border border-[#E7E2DA] bg-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D5DECB] hover:shadow-[0_8px_25px_rgba(26,35,50,0.05)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-[10px] ${card.iconClass}`}
                >
                  <card.icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
                </div>

                <ArrowLeft className="h-4 w-4 text-[#C5CAD1] opacity-0 transition-all duration-200 group-hover:-translate-x-0.5 group-hover:opacity-100" />
              </div>

              <p className="mt-5 text-[12px] text-[#667085]">{card.label}</p>

              <p className="mt-1 text-[26px] font-bold tracking-tight text-[#1A2332]">
                {card.value === undefined ? (
                  <span className="inline-block h-8 w-12 animate-pulse rounded-md bg-[#F1F0ED]" />
                ) : (
                  card.value
                )}
              </p>
            </Link>
          ))}
        </section>}

        {(visibleQuickActions.length > 0 || canViewMessages || canViewAdmissions || canViewRegistrations) && <section className="mt-5 grid gap-5 xl:grid-cols-[1.4fr_0.8fr]">
          {visibleQuickActions.length > 0 && <div className="rounded-[14px] border border-[#E7E2DA] bg-white">
            <div className="flex items-center justify-between border-b border-[#EEEAE3] px-5 py-4">
              <div>
                <h2 className="text-sm font-bold text-[#1A2332]">
                  دسترسی سریع
                </h2>
                <p className="mt-1 text-[11px] text-[#98A2B3]">
                  بخش‌هایی که بیشتر استفاده می‌شوند
                </p>
              </div>

              <span className="rounded-full bg-[#F1F5E8] px-2.5 py-1 text-[10px] font-medium text-[#194342]">
                مدیریت
              </span>
            </div>

            <div className="grid gap-px bg-[#EEEAE3] sm:grid-cols-2">
              {visibleQuickActions.map((action) => (
                <Link
                  key={action.href}
                  href={action.href}
                  className="group bg-white p-4 transition-colors hover:bg-[#FCFBF9]"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[#FAF8F5] text-[#194342] transition-colors group-hover:bg-[#F1F5E8]">
                      <action.icon className="h-4 w-4" strokeWidth={1.8} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#1A2332]">
                        {action.label}
                      </p>
                      <p className="mt-1 truncate text-[10px] text-[#98A2B3]">
                        {action.description}
                      </p>
                    </div>

                    <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-[#C5CAD1] transition-transform group-hover:-translate-x-0.5 group-hover:text-[#B86F5B]" />
                  </div>
                </Link>
              ))}
            </div>
          </div>}

          {(canViewMessages || canViewAdmissions || canViewRegistrations) && <div className="rounded-[14px] border border-[#E7E2DA] bg-white">
            <div className="border-b border-[#EEEAE3] px-5 py-4">
              <h2 className="text-sm font-bold text-[#1A2332]">
                نیاز به توجه
              </h2>
              <p className="mt-1 text-[11px] text-[#98A2B3]">
                مواردی که بهتر است بررسی شوند
              </p>
            </div>

            <div className="divide-y divide-[#EEEAE3]">
              {canViewMessages && <AttentionItem
                href="/admin/messages"
                icon={MessageSquare}
                label="پیام‌های خوانده‌نشده"
                value={stats?.unreadMessages}
                emptyText="پیامی برای بررسی وجود ندارد"
                tone="rose"
              />}

              {canViewAdmissions && <AttentionItem
                href="/admin/admission-applications"
                icon={ClipboardPenLine}
                label="پیش‌ثبت‌نام‌ها"
                value={stats?.pendingAdmissionApplications}
                emptyText="درخواست پیش‌ثبت‌نامی برای بررسی وجود ندارد"
                tone="gold"
                showCount
              />}

              {canViewRegistrations && <AttentionItem
                href="/admin/registrations"
                icon={FileText}
                label="ثبت‌نام دوره‌ها"
                value={stats?.pendingCourseRegistrations}
                emptyText="درخواست ثبت‌نام دوره‌ای برای بررسی وجود ندارد"
                tone="green"
                showCount
              />}
            </div>
          </div>}
        </section>}

        {(canViewNews || canViewEvents || canViewAnnouncements) && <section className="mt-5 grid gap-5 md:grid-cols-3">
          {canViewNews && <DashboardLink
            href="/admin/news"
            icon={Newspaper}
            title="مدیریت اخبار"
            description="اخبار و مطالب منتشرشده مدرسه"
          />}

          {canViewEvents && <DashboardLink
            href="/admin/events"
            icon={CalendarDays}
            title="مدیریت رویدادها"
            description="رویدادها و برنامه‌های پیش‌رو"
          />}

          {canViewAnnouncements && <DashboardLink
            href="/admin/announcements"
            icon={FileText}
            title="مدیریت اطلاعیه‌ها"
            description="اطلاعیه‌های قابل نمایش برای مدرسه"
          />}
        </section>}
      </div>
    </AdminLayout>
  );
}

function TeacherAssignedClasses() {
  const [classes, setClasses] = useState<TeacherClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    const loadClasses = async () => {
      try {
        const response = await fetch("/api/admin/classes?activeOnly=true", {
          cache: "no-store",
        });
        const data: unknown = await response.json();

        if (!response.ok) {
          const message = typeof data === "object" && data !== null && "error" in data && typeof data.error === "string"
            ? data.error
            : "دریافت کلاس‌های تخصیص‌یافته انجام نشد.";
          throw new Error(message);
        }

        if (!Array.isArray(data)) {
          throw new Error("پاسخ کلاس‌های تخصیص‌یافته معتبر نیست.");
        }

        if (mounted) setClasses(data as TeacherClass[]);
      } catch (loadError) {
        if (mounted) {
          setError(loadError instanceof Error ? loadError.message : "دریافت کلاس‌های تخصیص‌یافته انجام نشد.");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void loadClasses();
    return () => { mounted = false; };
  }, []);

  return (
    <AdminLayout>
      <div className="mx-auto max-w-[1500px]">
        <section className="mb-7">
          <p className="mb-2 text-xs font-medium text-[#B86F5B]">پنل معلم</p>
          <h1 className="text-2xl font-bold tracking-tight text-[#1A2332] sm:text-[28px]">
            کلاس‌های تخصیص‌یافته من
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#667085]">
            کلاس‌هایی که بر اساس تخصیص‌های ثبت‌شده مدرسه در اختیار شما قرار دارند.
          </p>
        </section>

        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((item) => <div key={item} className="h-36 animate-pulse rounded-[14px] border border-[#E7E2DA] bg-white" />)}
          </div>
        ) : error ? (
          <div className="rounded-[14px] border border-red-200 bg-red-50 p-5 text-sm text-red-700">{error}</div>
        ) : classes.length === 0 ? (
          <div className="rounded-[14px] border border-[#E7E2DA] bg-white p-8 text-center">
            <School className="mx-auto h-8 w-8 text-[#98A2B3]" strokeWidth={1.7} />
            <p className="mt-3 text-sm font-semibold text-[#1A2332]">هنوز کلاسی به شما تخصیص داده نشده است.</p>
            <p className="mt-2 text-xs leading-6 text-[#667085]">پس از ثبت تخصیص توسط مدیریت مدرسه، کلاس‌ها در این بخش نمایش داده می‌شوند.</p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {classes.map((schoolClass) => (
              <article key={schoolClass.id} className="rounded-[14px] border border-[#E7E2DA] bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#667085]">{schoolClass.academicYear.title}</p>
                    <h2 className="mt-1 text-base font-bold text-[#1A2332]">کلاس {schoolClass.name}</h2>
                  </div>
                  {schoolClass.academicYear.isCurrent && <span className="rounded-full bg-[#F1F5E8] px-2.5 py-1 text-[10px] font-semibold text-[#194342]">سال جاری</span>}
                </div>
                <div className="mt-5 flex flex-wrap gap-2 text-xs text-[#667085]">
                  <span className="rounded-lg bg-[#FAF8F5] px-2.5 py-1.5">{formatPersianGrade(schoolClass.grade) ?? schoolClass.grade}</span>
                  <span className="rounded-lg bg-[#FAF8F5] px-2.5 py-1.5">{formatAcademicField(schoolClass.academicField)}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

function AttentionItem({
  href,
  icon: Icon,
  label,
  value,
  emptyText,
  tone,
  showCount = false,
}: {
  href: string;
  icon: typeof MessageSquare;
  label: string;
  value: number | undefined;
  emptyText: string;
  tone: "rose" | "gold" | "green";
  showCount?: boolean;
}) {
  const toneClasses = {
    rose: "bg-[#F8ECE8] text-[#B86F5B]",
    gold: "bg-[#F8F2DF] text-[#A8893F]",
    green: "bg-[#F1F5E8] text-[#194342]",
  };

  return (
    <Link
      href={href}
      className="group flex items-center gap-3 px-5 py-4 transition-colors hover:bg-[#FCFBF9]"
    >
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] ${toneClasses[tone]}`}
      >
        <Icon className="h-4 w-4" strokeWidth={1.8} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-xs font-semibold text-[#1A2332]">{label}</p>
          {showCount && value !== undefined && (
            <span className="rounded-full bg-[#F8F2DF] px-2 py-0.5 text-[10px] font-bold text-[#A8893F]">
              {value}
            </span>
          )}
        </div>

        <p className="mt-1 text-[10px] text-[#98A2B3]">
          {value === undefined ? "در حال دریافت اطلاعات..." : value > 0 ? `${value} مورد برای بررسی` : emptyText}
        </p>
      </div>

      <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-[#C5CAD1] transition-transform group-hover:-translate-x-0.5 group-hover:text-[#B86F5B]" />
    </Link>
  );
}

function DashboardLink({
  href,
  icon: Icon,
  title,
  description,
}: {
  href: string;
  icon: typeof Newspaper;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-[14px] border border-[#E7E2DA] bg-white p-4 transition-all duration-200 hover:border-[#D5DECB] hover:bg-[#FCFBF9] hover:shadow-[0_8px_25px_rgba(26,35,50,0.04)]"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[#FAF8F5] text-[#194342] transition-colors group-hover:bg-[#F1F5E8]">
        <Icon className="h-4 w-4" strokeWidth={1.8} />
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-[#1A2332]">{title}</p>
        <p className="mt-1 truncate text-[10px] text-[#98A2B3]">
          {description}
        </p>
      </div>

      <ArrowLeft className="h-3.5 w-3.5 text-[#C5CAD1] transition-all group-hover:-translate-x-0.5 group-hover:text-[#B86F5B]" />
    </Link>
  );
}
