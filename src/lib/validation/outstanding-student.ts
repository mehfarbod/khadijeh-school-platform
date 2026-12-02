import { z } from "zod";
import { optionalGpaSchema } from "@/lib/validation/gpa";

export const outstandingStudentCreateSchema = z.object({
  studentId: z.string().trim().min(1),
  academicYearId: z.string().trim().min(1),
  semester: z.enum(["FIRST", "SECOND"]),
  gpa: optionalGpaSchema,
  isPublished: z.boolean().optional(),
});

export const outstandingStudentUpdateSchema = z.object({
  semester: z.enum(["FIRST", "SECOND"]).optional(),
  gpa: optionalGpaSchema,
  isPublished: z.boolean().optional(),
});
