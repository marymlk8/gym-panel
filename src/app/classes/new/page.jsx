"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  GraduationCap,
  ArrowRight,
  User,
  Coins,
  CalendarDays,
  CheckCircle2,
  Users,
  Layers,
  Sparkles,
  Info
} from "lucide-react";
import {
  Card,
  SectionHeader,
  Button,
  Alert
} from "@/components/ui";

const CLASS_TYPES = [
  {
    value: "PRIVATE",
    title: "کلاس خصوصی",
    description: "هر نوبت اختصاصی برای ۱ شاگرد",
    icon: User,
  },
  {
    value: "SEMI_PRIVATE",
    title: "کلاس نیمه‌خصوصی",
    description: "هر نوبت تا سقف ۵ شاگرد",
    icon: Users,
  },
  {
    value: "GROUP",
    title: "کلاس گروهی",
    description: "برنامه و ساعت مشترک برای چند شاگرد",
    icon: Layers,
  },
];

export default function NewClassPage() {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [coachId, setCoachId] = useState("");
  const [type, setType] = useState("PRIVATE");
  const [tuitionAmount, setTuitionAmount] = useState("");
  const [totalSessions, setTotalSessions] = useState("4");

  const [coaches, setCoaches] = useState([]);
  const [loadingCoaches, setLoadingCoaches] = useState(true);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ text: "", variant: "info" });

  useEffect(() => {
    let active = true;

    async function fetchCoaches() {
      try {
        const res = await fetch("/api/coaches", {
          cache: "no-store",
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || "خطا در دریافت لیست مربیان");
        }

        const list = Array.isArray(data)
          ? data
          : Array.isArray(data.coaches)
          ? data.coaches
          : [];

        if (active) {
          setCoaches(list);
        }
      } catch (err) {
        if (active) {
          setMessage({
            text: err.message || "امکان دریافت لیست مربیان وجود ندارد",
            variant: "error",
          });
        }
      } finally {
        if (active) {
          setLoadingCoaches(false);
        }
      }
    }

    fetchCoaches();

    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage({ text: "", variant: "info" });

    const cleanTitle = title.trim();
    const parsedCoachId = Number(coachId);
    const parsedTuitionAmount = Number(tuitionAmount);
    const parsedTotalSessions = Number(totalSessions);

    if (!cleanTitle) {
      setMessage({ text: "عنوان کلاس را وارد کنید.", variant: "error" });
      return;
    }

    if (!Number.isInteger(parsedCoachId) || parsedCoachId <= 0) {
      setMessage({ text: "لطفاً مربی کلاس را انتخاب کنید.", variant: "error" });
      return;
    }

    if (!["PRIVATE", "SEMI_PRIVATE", "GROUP"].includes(type)) {
      setMessage({ text: "نوع کلاس معتبر نیست.", variant: "error" });
      return;
    }

    if (!Number.isFinite(parsedTuitionAmount) || parsedTuitionAmount <= 0) {
      setMessage({
        text: "لطفاً مبلغ شهریه کلاس را وارد کنید.",
        variant: "error",
      });
      return;
    }

    if (!Number.isInteger(parsedTotalSessions) || parsedTotalSessions <= 0) {
      setMessage({ text: "تعداد جلسات کلاس معتبر نیست.", variant: "error" });
      return;
    }

    try {
      setLoading(true);

      const res = await fetch("/api/classes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: cleanTitle,
          coachId: parsedCoachId,
          type,
          tuitionAmount: parsedTuitionAmount,
          totalSessions: parsedTotalSessions,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "خطا در ثبت کلاس");
      }

      setMessage({
        text: "کلاس با موفقیت ایجاد شد. در حال انتقال به جزئیات...",
        variant: "success",
      });

      setTimeout(() => {
        router.push(`/classes/${data.id}`);
      }, 700);
    } catch (err) {
      setMessage({ text: err.message || "خطا در ثبت کلاس", variant: "error" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6 lg:px-8"
    >
      <div className="mx-auto w-full max-w-4xl space-y-6">
        {/* هدر صفحه به همراه دکمه بازگشت */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <SectionHeader
            icon={<GraduationCap size={20} />}
            eyebrow="CLASSES / CREATE"
            title="افزودن کلاس ورزشی جدید"
            description="مشخصات کلی، مربی و شهریه کلاس را تعیین کنید. برنامه زمانی بعد از ساخت کلاس قابل افزودن است."
            className="mb-0"
          />

          <Button
            href="/classes"
            variant="outline"
            icon={<ArrowRight size={16} />}
            className="w-fit"
          >
            بازگشت به کلاس‌ها
          </Button>
        </div>

        {/* فرم اصلی */}
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* بخش ۱: اطلاعات پایه */}
          <Card className="p-5 sm:p-7">
            <div className="mb-6 flex items-center gap-3 border-b border-border/60 pb-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-sm font-black text-primary-900">
                ۰۱
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">
                  اطلاعات اصلی دوره
                </h2>
                <p className="text-xs text-text-muted">
                  نام کلاس، مربی مسئول، هزینه شهریه و تعداد جلسات دوره
                </p>
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label
                  htmlFor="title"
                  className="mb-2 block text-xs font-bold text-foreground"
                >
                  عنوان کلاس <span className="text-red-500">*</span>
                </label>
                <input
                  id="title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثلاً بدنسازی و فیتنس بانوان"
                  disabled={loading}
                  required
                  className="h-11 w-full rounded-xl border border-border bg-surface px-4 text-sm text-foreground outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-50"
                />
              </div>

              <div>
                <label
                  htmlFor="coach"
                  className="mb-2 block text-xs font-bold text-foreground"
                >
                  مربی کلاس <span className="text-red-500">*</span>
                </label>

                {loadingCoaches ? (
                  <div className="flex h-11 items-center rounded-xl border border-border bg-surface-muted px-4 text-xs text-text-muted animate-pulse">
                    در حال دریافت فهرست مربیان...
                  </div>
                ) : coaches.length === 0 ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs font-semibold text-amber-900">
                    هیچ مربی فعالی یافت نشد. ابتدا یک مربی در سیستم تعریف کنید.
                  </div>
                ) : (
                  <select
                    id="coach"
                    value={coachId}
                    onChange={(e) => setCoachId(e.target.value)}
                    disabled={loading}
                    required
                    className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-50"
                  >
                    <option value="">انتخاب مربی مسئول</option>
                    {coaches.map((coach) => (
                      <option key={coach.id} value={coach.id}>
                        {coach.firstname} {coach.lastname}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label
                  htmlFor="tuitionAmount"
                  className="mb-2 block text-xs font-bold text-foreground"
                >
                  شهریه دوره (تومان) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    id="tuitionAmount"
                    type="number"
                    min="1"
                    step="1"
                    value={tuitionAmount}
                    onChange={(e) => setTuitionAmount(e.target.value)}
                    placeholder="مثلاً ۲,۰۰۰,۰۰۰"
                    disabled={loading}
                    required
                    className="h-11 w-full rounded-xl border border-border bg-surface px-4 text-sm text-foreground outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-50"
                  />
                  <Coins
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted"
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="totalSessions"
                  className="mb-2 block text-xs font-bold text-foreground"
                >
                  تعداد جلسات دوره <span className="text-red-500">*</span>
                </label>
                <select
                  id="totalSessions"
                  value={totalSessions}
                  onChange={(e) => setTotalSessions(e.target.value)}
                  disabled={loading}
                  required
                  className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-50"
                >
                  <option value="4">۴ جلسه (یک ماهه - هفته‌ای ۱ جلسه)</option>
                  <option value="8">۸ جلسه (یک ماهه - هفته‌ای ۲ جلسه)</option>
                  <option value="12">۱۲ جلسه (یک ماهه - هفته‌ای ۳ جلسه)</option>
                  <option value="16">۱۶ جلسه (یک ماهه - فشرده)</option>
                  <option value="24">۲۴ جلسه (دو ماهه)</option>
                </select>
              </div>
            </div>
          </Card>

          {/* بخش ۲: نوع و ساختار کلاس */}
          <Card className="p-5 sm:p-7">
            <div className="mb-6 flex items-center gap-3 border-b border-border/60 pb-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-sm font-black text-primary-900">
                ۰۲
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">
                  نوع کلاس و ظرفیت نوبت‌ها
                </h2>
                <p className="text-xs text-text-muted">
                  تعیین اختصاصی بودن یا اشتراکی بودن ظرفیت در زمان‌بندی
                </p>
              </div>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-3">
              {CLASS_TYPES.map((item) => {
                const IconComponent = item.icon;
                const isSelected = type === item.value;

                return (
                  <label
                    key={item.value}
                    className={`relative flex cursor-pointer flex-col justify-between rounded-xl border p-4 transition-all duration-200 ${
                      isSelected
                        ? "border-primary-600 bg-primary-50/50 shadow-sm ring-2 ring-primary-100"
                        : "border-border bg-surface hover:border-border/80 hover:bg-surface-muted/40"
                    }`}
                  >
                    <input
                      type="radio"
                      name="classType"
                      value={item.value}
                      checked={isSelected}
                      onChange={(e) => setType(e.target.value)}
                      className="sr-only"
                    />

                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                            isSelected
                              ? "bg-primary-900 text-white"
                              : "bg-surface-muted text-text-muted"
                          }`}
                        >
                          <IconComponent size={16} />
                        </div>
                        {isSelected && (
                          <CheckCircle2
                            size={18}
                            className="text-primary-800"
                          />
                        )}
                      </div>

                      <div className="font-bold text-sm text-foreground">
                        {item.title}
                      </div>

                      <p className="mt-1 text-xs leading-5 text-text-muted">
                        {item.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </Card>

          {/* نمایش خطا یا وضعیت */}
          {message.text && (
            <Alert
              variant={message.variant === "error" ? "danger" : "success"}
              className="text-xs"
            >
              {message.text}
            </Alert>
          )}

          {/* فوتر اکشن‌ها */}
          <Card className="p-4 sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-xs text-text-muted">
                <Info size={16} className="text-primary-700 shrink-0" />
                <span>
                  پس از ثبت، به صفحه جزئیات کلاس هدایت می‌شوید تا زمان‌بندی روزها و ساعت‌ها را تعیین کنید.
                </span>
              </div>

              <div className="flex items-center justify-end gap-3">
                <Button
                  href="/classes"
                  variant="outline"
                  type="button"
                >
                  انصراف
                </Button>

                <Button
                  type="submit"
                  disabled={loading || loadingCoaches || coaches.length === 0}
                  icon={<Sparkles size={16} />}
                >
                  {loading ? "در حال ثبت کلاس..." : "ثبت و ایجاد کلاس"}
                </Button>
              </div>
            </div>
          </Card>
        </form>
      </div>
    </main>
  );
}
