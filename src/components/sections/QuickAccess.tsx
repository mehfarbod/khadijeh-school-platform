import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import styles from "./QuickAccess.module.css";

type QuickAccessIconType = "registration" | "courses" | "news" | "schedule" | "videos" | "classes";

const quickAccessItems = [
  {
    title: "پیش‌ثبت‌نام مدرسه",
    action: "شروع پیش‌ثبت‌نام",
    href: "/registration",
    icon: "registration" as const,
    iconStyle: "bg-[#EAF3E5] text-[#3F6B43]",
    accentStyle: "bg-[#D8E9CE]",
  },
  {
    title: "دوره‌های آموزشی",
    action: "مشاهده دوره‌ها",
    href: "/courses",
    icon: "courses" as const,
    iconStyle: "bg-[#E8F1EF] text-[#28645F]",
    accentStyle: "bg-[#CDE2DE]",
  },
  {
    title: "اخبار و اطلاعیه‌ها",
    action: "مشاهده اخبار",
    href: "/news",
    icon: "news" as const,
    iconStyle: "bg-[#EEF1E2] text-[#657238]",
    accentStyle: "bg-[#DDE4C2]",
  },
  {
    title: "برنامه‌های آموزشی",
    action: "مشاهده برنامه‌ها",
    href: "/programs",
    icon: "schedule" as const,
    iconStyle: "bg-[#F4EDE1] text-[#8A6235]",
    accentStyle: "bg-[#E9D9BE]",
  },
  {
    title: "ویدیوهای آموزشی",
    action: "مشاهده ویدیوها",
    href: "/videos",
    icon: "videos" as const,
    iconStyle: "bg-[#EEEAF3] text-[#67577A]",
    accentStyle: "bg-[#DED5E8]",
  },
  {
    title: "کلاس‌ها",
    action: "مشاهده کلاس‌ها",
    href: "/classes",
    icon: "classes" as const,
    iconStyle: "bg-[#E8EFF4] text-[#466A7D]",
    accentStyle: "bg-[#CFDEE7]",
  },
];

function QuickAccessIcon({ type }: { type: QuickAccessIconType }) {
  switch (type) {
    case "registration":
      return (
        <svg viewBox="0 0 24 24" className={styles.icon} aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <defs><clipPath id="quick-registration-clip"><rect x="2" y="2" width="20" height="20" rx="2" /></clipPath></defs>
          <rect x="4.25" y="3.25" width="14" height="17.5" rx="2" />
          <path d="M8.25 3.25v-1h6v1M7.5 8h7.5M7.5 11h6M7.5 14h4" />
          <g clipPath="url(#quick-registration-clip)">
            <g className={`${styles.animatedLayer} ${styles.writingPencil}`}>
              <path d="m11.6 17.1 5.15-5.15 1.55 1.55-5.15 5.15-2.1.55.55-2.1Z" />
              <path d="m15.9 12.8 1.55 1.55" />
            </g>
            <path className={`${styles.animatedLayer} ${styles.writingStroke}`} d="M7.5 18.35h5.4" />
          </g>
        </svg>
      );
    case "courses":
      return (
        <svg viewBox="0 0 24 24" className={styles.icon} aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <defs><clipPath id="quick-board-clip"><rect x="4.25" y="5.25" width="15.5" height="10.25" rx="1" /></clipPath></defs>
          <rect x="3.25" y="4.25" width="17.5" height="12.25" rx="1.5" />
          <path d="M6.5 19.5h11M8 16.5l-1 3M16 16.5l1 3" />
          <g clipPath="url(#quick-board-clip)">
            <path className={`${styles.animatedLayer} ${styles.chalkWriting}`} d="M7 11.5h9" />
            <path className={`${styles.animatedLayer} ${styles.chalkPiece}`} d="m6.7 10.8 1.4.45-.35 1.1-1.4-.45.35-1.1Z" fill="currentColor" stroke="none" />
          </g>
        </svg>
      );
    case "news":
      return (
        <svg viewBox="0 0 24 24" className={styles.icon} aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <g className={styles.notificationBell}>
            <path d="M8.75 18.25h6.5M9.5 20c.55 1 1.4 1.5 2.5 1.5s1.95-.5 2.5-1.5" />
            <path d="M5.25 16.75h13.5c-1.35-1.45-2-3.15-2-5.1V9.5A4.75 4.75 0 0 0 12 4.75 4.75 4.75 0 0 0 7.25 9.5v2.15c0 1.95-.65 3.65-2 5.1Z" />
            <path d="M10.5 3.75c.35-.75.85-1.25 1.5-1.25s1.15.5 1.5 1.25" />
          </g>
        </svg>
      );
    case "schedule":
      return (
        <svg viewBox="0 0 24 24" className={styles.icon} aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <defs><clipPath id="quick-calendar-clip"><rect x="3" y="4" width="18" height="17" rx="2" /></clipPath></defs>
          <rect x="3.25" y="5.25" width="17.5" height="15.5" rx="2" />
          <path d="M7 3.25v4M17 3.25v4M3.25 9.25h17.5M7 12.75h2M7 16h2M12 12.75h2" />
          <path clipPath="url(#quick-calendar-clip)" className={`${styles.animatedLayer} ${styles.calendarCheck}`} d="m11.75 16.2 2 2 4.25-4.5" strokeWidth="2" />
        </svg>
      );
    case "videos":
      return (
        <svg viewBox="0 0 24 24" className={styles.icon} aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <defs><clipPath id="quick-video-clip"><rect x="2.75" y="4.5" width="18.5" height="15" rx="2" /></clipPath></defs>
          <rect x="3.25" y="5" width="17.5" height="14" rx="2" />
          <path d="M7 8h.01M17 8h.01" />
          <circle cx="12" cy="12.5" r="4" opacity=".35" />
          <g clipPath="url(#quick-video-clip)">
            <circle className={`${styles.animatedLayer} ${styles.playRing}`} cx="12" cy="12.5" r="4" />
            <path className={`${styles.animatedLayer} ${styles.videoPlay}`} d="m10.75 10.35 3.75 2.15-3.75 2.15v-4.3Z" fill="currentColor" stroke="none" />
          </g>
        </svg>
      );
    case "classes":
      return (
        <svg viewBox="0 0 24 24" className={styles.icon} aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="m3 9 9-6 9 6M5 8v12M19 8v12M3 20h18M9.5 20v-5.5h5V20" />
          <rect x="7" y="9" width="3" height="2.75" rx=".4" />
          <rect x="14" y="9" width="3" height="2.75" rx=".4" />
          <rect x="9.5" y="14.5" width="5" height="5.5" fill="currentColor" fillOpacity=".1" />
          <path d="M11 17.25h2M11 18.75h1.25" opacity=".5" />
          <g className={styles.schoolDoor}>
            <rect x="9.5" y="14.5" width="5" height="5.5" fill="#E8EFF4" />
            <circle cx="13.2" cy="17.4" r=".35" fill="currentColor" stroke="none" />
          </g>
        </svg>
      );
  }
}

export default function QuickAccess() {
  return (
    <section className="bg-[#FAF8F3] py-14 md:py-20">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        {/* Heading */}
        <div className="mb-9 text-center">
          <span className="mb-2 block text-xs font-semibold text-[#3F5D3E]">
            دسترسی سریع
          </span>

          <h2 className="text-2xl font-bold tracking-tight text-[#1F2933] sm:text-3xl">
            دسترسی به بخش‌های مهم
          </h2>

          <p className="mx-auto mt-2 max-w-lg text-sm leading-7 text-[#667085]">
            بخش‌های پرکاربرد مدرسه را سریع و ساده پیدا کنید.
          </p>
        </div>

        {/* Cards */}
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6">
          {quickAccessItems.map((item) => {
            return (
              <Link
                key={item.title}
                href={item.href}
                className={`group relative isolate flex min-h-[164px] overflow-hidden rounded-2xl border border-[#E5E8DE] bg-white px-4 py-5 shadow-[0_2px_8px_rgba(25,67,66,0.03)] transition-[transform,border-color,background-color,box-shadow] duration-300 ease-out hover:-translate-y-1 hover:border-[#C7D7BB] hover:bg-[#FFFEFB] hover:shadow-[0_12px_28px_rgba(25,67,66,0.09)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#194342] focus-visible:ring-offset-2 motion-reduce:transform-none motion-reduce:transition-none ${styles.card}`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute -left-5 -top-5 -z-10 h-16 w-16 rounded-full opacity-35 transition-transform duration-500 group-hover:scale-125 motion-reduce:transform-none motion-reduce:transition-none ${item.accentStyle}`}
                />

                {/* Icon */}
                <span className={`flex h-12 w-12 items-center justify-center rounded-xl ${item.iconStyle}`}>
                  <QuickAccessIcon type={item.icon} />
                </span>

                {/* Title */}
                <h3 className="mt-4 text-sm font-bold leading-6 text-[#1F2933]">
                  {item.title}
                </h3>

                {/* Action */}
                <div className="mt-auto flex items-center gap-1 pt-5 text-[11px] font-medium text-[#667085] transition-colors duration-300 group-hover:text-[#194342]">
                  <span>{item.action}</span>

                  <ArrowLeft
                    aria-hidden="true"
                    className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-x-1 motion-reduce:transform-none motion-reduce:transition-none"
                    strokeWidth={1.8}
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
