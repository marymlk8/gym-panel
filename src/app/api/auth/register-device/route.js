import crypto from "crypto";
import { cookies } from "next/headers";
import { requireAuth } from "@/lib/auth/authGuard";
import prisma from "@/lib/prisma";
import { shouldUseSecureCookies } from "@/lib/auth/secureCookie";

export async function POST() {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const receptionUser = await prisma.user.findFirst({
      where: { role: "RECEPTION", isActive: true },
      orderBy: { id: "asc" },
    });

    if (!receptionUser) {
      return Response.json({ error: "RECEPTION_USER_NOT_FOUND" }, { status: 404 });
    }

    const deviceToken = crypto.randomBytes(32).toString("hex");
    const deviceTokenHash = crypto.createHash("sha256").update(deviceToken).digest("hex");

    await prisma.user.update({
      where: { id: receptionUser.id },
      data: { deviceToken: deviceTokenHash },
    });

    const cookieStore = await cookies();
    cookieStore.set({
      name: "gym_reception_device",
      value: deviceToken,
      httpOnly: true,
      secure: shouldUseSecureCookies(),
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });

    return Response.json({ success: true, message: "این دستگاه با موفقیت برای حساب پذیرش ثبت شد." });
  } catch (error) {
    console.error("REGISTER_DEVICE_ERROR:", error);
    return Response.json({ error: "INTERNAL_SERVER_ERROR" }, { status: 500 });
  }
}
