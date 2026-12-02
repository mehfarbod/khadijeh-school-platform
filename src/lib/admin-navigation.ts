type NavigationRule = {
  permissions?: readonly string[];
  roles?: readonly string[];
};

export const ADMIN_NAVIGATION_RULES: Record<string, NavigationRule> = {
  "/admin": { permissions: ["users.view"] },
  "/admin/students": { permissions: ["students.view"], roles: ["SUPER_ADMIN", "SCHOOL_ADMIN"] },
  "/admin/students?status=inactive": { permissions: ["students.view"], roles: ["SUPER_ADMIN", "SCHOOL_ADMIN"] },
  "/admin/classes": { permissions: ["students.view"], roles: ["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"] },
  "/admin/subjects": { permissions: ["grades.manage"], roles: ["SUPER_ADMIN", "SCHOOL_ADMIN"] },
  "/admin/students/academic-transfer": { permissions: ["academic_years.manage"], roles: ["SUPER_ADMIN", "SCHOOL_ADMIN"] },
  "/admin/student-review-items": { permissions: ["students.edit"], roles: ["SUPER_ADMIN", "SCHOOL_ADMIN"] },
  "/admin/staff": { permissions: ["staff.view"] },
  "/admin/courses": { permissions: ["courses.view"] },
  "/admin/registrations": { permissions: ["registrations.view"] },
  "/admin/grades": { permissions: ["grades.view"], roles: ["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"] },
  "/admin/admission-applications": { permissions: ["admissions.view"] },
  "/admin/programs": { permissions: ["programs.manage"] },
  "/admin/programs?tab=family-counseling": { permissions: ["programs.manage"] },
  "/admin/programs?tab=parents-meetings": { permissions: ["programs.manage"] },
  "/admin/programs?tab=student-council": { permissions: ["programs.manage"] },
  "/admin/programs?tab=islamic-association": { permissions: ["programs.manage"] },
  "/admin/programs?tab=student-basij": { permissions: ["programs.manage"] },
  "/admin/videos": { permissions: ["videos.view"] },
  "/admin/news": { permissions: ["news.view"] },
  "/admin/events": { permissions: ["events.view"] },
  "/admin/announcements": { permissions: ["announcements.view"] },
  "/admin/top-students": { permissions: ["top_students.manage"] },
  "/admin/outstanding-students": { permissions: ["top_students.manage"] },
  "/admin/graduates": { permissions: ["top_students.manage"] },
  "/admin/scientific-groups": { roles: ["SUPER_ADMIN", "SCHOOL_ADMIN", "CONTENT_MANAGER", "TEACHER", "STAFF"] },
  "/admin/birthdays": { permissions: ["birthdays.manage"] },
  "/admin/absences": { permissions: ["absences.view"] },
  "/admin/gallery": { permissions: ["gallery.manage"] },
  "/admin/about": { roles: ["SUPER_ADMIN", "SCHOOL_ADMIN", "CONTENT_MANAGER"] },
  "/admin/messages": {
    permissions: [
      "messages.management.view",
      "messages.deputy.view",
      "messages.education.view",
    ],
  },
  "/admin/setup": { roles: ["SUPER_ADMIN", "SCHOOL_ADMIN"] },
  "/admin/academic-years": { permissions: ["academic_years.manage"] },
  "/admin/users": { permissions: ["users.view"] },
  "/admin/settings": { permissions: ["settings.manage"] },
};

export function canAccessAdminNavigation(
  href: string,
  role: string | undefined,
  effectivePermissions: readonly string[],
) {
  const rule = ADMIN_NAVIGATION_RULES[href];
  if (!rule || !role) return false;
  if (rule.roles && !rule.roles.includes(role)) return false;
  if (!rule.permissions) return true;

  const permissionSet = new Set(effectivePermissions);
  return rule.permissions.some((permission) => permissionSet.has(permission));
}
