import { NextResponse } from "next/server";

import {
  IMAGE_NAMESPACES,
  type ImageNamespace,
} from "@/lib/media/image-reference";
import { MediaStorageError, readStoredImage } from "@/lib/media/image-storage";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ namespace: string; filename: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { namespace, filename } = await context.params;
  if (!IMAGE_NAMESPACES.includes(namespace as ImageNamespace)) {
    return new NextResponse(null, { status: 404 });
  }

  try {
    const image = await readStoredImage(namespace as ImageNamespace, filename);
    if (!image) return new NextResponse(null, { status: 404 });

    return new NextResponse(new Uint8Array(image.data), {
      status: 200,
      headers: {
        "Content-Type": image.contentType,
        "Content-Length": String(image.data.length),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof MediaStorageError) {
      return NextResponse.json(
        { error: "فضای ذخیره‌سازی تصاویر در دسترس نیست." },
        { status: error.status },
      );
    }
    return new NextResponse(null, { status: 404 });
  }
}
