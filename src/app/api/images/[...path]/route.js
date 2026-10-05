import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { requireAuth } from "@/lib/auth/authGuard";
import { getLegacyUploadsRoot, getUploadsRoot } from "@/lib/uploadsDir";

const MIME = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" };

// matcher در proxy.js مسیرهای با پسوند تصویر را کنار می‌گذارد، پس این route هرگز از proxy رد نمی‌شود
// و احراز هویت باید اینجا انجام شود. فاکتور هزینه‌ها (receipts) فقط برای مدیر؛ بقیه برای هر کاربر واردشده.
const ADMIN_ONLY_FOLDERS = new Set(["receipts"]);

export async function GET(_request, { params }) {
  try {
    const parts = (await params).path || [];
    if (!parts.length || parts.some((p) => p === "." || p === ".." || p.includes("\\"))) return new NextResponse("Not Found", { status: 404 });

    const guard = await requireAuth(ADMIN_ONLY_FOLDERS.has(parts[0]) ? ["ADMIN"] : []);
    if (guard.response) return guard.response;

    // اول مسیر جدید (بیرون از public)، بعد مسیر قدیمی public/uploads برای فایل‌های منتقل‌نشده.
    let data = null;
    let filePath = null;
    for (const root of [getUploadsRoot(), getLegacyUploadsRoot()]) {
      const candidate = path.join(root, ...parts);
      if (!candidate.startsWith(root + path.sep)) continue;
      try {
        data = await readFile(candidate);
        filePath = candidate;
        break;
      } catch {
        // در این ریشه نیست؛ ریشه‌ی بعدی
      }
    }
    if (!data) return new NextResponse("Not Found", { status: 404 });

    const ext = path.extname(filePath).slice(1).toLowerCase();
    return new NextResponse(data, { headers: { "Content-Type": MIME[ext] || "application/octet-stream", "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return new NextResponse("Not Found", { status: 404 });
  }
}
