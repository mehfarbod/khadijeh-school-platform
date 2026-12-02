import SchoolEntityAvatar from "@/components/ui/SchoolEntityAvatar";
import { cn } from "@/lib/utils";

type StudentIllustrationVariant = "top" | "outstanding" | "birthday" | "absence" | "class-list";

const altText: Record<StudentIllustrationVariant, string> = {
  top: "تصویر دانش‌آموز برتر",
  outstanding: "تصویر دانش‌آموز ممتاز",
  birthday: "تصویر تولد دانش‌آموز",
  absence: "تصویر دانش‌آموز",
  "class-list": "تصویر دانش‌آموز کلاس",
};

export default function StudentIllustrationPlaceholder({ variant, className }: { variant: StudentIllustrationVariant; className?: string }) {
  return (
    <SchoolEntityAvatar
      variant="student"
      alt={altText[variant]}
      className={cn("w-16", className)}
    />
  );
}
