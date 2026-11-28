import { NextResponse } from "next/server";

import { requireStudent } from "@/lib/auth/student-session";

export async function PATCH() {
  try {
    await requireStudent();
    return NextResponse.json(
      { error: "ویرایش اطلاعات پروفایل دانش‌آموزی امکان‌پذیر نیست. برای اصلاح اطلاعات با مدرسه تماس بگیرید." },
      { status: 403 },
    );
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    }

    return NextResponse.json({ error: "خطا در ذخیره اطلاعات پروفایل." }, { status: 500 });
  }
}
