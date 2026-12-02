import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/authorization";
import { requireMessageDepartmentAccess } from "@/lib/auth/message-permissions";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const updateContactMessageSchema = z.object({
  isRead: z.boolean(),
});

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    await requirePermission("messages.manage");
    const { departments, unrestricted } = await requireMessageDepartmentAccess();

    const { id } = await context.params;
    const body = await request.json();

    const result = updateContactMessageSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        {
          error: "اطلاعات واردشده معتبر نیست.",
          details: result.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const existingMessage = await prisma.contactMessage.findFirst({
      where: {
        id,
        ...(unrestricted ? {} : { department: { in: departments } }),
      },
      select: { id: true },
    });
    if (!existingMessage) {
      return NextResponse.json({ error: "پیام یافت نشد." }, { status: 404 });
    }

    const message = await prisma.contactMessage.update({
      where: { id: existingMessage.id },
      data: {
        isRead: result.data.isRead,
      },
    });

    return NextResponse.json(message);
  } catch (error) {
    console.error("PATCH /api/contact-messages/[id] error:", error);

    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { error: "احراز هویت الزامی است." },
        { status: 401 }
      );
    }

    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "شما مجوز انجام این عملیات را ندارید." },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { error: "خطا در به‌روزرسانی پیام" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: RouteContext
) {
  try {
    await requirePermission("messages.manage");
    const { departments, unrestricted } = await requireMessageDepartmentAccess();

    const { id } = await context.params;

    const existingMessage = await prisma.contactMessage.findFirst({
      where: {
        id,
        ...(unrestricted ? {} : { department: { in: departments } }),
      },
      select: { id: true },
    });
    if (!existingMessage) {
      return NextResponse.json({ error: "پیام یافت نشد." }, { status: 404 });
    }

    await prisma.contactMessage.delete({
      where: { id: existingMessage.id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/contact-messages/[id] error:", error);

    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { error: "احراز هویت الزامی است." },
        { status: 401 }
      );
    }

    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json(
        { error: "شما مجوز انجام این عملیات را ندارید." },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { error: "خطا در حذف پیام" },
      { status: 500 }
    );
  }
}
