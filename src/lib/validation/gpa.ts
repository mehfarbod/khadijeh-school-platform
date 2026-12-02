import { z } from "zod";

export function normalizeGpa(value: string) {
  return value
    .trim()
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replaceAll("٫", ".");
}

const gpaValueSchema = z.string()
  .regex(/^\d{1,2}(?:\.\d{1,2})?$/, "معدل باید عددی با حداکثر دو رقم اعشار باشد.")
  .refine((value) => Number(value) >= 0 && Number(value) <= 20, "معدل باید بین ۰ تا ۲۰ باشد.");

export const optionalGpaSchema = z.preprocess(
  (value) => typeof value === "string" ? normalizeGpa(value) || null : value,
  gpaValueSchema.nullable().optional(),
);
