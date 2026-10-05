import Credentials from "next-auth/providers/credentials";
import { getServerSession } from "next-auth/next";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import { getAuthSecret } from "@/lib/auth/secret";
import { shouldUseSecureCookies } from "@/lib/auth/secureCookie";
import {
  LOGIN_LOCKED_ERROR,
  checkLoginLock,
  getClientIp,
  recordLoginFailure,
  recordLoginSuccess,
} from "@/lib/auth/loginRateLimit";

// عمر نشست: ۱۲ ساعت (یک شیفت کاری). پیش‌فرض next-auth ۳۰ روز است.
const SESSION_MAX_AGE = 12 * 60 * 60;

export const authOptions = {
  secret: getAuthSecret(),
  useSecureCookies: shouldUseSecureCookies(),
  session: {
    strategy: "jwt",
    maxAge: SESSION_MAX_AGE,
  },
  jwt: {
    maxAge: SESSION_MAX_AGE,
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        const username = String(credentials?.username || "").trim();
        const password = String(credentials?.password || "");

        if (!username || !password) return null;

        const ip = getClientIp(req);
        if (checkLoginLock(ip, username) > 0) {
          throw new Error(LOGIN_LOCKED_ERROR);
        }

        const fail = () => {
          recordLoginFailure(ip, username);
          return null;
        };

        const user = await prisma.user.findUnique({
          where: { username },
          select: {
            id: true,
            username: true,
            passwordHash: true,
            role: true,
            isActive: true,
            deviceToken: true,
          },
        });

        if (!user || !user.isActive) return fail();

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) return fail();

        // حساب RECEPTION فقط از دستگاهی که مدیر برایش ثبت کرده وارد شود
        if (user.role === "RECEPTION") {
          const cookieStore = await cookies();
          const deviceToken = cookieStore.get("gym_reception_device")?.value;

          if (!user.deviceToken || !deviceToken) return fail();

          const deviceTokenHash = crypto.createHash("sha256").update(deviceToken).digest("hex");
          if (deviceTokenHash !== user.deviceToken) return fail();
        }

        recordLoginSuccess(ip, username);

        return {
          id: String(user.id),
          username: user.username,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.username = user.username;
        token.role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.username = token.username;
        session.user.role = token.role;
      }
      return session;
    },
  },
};

// next-auth v4 has no top-level auth() helper (that's a v5/Auth.js API).
// This wraps getServerSession so every existing "await auth()" call site
// in this project keeps working unchanged.
export async function auth() {
  return getServerSession(authOptions);
}
