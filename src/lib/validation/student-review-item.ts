import { z } from "zod";

export const studentReviewItemTypeSchema = z.enum([
  "ATTENDANCE",
  "ABSENCE",
  "LATE",
  "DISCIPLINE",
  "GENERAL",
]);

export const studentReviewItemStatusSchema = z.enum([
  "OPEN",
  "REVIEWED",
  "RESOLVED",
]);

export const studentReviewItemSchema = z
  .object({
    studentId: z
      .string()
      .trim()
      .min(1, "انتخاب دانش‌آموز الزامی است."),
    type: studentReviewItemTypeSchema,
    title: z
      .union([
        z.string().trim().max(200, "عنوان بیش از حد طولانی است."),
        z.null(),
      ])
      .optional()
      .transform((value) => value ?? ""),
    description: z
      .string()
      .trim()
      .max(3000, "توضیحات بیش از حد طولانی است.")
      .nullable()
      .optional(),
    occurredAt: z.string().datetime().nullable().optional(),
    status: studentReviewItemStatusSchema.default("OPEN"),
    isVisible: z.boolean().default(true),
  })
  .strict();

export const studentReviewItemWriteSchema = studentReviewItemSchema.superRefine(
  (item, context) => {
    if (item.type === "ATTENDANCE") {
      context.addIssue({
        code: "custom",
        path: ["type"],
        message: "ثبت روزانه حضور در این بخش انجام نمی‌شود.",
      });
    }
    if (item.type === "ABSENCE" && !item.occurredAt) {
      context.addIssue({
        code: "custom",
        path: ["occurredAt"],
        message: "تاریخ غیبت الزامی است.",
      });
    }
  },
);
