import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";

const MIME = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" };

export async function GET(_request, { params }) {
  try {
    const parts = (await params).path || [];
    if (!parts.length || parts.some((p) => p === "." || p === ".." || p.includes("\\"))) return new NextResponse("Not Found", { status: 404 });
    const filePath = path.join(process.cwd(), "public", "uploads", ...parts);
    const data = await readFile(filePath);
    const ext = path.extname(filePath).slice(1).toLowerCase();
    return new NextResponse(data, { headers: { "Content-Type": MIME[ext] || "application/octet-stream", "Cache-Control": "public, max-age=31536000, immutable" } });
  } catch {
    return new NextResponse("Not Found", { status: 404 });
  }
}
