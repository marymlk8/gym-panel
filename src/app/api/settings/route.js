import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authGuard";
import prisma from "@/lib/prisma";

export async function GET() {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;
  try {
    const users = await prisma.user.findMany({ where: { isActive: true }, select: { id: true, username: true, role: true, deviceToken: true }, orderBy: { id: "asc" } });
    return NextResponse.json({ users: users.map((u) => ({ ...u, deviceRegistered: Boolean(u.deviceToken), deviceToken: undefined })) });
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json({ error: "خطا در دریافت تنظیمات." }, { status: 500 });
  }
}
