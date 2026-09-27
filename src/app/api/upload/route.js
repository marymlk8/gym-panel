import { NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { requireAuth } from "@/lib/auth/authGuard";

export const runtime = "nodejs";

const MAX_SIZE = 5 * 1024 * 1024;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

export async function POST(request) {
  const auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (auth.response) return auth.response;
  try {
    const form = await request.formData();
    const file = form.get("file");
    const type = String(form.get("type") || "member").replace(/[^a-z0-9_-]/gi, "") || "member";
    if (!file || typeof file.arrayBuffer !== "function") return NextResponse.json({ error: "فایل انتخاب نشده است." }, { status: 400 });
    if (!TYPES.has(file.type)) return NextResponse.json({ error: "فرمت تصویر پشتیبانی نمی‌شود." }, { status: 400 });
    if (file.size > MAX_SIZE) return NextResponse.json({ error: "حجم تصویر نباید بیشتر از ۵ مگابایت باشد." }, { status: 400 });

    const filename = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}.${EXT[file.type]}`;
    const relative = path.posix.join(type, filename);
    const root = path.join(process.cwd(), "public", "uploads");
    const target = path.join(root, type, filename);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, Buffer.from(await file.arrayBuffer()));
    return NextResponse.json({ success: true, pathname: relative, url: `/api/images/${relative}` });
  } catch (error) {
    console.error("POST /api/upload error:", error);
    return NextResponse.json({ error: "آپلود فایل انجام نشد." }, { status: 500 });
  }
}
