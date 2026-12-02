import { SCHOOL_TIME_ZONE } from "@/lib/school-date";

function tehranMonthDay(value: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: SCHOOL_TIME_ZONE,
    month: "numeric",
    day: "numeric",
  }).formatToParts(value);

  return {
    month: Number(parts.find((part) => part.type === "month")?.value),
    day: Number(parts.find((part) => part.type === "day")?.value),
  };
}

export function isBirthdayToday(
  value: Date | string | null,
  now = new Date(),
) {
  if (!value) return false;

  const birthday = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(birthday.getTime())) return false;

  const today = tehranMonthDay(now);
  return (
    birthday.getUTCMonth() + 1 === today.month &&
    birthday.getUTCDate() === today.day
  );
}
