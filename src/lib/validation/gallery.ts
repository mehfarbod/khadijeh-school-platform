import { z } from "zod";

export const galleryItemSchema = z.object({
  title: z.string().trim().min(1, "عنوان تصویر الزامی است.").max(200),
  category: z.string().trim().min(1, "دسته‌بندی الزامی است.").max(100),
  categoryLabel: z.string().trim().min(1, "عنوان دسته‌بندی الزامی است.").max(100),
  date: z.string().trim().min(1, "تاریخ الزامی است.").max(100),
  imageUrl: z.string().trim().min(1, "تصویر الزامی است.").max(2000),
  description: z.string().trim().max(2000).optional().nullable(),
  isActive: z.boolean().optional(),
});
