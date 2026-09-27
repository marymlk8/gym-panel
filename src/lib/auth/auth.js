import Credentials from "next-auth/providers/credentials";
import { getServerSession } from "next-auth/next";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";

export const authOptions = {
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  session: {
    strategy: "jwt",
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
      async authorize(credentials) {
        const username = String(credentials?.username || "").trim();
        const password = String(credentials?.password || "");

        if (!username || !password) return null;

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

        if (!user || !user.isActive) return null;

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) return null;

        // حساب RECEPTION فقط از دستگاهی که مدیر برایش ثبت کرده وارد شود
        if (user.role === "RECEPTION") {
          const cookieStore = await cookies();
          const deviceToken = cookieStore.get("gym_reception_device")?.value;

          if (!user.deviceToken || !deviceToken) return null;

          const deviceTokenHash = crypto.createHash("sha256").update(deviceToken).digest("hex");
          if (deviceTokenHash !== user.deviceToken) return null;
        }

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
