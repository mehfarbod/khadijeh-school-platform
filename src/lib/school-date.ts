export const SCHOOL_TIME_ZONE = "Asia/Tehran";

type DateParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

const dateTimeFormatter = new Intl.DateTimeFormat("en-US-u-ca-gregory", {
  timeZone: SCHOOL_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function schoolDateTimeParts(value: Date): DateParts {
  const parts = dateTimeFormatter.formatToParts(value);
  const numberPart = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);

  return {
    year: numberPart("year"),
    month: numberPart("month"),
    day: numberPart("day"),
    hour: numberPart("hour"),
    minute: numberPart("minute"),
    second: numberPart("second"),
  };
}

function schoolLocalMidnightToUtc(year: number, month: number, day: number) {
  const desiredTimestamp = Date.UTC(year, month - 1, day);
  let timestamp = desiredTimestamp;

  // Resolve the IANA time-zone offset at the target date instead of assuming
  // that the school's UTC offset will always remain fixed.
  for (let pass = 0; pass < 2; pass += 1) {
    const observed = schoolDateTimeParts(new Date(timestamp));
    const observedTimestamp = Date.UTC(
      observed.year,
      observed.month - 1,
      observed.day,
      observed.hour,
      observed.minute,
      observed.second,
    );
    timestamp += desiredTimestamp - observedTimestamp;
  }

  return new Date(timestamp);
}

export function getSchoolDateKey(value = new Date()) {
  const { year, month, day } = schoolDateTimeParts(value);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function getSchoolDayRange(value = new Date()) {
  const { year, month, day } = schoolDateTimeParts(value);
  const nextDate = new Date(Date.UTC(year, month - 1, day + 1));

  return {
    dateKey: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    start: schoolLocalMidnightToUtc(year, month, day),
    end: schoolLocalMidnightToUtc(
      nextDate.getUTCFullYear(),
      nextDate.getUTCMonth() + 1,
      nextDate.getUTCDate(),
    ),
  };
}
