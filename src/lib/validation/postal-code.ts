import { normalizeDigits } from "@/lib/date/jalali";

export function normalizeIranianPostalCode(value: string) {
  return normalizeDigits(value).trim();
}

export function isValidOptionalIranianPostalCode(value: string) {
  const normalized = normalizeIranianPostalCode(value);
  return normalized === "" || /^\d{10}$/.test(normalized);
}
