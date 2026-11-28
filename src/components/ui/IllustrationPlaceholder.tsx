import {
  CakeSlice,
  CalendarDays,
  Medal,
  Newspaper,
  School,
  Star,
  UserRound,
  UserRoundX,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

export type IllustrationPlaceholderVariant =
  | "news"
  | "event"
  | "student-top"
  | "student-outstanding"
  | "student-birthday"
  | "student-absence"
  | "student-class-list";

type PlaceholderConfig = {
  label: string;
  Icon: LucideIcon;
  Badge?: LucideIcon;
  frame: string;
  accent: string;
  aspect: string;
};

const variants: Record<IllustrationPlaceholderVariant, PlaceholderConfig> = {
  news: {
    label: "جای تصویر خبر",
    Icon: Newspaper,
    frame: "bg-[#F1F5E8] text-[#315B46]",
    accent: "bg-[#A9C7B1]",
    aspect: "aspect-[16/9]",
  },
  event: {
    label: "جای تصویر رویداد",
    Icon: CalendarDays,
    frame: "bg-[#F8F1E8] text-[#8F5F44]",
    accent: "bg-[#D8AE8F]",
    aspect: "aspect-[16/9]",
  },
  "student-top": {
    label: "جای تصویر دانش‌آموز برتر",
    Icon: UserRound,
    Badge: Medal,
    frame: "bg-[#FFF7DA] text-[#7A5A13]",
    accent: "bg-[#E8C85A]",
    aspect: "aspect-square",
  },
  "student-outstanding": {
    label: "جای تصویر دانش‌آموز ممتاز",
    Icon: UserRound,
    Badge: Star,
    frame: "bg-[#EDF5E8] text-[#315B46]",
    accent: "bg-[#9CC78C]",
    aspect: "aspect-square",
  },
  "student-birthday": {
    label: "جای تصویر دانش‌آموز متولد امروز",
    Icon: UserRound,
    Badge: CakeSlice,
    frame: "bg-[#F8ECE8] text-[#8F5144]",
    accent: "bg-[#DFA28F]",
    aspect: "aspect-square",
  },
  "student-absence": {
    label: "جای تصویر دانش‌آموز غایب",
    Icon: UserRound,
    Badge: UserRoundX,
    frame: "bg-[#EEF2F6] text-[#536273]",
    accent: "bg-[#AEB9C5]",
    aspect: "aspect-square",
  },
  "student-class-list": {
    label: "جای تصویر دانش‌آموز کلاس",
    Icon: UserRound,
    Badge: School,
    frame: "bg-[#EEF4EF] text-[#315B46]",
    accent: "bg-[#A9C7B1]",
    aspect: "aspect-square",
  },
};

type IllustrationPlaceholderProps = {
  variant: IllustrationPlaceholderVariant;
  alt?: string;
  className?: string;
};

export default function IllustrationPlaceholder({
  variant,
  alt,
  className,
}: IllustrationPlaceholderProps) {
  const config = variants[variant];
  const Icon = config.Icon;
  const Badge = config.Badge;

  return (
    <div
      role="img"
      aria-label={alt ?? config.label}
      className={cn(
        "relative w-full shrink-0 overflow-hidden",
        config.aspect,
        config.frame,
        className,
      )}
    >
      <div className="absolute -bottom-[45%] left-[12%] aspect-square w-[76%] rounded-full bg-current opacity-[0.07]" />
      <div className="absolute -right-[8%] -top-[18%] aspect-square w-[38%] rounded-full bg-white/45" />
      <Icon
        aria-hidden="true"
        className="absolute inset-0 m-auto h-[38%] w-[38%]"
        strokeWidth={1.35}
      />
      {Badge && (
        <span
          className={cn(
            "absolute bottom-[9%] left-[9%] flex h-[28%] w-[28%] items-center justify-center rounded-full text-white shadow-sm",
            config.accent,
          )}
        >
          <Badge aria-hidden="true" className="h-[60%] w-[60%]" strokeWidth={1.8} />
        </span>
      )}
    </div>
  );
}
