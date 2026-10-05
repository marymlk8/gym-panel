import { NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { requireAuth } from "@/lib/auth/authGuard";
import { getUploadsRoot } from "@/lib/uploadsDir";
import { sniffImage } from "@/lib/imageSniff";

export const runtime = "nodejs";

const MAX_SIZE = 5 * 1024 * 1024;

export async function POST(request) {
  const auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (auth.response) return auth.response;
  try {
    const form = await request.formData();
    const file = form.get("file");
    const type = String(form.get("type") || "member").replace(/[^a-z0-9_-]/gi, "") || "member";
    if (!file || typeof file.arrayBuffer !== "function") return NextResponse.json({ error: "فایل انتخاب نشده است." }, { status: 400 });
    if (file.size > MAX_SIZE) return NextResponse.json({ error: "حجم تصویر نباید بیشتر از ۵ مگابایت باشد." }, { status: 400 });

    // نوع واقعی از روی محتوای فایل تشخیص داده می‌شود، نه file.type که از کلاینت می‌آید.
    const buffer = Buffer.from(await file.arrayBuffer());
    const image = sniffImage(buffer);
    if (!image) return NextResponse.json({ error: "فرمت تصویر پشتیبانی نمی‌شود (فقط JPG، PNG، WebP و GIF)." }, { status: 400 });

    const filename = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}.${image.ext}`;
    const relative = path.posix.join(type, filename);
    const root = getUploadsRoot();
    const target = path.join(root, type, filename);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, buffer);
    return NextResponse.json({ success: true, pathname: relative, url: `/api/images/${relative}` });
  } catch (error) {
    console.error("POST /api/upload error:", error);
    return NextResponse.json({ error: "آپلود فایل انجام نشد." }, { status: 500 });
  }
}
