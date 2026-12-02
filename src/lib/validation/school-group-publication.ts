import { z } from "zod";

export const SCHOOL_GROUP_PROGRAM_TYPES = [
  "family-counseling",
  "parents-meetings",
  "student-council",
  "islamic-association",
  "student-basij",
] as const;

const optionalText = (max: number) =>
  z.string().trim().max(max).nullable().optional().transform((value) => value || null);

export const schoolGroupPublicationCreateSchema = z.object({
  programId: z.string().trim().min(1, "گروه مدرسه الزامی است."),
  type: z.enum(["MINUTES", "REPORT", "INFORMATION"]).default("MINUTES"),
  title: optionalText(200),
  heldOn: z.string().datetime().nullable().optional(),
  topics: optionalText(5000),
  decisions: optionalText(5000),
  content: optionalText(30000),
  imageUrls: z.array(z.string().trim().max(1000)).optional().transform((urls) => (urls ?? []).filter(Boolean)),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
  displayOrder: z.number().int().min(0).max(10000).default(0),
}).strict();

export const schoolGroupPublicationUpdateSchema = schoolGroupPublicationCreateSchema
  .omit({ programId: true })
  .partial()
  .refine((data) => Object.keys(data).length > 0, "حداقل یک فیلد برای ویرایش لازم است.");
