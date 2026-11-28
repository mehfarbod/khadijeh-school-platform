import IllustrationPlaceholder, {
  type IllustrationPlaceholderVariant,
} from "@/components/ui/IllustrationPlaceholder";
import { cn } from "@/lib/utils";

type StudentIllustrationVariant = "top" | "outstanding" | "birthday" | "absence" | "class-list";

const variants: Record<StudentIllustrationVariant, IllustrationPlaceholderVariant> = {
  top: "student-top",
  outstanding: "student-outstanding",
  birthday: "student-birthday",
  absence: "student-absence",
  "class-list": "student-class-list",
};

export default function StudentIllustrationPlaceholder({ variant, className }: { variant: StudentIllustrationVariant; className?: string }) {
  return <IllustrationPlaceholder variant={variants[variant]} className={cn("w-16 rounded-2xl", className)} />;
}
