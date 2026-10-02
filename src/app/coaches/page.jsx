"use client";

import Link from "next/link";
import {
  Plus,
  UserRound,
  UserPlus,
  Phone,
  IdCard,
  ChevronLeft,
  Search
} from "lucide-react";
import { useEffect, useState, useMemo } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  SectionHeader,
  Avatar,
  EmptyState
} from "@/components/ui";

// هلپر اختصاصی مسیردهی تصاویر مربی
function getCoachImageUrl(image) {
  if (!image) return "";
  if (image.startsWith("/api/images/")) return image;
  if (image.startsWith("/")) return image;
  return `/api/images/${image}`;
}

export default function CoachesPage() {
  const [coaches, setCoaches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/coaches", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "خطا در دریافت مربی‌ها.");
        if (active) setCoaches(data.coaches || []);
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  // فیلتر آنی کلاینتی بر اساس ورودی جستجو
  const filteredCoaches = useMemo(() => {
    if (!searchQuery.trim()) return coaches;
    const query = searchQuery.trim().toLowerCase();
    return coaches.filter((coach) => {
      const fullName = `${coach.firstname || ""} ${coach.lastname || ""}`.toLowerCase();
      const spec = (coach.specialization || "").toLowerCase();
      const phone = (coach.phone || "").toLowerCase();
      const nationalCode = (coach.nationalCode || "").toLowerCase();
      return (
        fullName.includes(query) ||
        spec.includes(query) ||
        phone.includes(query) ||
        nationalCode.includes(query)
      );
    });
  }, [coaches, searchQuery]);

  return (
    <div
      dir="rtl"
      style={{
        backgroundColor: "var(--background)",
        color: "var(--foreground)",
      }}
      className="min-h-screen px-4 py-5 sm:px-6 lg:px-8"
    >
      <div className="mx-auto w-full max-w-7xl space-y-6">
        {/* ۱. سربرگ بخش */}
        <SectionHeader
          eyebrow="COACHES"
          title="کادر مربیان"
          description="مدیریت و مشاهده پرونده مربی‌های فعال باشگاه."
        />

        {/* ۲. کارت ثبت مربی جدید */}
        <Card className="p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <SectionHeader
              icon={<UserPlus size={18} />}
              eyebrow="پرونده جدید"
              title="ثبت مربی جدید"
              description="برای ایجاد پرونده مربی جدید در سیستم اقدام کنید."
              className="mb-0"
            />

            <Button href="/coaches/new" icon={<UserPlus size={18} />}>
              ثبت مربی جدید
            </Button>
          </div>
        </Card>

        {/* ۳. کارت جستجو */}
        <Card className="p-4">
          <SectionHeader
            icon={<Search size={17} />}
            eyebrow="جستجو"
            title="جستجوی مربی"
            description="نام، کدملی یا شناسه مربی را جستجو کنید."
          />
          <div className="relative">
            <Search
              size={18}
              style={{ color: "var(--text-muted)" }}
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="نام، تخصص، کدملی یا شماره تماس مربی را وارد کنید..."
              style={{
                backgroundColor: "var(--surface)",
                borderColor: "var(--border-soft)",
                color: "var(--foreground)",
              }}
              className="h-11 w-full rounded-xl border px-10 text-sm outline-none transition focus:border-primary-500"
            />
          </div>
        </Card>

        {/* ۴. نمایش پیام خطا در صورت وجود */}
        {error && <Alert variant="danger">{error}</Alert>}

        {/* ۵. لودینگ یا نمایش لیست */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Card key={i} className="animate-pulse space-y-4 p-5">
                <div className="flex items-center gap-3">
                  <div
                    style={{ backgroundColor: "var(--surface-muted)" }}
                    className="h-14 w-14 rounded-full"
                  />
                  <div className="flex-1 space-y-2">
                    <div
                      style={{ backgroundColor: "var(--surface-muted)" }}
                      className="h-4 w-32 rounded-md"
                    />
                    <div
                      style={{ backgroundColor: "var(--surface-muted)" }}
                      className="h-3 w-20 rounded-md opacity-70"
                    />
                  </div>
                </div>
                <div
                  style={{ backgroundColor: "var(--border-soft)" }}
                  className="h-px"
                />
                <div className="space-y-2">
                  <div
                    style={{ backgroundColor: "var(--surface-muted)" }}
                    className="h-3 w-full rounded opacity-60"
                  />
                  <div
                    style={{ backgroundColor: "var(--surface-muted)" }}
                    className="h-3 w-2/3 rounded opacity-60"
                  />
                </div>
              </Card>
            ))}
          </div>
        ) : coaches.length ? (
          <div className="space-y-4">
            {/* شمارنده مربیان */}
            <div className="flex items-center justify-between">
              <span
                style={{ color: "var(--text-muted)" }}
                className="text-xs font-medium"
              >
                {searchQuery ? "مربیان یافت‌شده: " : "مجموع کادر فنی: "}
                <strong
                  style={{ color: "var(--foreground)" }}
                  className="font-bold"
                >
                  {filteredCoaches.length.toLocaleString("fa-IR")}
                </strong>{" "}
                مربی
              </span>
            </div>

            {/* نتیجه جستجوی ناموفق */}
            {filteredCoaches.length === 0 ? (
              <Card className="py-12 text-center text-sm font-bold">
                <span style={{ color: "var(--text-muted)" }}>
                  مربی‌ای با مشخصات واردشده یافت نشد.
                </span>
              </Card>
            ) : (
              /* شبکه کارت‌ها */
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredCoaches.map((coach) => {
                  const fullName = `${coach.firstname} ${coach.lastname}`;
                  const imageUrl = getCoachImageUrl(coach.image);
                  return (
                    <Card
                      key={coach.id}
                      style={{
                        backgroundColor: "var(--surface)",
                        borderColor: "var(--border-soft)",
                      }}
                      className="group relative flex flex-col justify-between overflow-hidden p-5 transition-all duration-300 hover:-translate-y-1 hover:border-primary-400 hover:shadow-lg"
                    >
                      <div className="space-y-4">
                        {/* آواتار، نام و تخصص */}
                        <div className="flex items-start gap-3.5">
                          <Avatar
                            name={fullName}
                            src={imageUrl}
                            size="lg"
                            className="border-2 shadow-xs"
                            style={{
                              borderColor: "var(--border-soft)",
                              backgroundColor: "var(--surface-muted)",
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <Link
                              href={`/coaches/${coach.id}`}
                              style={{ color: "var(--foreground)" }}
                              className="block truncate text-base font-extrabold transition-colors hover:opacity-80"
                            >
                              {fullName}
                            </Link>
                            <div className="mt-1 flex flex-wrap gap-1.5">
                              {coach.specialization ? (
                                <Badge variant="primary">
                                  {coach.specialization}
                                </Badge>
                              ) : (
                                <Badge variant="neutral">مربی عمومی</Badge>
                              )}
                            </div>
                          </div>
                        </div>

                        <div
                          style={{ backgroundColor: "var(--border-soft)" }}
                          className="h-px w-full"
                        />

                        {/* مشخصات تماس و کدملی */}
                        <div
                          style={{ color: "var(--text-muted)" }}
                          className="space-y-2 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5">
                              <Phone
                                size={13}
                                style={{ color: "var(--primary-800)" }}
                              />
                              <span>شماره تماس:</span>
                            </span>
                            <span
                              dir="ltr"
                              style={{ color: "var(--foreground)" }}
                              className="font-medium"
                            >
                              {coach.phone || "—"}
                            </span>
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5">
                              <IdCard
                                size={13}
                                style={{ color: "var(--primary-800)" }}
                              />
                              <span>کد ملی:</span>
                            </span>
                            <span
                              dir="ltr"
                              style={{ color: "var(--foreground)" }}
                              className="font-medium"
                            >
                              {coach.nationalCode || "—"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* فوتر و دکمه ورود به پرونده */}
                      <div
                        style={{ borderColor: "var(--border-soft)" }}
                        className="mt-5 border-t pt-3"
                      >
                        <Link
                          href={`/coaches/${coach.id}`}
                          style={{
                            backgroundColor: "var(--surface-muted)",
                            color: "var(--foreground)",
                          }}
                          className="inline-flex w-full items-center justify-center gap-1 rounded-xl py-2.5 text-xs font-bold transition-all hover:opacity-80"
                        >
                          <span>مشاهده پرونده و کلاس‌ها</span>
                          <ChevronLeft size={14} />
                        </Link>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* در صورت خالی بودن دیتابیس */
          <EmptyState
            icon={<UserRound size={32} />}
            title="هنوز مربی‌ای ثبت نشده است"
            description="با ثبت اولین مربی، می‌توانید کلاس‌ها و شاگردان را به ایشان اختصاص دهید."
            action={
              <Button href="/coaches/new" icon={<Plus size={16} />}>
                ثبت اولین مربی
              </Button>
            }
          />
        )}
      </div>
    </div>
  );
}
