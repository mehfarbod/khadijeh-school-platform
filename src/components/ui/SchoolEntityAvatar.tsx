import Image from "next/image";
import { UserRound } from "lucide-react";

import { cn } from "@/lib/utils";

export type SchoolEntityAvatarVariant =
  | "staff"
  | "student"
  | "graduate"
  | "staff-birthday"
  | "student-birthday";

const avatarSources: Record<SchoolEntityAvatarVariant, string> = {
  staff: "/images/icons/staff.jpg",
  student: "/images/icons/students.jpg",
  graduate: "/images/icons/graduates.jpg",
  "staff-birthday": "/images/icons/staff-birthday.jpg",
  "student-birthday": "/images/icons/student-birthday.jpg",
};

const defaultAltText: Record<SchoolEntityAvatarVariant, string> = {
  staff: "تصویر کادر مدرسه",
  student: "تصویر دانش‌آموز",
  graduate: "تصویر فارغ‌التحصیل",
  "staff-birthday": "تصویر تولد کادر مدرسه",
  "student-birthday": "تصویر تولد دانش‌آموز",
};

const neutralStaffRecordId = "cmx2hkt450029mcks9eysqov6";
const neutralStaffUserId = "cmx2hkt430028mcksbmzzq3s1";

export default function SchoolEntityAvatar({
  variant,
  alt,
  className,
  priority = false,
  sizes = "64px",
  entityId,
  userId,
}: {
  variant: SchoolEntityAvatarVariant;
  alt?: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
  entityId?: string;
  userId?: string;
}) {
  const avatarClassName = cn(
    "aspect-square shrink-0 rounded-full object-cover ring-1 ring-border/60",
    className,
  );
  const useNeutralStaffAvatar =
    variant === "staff" &&
    (entityId === neutralStaffRecordId || userId === neutralStaffUserId);

  if (useNeutralStaffAvatar) {
    return (
      <span
        role="img"
        aria-label={alt ?? "نماد پیش‌فرض عضو کادر مدرسه"}
        className={cn(
          avatarClassName,
          "flex items-center justify-center bg-muted text-muted-foreground",
        )}
      >
        <UserRound className="h-1/2 w-1/2" aria-hidden="true" />
      </span>
    );
  }

  return (
    <Image
      src={avatarSources[variant]}
      alt={alt ?? defaultAltText[variant]}
      width={128}
      height={128}
      sizes={sizes}
      priority={priority}
      className={avatarClassName}
    />
  );
}
