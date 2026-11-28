import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/authorization";
import { mediaErrorResponse, readFormDataWithinLimit, storeImage } from "@/lib/media/image-storage";

export const runtime = "nodejs";

export async function POST(request:NextRequest){
  try{
    await requirePermission("gallery.manage");
    const formData = await readFormDataWithinLimit(request);
    const file=formData.get("file");
    if(!(file instanceof File)) return NextResponse.json({error:"فایل تصویر ارسال نشده است."},{status:400});
    const stored=await storeImage(file,"gallery");
    return NextResponse.json({url:stored.publicPath},{status:201});
  }catch(e){
    if(e instanceof Error&&e.message==="UNAUTHORIZED") return NextResponse.json({error:"احراز هویت الزامی است."},{status:401});
    if(e instanceof Error&&e.message==="FORBIDDEN") return NextResponse.json({error:"مجوز بارگذاری تصویر را ندارید."},{status:403});
    const response=mediaErrorResponse(e);
    console.error("POST /api/uploads/media failed",{code:response.code});
    return NextResponse.json({error:response.message},{status:response.status});
  }
}
