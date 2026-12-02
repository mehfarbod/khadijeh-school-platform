import { z } from "zod";

export const SCHOOL_GROUP_PROGRAM_TYPES = [
  "family-counseling",
  "parents-meetings",
  "student-council",
] as const;

export const schoolGroupPublicationCreateSchema = z.object({
  programId: z.string().trim().min(1, "گروه مدرسه الزامی است."),
  type: z.enum(["MINUTES", "REPORT", "INFORMATION"]),
  title: z.string().trim().min(2, "عنوان الزامی است.").max(200),
  heldOn: z.string().datetime().nullable().optional(),
  topics: z.string().trim().max(5000).nullable().optional(),
  decisions: z.string().trim().max(5000).nullable().optional(),
  content: z.string().trim().min(2, "متن کامل الزامی است.").max(30000),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
  displayOrder: z.number().int().min(0).max(10000).default(0),
}).strict();

export const schoolGroupPublicationUpdateSchema = schoolGroupPublicationCreateSchema
  .omit({ programId: true })
  .partial()
  .refine((data) => Object.keys(data).length > 0, "حداقل یک فیلد برای ویرایش لازم است.");
