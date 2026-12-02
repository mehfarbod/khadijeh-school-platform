import { prisma } from "@/lib/prisma";
import PublicLayout from "@/components/layout/PublicLayout";
import Hero from "@/components/sections/Hero";
import QuickAccess from "@/components/sections/QuickAccess";
import AnnouncementsPreview from "@/components/sections/AnnouncementsPreview";
import TopStudents from "@/components/sections/TopStudents";
import Birthdays from "@/components/sections/Birthdays";
import DailyAbsences from "@/components/sections/DailyAbsences";
import CoursesCTA from "@/components/sections/CoursesCTA";
import ContactCTA from "@/components/sections/ContactCTA";
import AnnouncementTicker from "@/components/sections/AnnouncementTicker";
import LatestNews from "@/components/sections/LatestNews";
import ContactSection from "@/components/sections/ContactSection";
import ScientificGroupsPreview from "@/components/sections/ScientificGroupsPreview";
import GraduatesPreview from "@/components/sections/GraduatesPreview";
import OutstandingStudentsPreview from "@/components/sections/OutstandingStudentsPreview";
import Reveal from "@/components/ui/Reveal";
import { getCurrentStudentEnrollment } from "@/lib/student-current-grade";
import { isBirthdayToday } from "@/lib/birthday-date";

export const dynamic = "force-dynamic";

export default async function HomePage() {

  const [settings, topStudents, birthdayStudents, birthdayStaff, manualBirthdays] =
    await Promise.all([
      prisma.schoolSettings.findUnique({
        where: { id: "school-settings" },
        select: {
          showNews: true,
          showBirthdays: true,
          showTopStudents: true,
          showDailyAbsences: true,
          showScientificGroups: true,
          showAnnouncements: true,
          showCourses: true,
          showGraduates: true,
          showOutstandingStudents: true,
          showContact: true,
          heroTitle: true,
          heroDescription: true,
        },
      }),
      prisma.topStudent.findMany({
        where: { isActive: true, className: { not: null }, rank: { in: [1, 2, 3] } },
        orderBy: [
          { academicYear: "desc" },
          { className: "asc" },
          { rank: "asc" },
        ],
        select: {
          id: true,
          firstName: true,
          lastName: true,
          grade: true,
          achievement: true,
          academicYear: true,
          className: true,
          rank: true,
        },
      }),
      prisma.student.findMany({
        where: {
          isActive: true,
          isBirthdayVisible: true,
          birthday: { not: null },
        },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        select: {
          id: true,
          firstName: true,
          lastName: true,
          birthday: true,
          enrollments: {
            where: { academicYear: { isCurrent: true } },
            select: {
              grade: true,
              academicYear: {
                select: { isCurrent: true },
              },
            },
          },
        },
      }),
      prisma.staff.findMany({
        where: {
          isActive: true,
          birthDate: { not: null },
        },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        select: {
          id: true,
          firstName: true,
          lastName: true,
          birthDate: true,
        },
      }),
      prisma.birthday.findMany({
        where: { isVisible: true, studentId: null },
        orderBy: { birthday: "asc" },
        select: {
          id: true,
          firstName: true,
          grade: true,
          birthday: true,
        },
      }),
    ]);


  const visibility = {
    showNews: settings?.showNews ?? true,
    showBirthdays: settings?.showBirthdays ?? true,
    showTopStudents: settings?.showTopStudents ?? true,
    showDailyAbsences: settings?.showDailyAbsences ?? true,
    showScientificGroups: settings?.showScientificGroups ?? true,
    showAnnouncements: settings?.showAnnouncements ?? true,
    showCourses: settings?.showCourses ?? true,
    showGraduates: settings?.showGraduates ?? true,
    showOutstandingStudents: settings?.showOutstandingStudents ?? true,
    showContact: settings?.showContact ?? true,
  };

  const birthdays = [
    ...birthdayStudents
      .filter((student) => isBirthdayToday(student.birthday))
      .map((student) => {
        const enrollment = getCurrentStudentEnrollment(student.enrollments);

        return {
          id: student.id,
          firstName: student.firstName,
          lastName: student.lastName,
          grade: enrollment?.grade ?? "—",
          type: "student" as const,
        };
      }),
    ...birthdayStaff
      .filter((member) => isBirthdayToday(member.birthDate))
      .map((member) => ({
        id: member.id,
        firstName: member.firstName,
        lastName: member.lastName,
        grade: "کادر مدرسه",
        type: "staff" as const,
      })),
    ...manualBirthdays
      .filter((item) => isBirthdayToday(item.birthday))
      .map((item) => ({
        id: item.id,
        firstName: item.firstName,
        lastName: "",
        grade: item.grade,
        type: "manual" as const,
      })),
  ];

  return (
    <PublicLayout>
      <AnnouncementTicker />
      <Hero title={settings?.heroTitle} description={settings?.heroDescription} />

      <Reveal>
        <QuickAccess />
      </Reveal>

      {visibility.showScientificGroups && (
        <Reveal>
          <ScientificGroupsPreview />
        </Reveal>
      )}

      {visibility.showAnnouncements && <Reveal><AnnouncementsPreview /></Reveal>}

      {visibility.showCourses && <Reveal><CoursesCTA /></Reveal>}

      {visibility.showDailyAbsences && <Reveal><DailyAbsences /></Reveal>}

      {visibility.showGraduates && <Reveal><GraduatesPreview /></Reveal>}

      {visibility.showOutstandingStudents && <Reveal><OutstandingStudentsPreview /></Reveal>}

      {visibility.showTopStudents && (
        <Reveal>
          <TopStudents students={topStudents.filter((student) => student.academicYear === topStudents[0]?.academicYear)} />
        </Reveal>
      )}

      {visibility.showBirthdays && (
        <Reveal>
          <Birthdays birthdays={birthdays} />
        </Reveal>
      )}

      {visibility.showNews && (
        <Reveal>
          <LatestNews />
        </Reveal>
      )}

      {visibility.showContact && (
        <>
          <Reveal><ContactSection /></Reveal>
          <ContactCTA />
        </>
      )}
    </PublicLayout>
  );
}
