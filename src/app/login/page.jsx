"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { signIn } from "next-auth/react";
import Button from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/FormField";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();

    setError("");
    setLoading(true);

    const result = await signIn("credentials", {
      username,
      password,
      redirect: false,
    });

    if (result?.error) {
      setError(
        result.error === "TOO_MANY_ATTEMPTS"
          ? "تعداد تلاش‌های ناموفق زیاد بود. چند دقیقه بعد دوباره امتحان کنید."
          : "نام کاربری یا رمز عبور اشتباه است."
      );
      setLoading(false);
      return;
    }

    let session = null;
    try {
      const sessionRes = await fetch("/api/auth/session", { cache: "no-store" });
      if (!sessionRes.ok) throw new Error("session");
      session = await sessionRes.json();
    } catch {
      setError("ورود انجام شد اما دریافت اطلاعات نشست ناموفق بود. صفحه را تازه کنید و دوباره امتحان کنید.");
      setLoading(false);
      return;
    }

    // نقش‌های موجود در پروژه: ADMIN، RECEPTION، COACH
    if (session?.user?.role === "COACH") {
      router.push("/coach");
    } else {
      router.push("/");
    }
  }

  return (
    <main className="min-h-screen bg-neutral-100 flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-neutral-800">
            ورود به پنل مدیریت
          </h1>

          <p className="mt-2 text-sm text-neutral-500">
            نام کاربری و رمز عبور خود را وارد کنید
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <Field label="نام کاربری" required>
            <Input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="نام کاربری"
              autoComplete="username"
              required
            />
          </Field>

          <Field label="رمز عبور" required>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="رمز عبور"
              autoComplete="current-password"
              required
            />
          </Field>

          {error && (
            <div className="rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-600">
              {error}
            </div>
          )}

          <Button type="submit" fullWidth loading={loading}>
            {loading ? "در حال ورود..." : "ورود به پنل"}
          </Button>
        </form>
      </div>
    </main>
  );
}
