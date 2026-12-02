import { z } from "zod";
import { optionalMobileSchema } from "@/lib/validation/student";

export const createContactMessageSchema = z.object({
  name: z.string().trim().max(150).optional().default(""),
  phone: z.preprocess(
    (value) => typeof value === "string" && value.trim() === "" ? null : value,
    optionalMobileSchema,
  ),
  department: z.enum(["management", "deputy", "education"]),
  subject: z.string().trim().min(1, "موضوع پیام الزامی است.").max(300),
  message: z.string().trim().min(1, "متن پیام الزامی است.").max(10000),
});
