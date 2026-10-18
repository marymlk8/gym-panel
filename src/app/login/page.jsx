"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { signIn } from "next-auth/react";
import Button from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/FormField";
import ImageSlot from "@/components/ui/ImageSlot";
import { Dumbbell } from "lucide-react";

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
    <main className="relative grid min-h-screen overflow-hidden lg:grid-cols-2">
      {/* پنل تصویر (جای عکس: public/images/login.webp) */}
      <section className="relative hidden lg:block">
        <ImageSlot src="/images/login.webp" alt="باشگاه" className="absolute inset-0" rounded="rounded-none" zoom={false} overlay>
          <div className="flex h-full flex-col justify-end p-12 text-white">
            <div className="anim-in mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-md ring-1 ring-white/30">
              <Dumbbell size={26} />
            </div>
            <h2 className="anim-in text-3xl font-black leading-snug" style={{ "--i": 1 }}>
              باشگاهت را هوشمند
              <br />
              مدیریت کن
            </h2>
            <p className="anim-in mt-3 max-w-sm text-sm leading-7 text-white/80" style={{ "--i": 2 }}>
              اعضا، کلاس‌ها، حضور و غیاب و امور مالی؛ همه در یک پنل.
            </p>
          </div>
        </ImageSlot>
      </section>

      {/* فرم */}
      <section className="relative flex items-center justify-center px-4 py-10">
        <div className="bg-orbs" aria-hidden="true" />

        <div className="anim-pop glass w-full max-w-md rounded-[2rem] p-8 shadow-[var(--shadow-card-hover)] sm:p-10">
          <div className="mb-8 text-center">
            <div className="anim-float mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[image:var(--grad-brand)] text-white shadow-[0_14px_30px_-10px_var(--primary)] lg:hidden">
              <Dumbbell size={24} />
            </div>
            <h1 className="text-2xl font-black text-[var(--foreground)]">ورود به پنل مدیریت</h1>
            <p className="mt-2 text-sm text-[var(--text-muted)]">نام کاربری و رمز عبور خود را وارد کنید</p>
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
              <div role="alert" className="anim-pop rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-600 dark:text-rose-400">
                {error}
              </div>
            )}

            <Button type="submit" fullWidth size="lg" loading={loading}>
              {loading ? "در حال ورود..." : "ورود به پنل"}
            </Button>
          </form>
        </div>
      </section>
    </main>
  );
}
