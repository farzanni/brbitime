import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import {
  ALLOWED_GALLERY_MIME_TYPES,
  MAX_GALLERY_IMAGE_BYTES,
  saveGalleryImage,
} from "@/lib/gallery-images";

export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "فرمت درخواست نامعتبر است" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "فایل تصویر انتخاب نشده است" }, { status: 400 });
  }

  if (!ALLOWED_GALLERY_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "فرمت تصویر باید JPG، PNG، WebP یا AVIF باشد" },
      { status: 400 }
    );
  }

  if (file.size === 0 || file.size > MAX_GALLERY_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "حجم تصویر نباید بیشتر از ۵ مگابایت باشد" },
      { status: 400 }
    );
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const id = randomUUID().replace(/-/g, "").slice(0, 16);
    const imageUrl = await saveGalleryImage(id, file.type, buffer);
    return NextResponse.json({ id, imageUrl });
  } catch (err) {
    console.error("Failed to upload gallery image:", err);
    return NextResponse.json(
      { error: "خطا در ذخیره تصویر در سرور" },
      { status: 500 }
    );
  }
}
