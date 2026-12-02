import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getEffectivePermissionKeys,
  requirePermission,
} from "@/lib/auth/authorization";
import { canAccessAdminNavigation } from "@/lib/admin-navigation";
import { resolveMessageDepartmentAccess } from "@/lib/auth/message-permissions";

export async function GET() {
  try {
    const session = await requirePermission("users.view");
    const permissions = await getEffectivePermissionKeys(session.user.id);
    const canAccess = (href: string) =>
      canAccessAdminNavigation(href, session.user.role, permissions);
    const messageAccess = resolveMessageDepartmentAccess(
      permissions,
      session.user.role,
    );

    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const startOfTomorrow = new Date(startOfToday);
    startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

    const [
      studentCount,
      staffCount,
      courseCount,
      eventCount,
      announcementCount,
      unreadMessages,
      pendingAdmissionApplications,
      pendingCourseRegistrations,
      birthdays,
    ] = await Promise.all([
      canAccess("/admin/students") ? prisma.student.count({
        where: { isActive: true },
      }) : Promise.resolve(undefined),
      canAccess("/admin/staff") ? prisma.staff.count({
        where: { isActive: true },
      }) : Promise.resolve(undefined),
      canAccess("/admin/courses") ? prisma.course.count({
        where: { isActive: true },
      }) : Promise.resolve(undefined),
      canAccess("/admin/events") ? prisma.event.count({
        where: { isActive: true },
      }) : Promise.resolve(undefined),
      canAccess("/admin/announcements") ? prisma.announcement.count({
        where: {
          isActive: true,
          OR: [
            { expiresAt: null },
            { expiresAt: "" },
            { expiresAt: { gt: now.toISOString() } },
          ],
        },
      }) : Promise.resolve(undefined),
      canAccess("/admin/messages") ? prisma.contactMessage.count({
        where: {
          isRead: false,
          ...(messageAccess.unrestricted
            ? {}
            : { department: { in: messageAccess.departments } }),
        },
      }) : Promise.resolve(undefined),
      canAccess("/admin/admission-applications") ? prisma.admissionApplication.count({
        where: { status: "PENDING" },
      }) : Promise.resolve(undefined),
      canAccess("/admin/registrations") ? prisma.courseRegistration.count({
        where: { status: "PENDING" },
      }) : Promise.resolve(undefined),
      canAccess("/admin/birthdays") ? prisma.birthday.findMany({
        where: { isVisible: true },
        select: { birthday: true },
      }) : Promise.resolve(undefined),
    ]);

    const todayBirthdays = birthdays?.filter((item) => {
      const birthday = item.birthday.trim();

      if (!birthday) {
        return false;
      }

      const parts = birthday.split(/[/-]/).map(Number);

      if (parts.length < 2 || parts.some(Number.isNaN)) {
        return false;
      }

      const [, month, day] =
        parts.length >= 3 ? parts : [0, parts[0], parts[1]];

      return month === now.getMonth() + 1 && day === now.getDate();
    }).length;

    return NextResponse.json({
      studentCount,
      staffCount,
      courseCount,
      eventCount,
      announcementCount,
      unreadMessages,
      pendingAdmissionApplications,
      pendingCourseRegistrations,
      todayBirthdays,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "شما مجوز مشاهده داشبورد را ندارید." }, { status: 403 });
    }
    console.error("GET /api/admin/overview error:", error);

    return NextResponse.json(
      { error: "خطا در دریافت اطلاعات داشبورد." },
      { status: 500 },
    );
  }
}
