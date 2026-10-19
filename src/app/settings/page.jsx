"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Apple,
  ChevronLeft,
  KeyRound,
  Palette,
  Percent,
  ShieldCheck,
  ShieldAlert,
  Smartphone,
} from "lucide-react";
import { Alert, Badge, Card, PageHeader, SectionHeader } from "@/components/ui";
import { Table, TableBody, TableCell, TableHead, TableRow } from "@/components/ui";

// هر تنظیم فقط یک‌بار و در دسته‌ی خودش آمده است
const GROUPS = [
  {
    title: "حساب‌ها و دسترسی",
    items: [
      {
        href: "/settings/coach-accounts",
        icon: KeyRound,
        title: "حساب ورود مربی‌ها",
        description: "نام کاربری و رمز مربی‌ها را تعریف یا تغییر دهید و ببینید کدام مربی هنوز حساب فعال ندارد.",
      },
      {
        href: "/settings/device",
        icon: Smartphone,
        title: "دستگاه پذیرش",
        description: "حساب پذیرش را فقط برای یک دستگاه مشخص قفل کنید.",
      },
    ],
  },
  {
    title: "مالی",
    items: [
      {
        href: "/settings/club-share",
        icon: Percent,
        title: "سهم باشگاه از شهریه",
        description: "درصد یا مبلغ ثابت سهم باشگاه از شهریه‌ی کلاس و برنامه‌ها؛ باقی‌مانده سهم مربی است.",
      },
    ],
  },
  {
    title: "محتوا",
    items: [
      {
        href: "/settings/food-requests",
        icon: Apple,
        title: "درخواست‌های غذایی",
        description: "موادی که مربیان اضافه کرده‌اند؛ تأیید کنید تا وارد بانک سراسری غذا شوند.",
      },
    ],
  },
  {
    title: "ظاهر",
    items: [
      {
        href: "/settings/theme",
        icon: Palette,
        title: "ظاهر و تم",
        description: "رنگ‌بندی و حالت روشن/تیره‌ی پنل.",
      },
    ],
  },
];

const ROLE_LABELS = { ADMIN: "مدیر", RECEPTION: "منشی", COACH: "مربی" };
const ROLE_VARIANTS = { ADMIN: "premium", RECEPTION: "brand", COACH: "neutral" };

function SettingLink({ href, icon: Icon, title, description }) {
  return (
    <Link
      href={href}
      className="group flex items-start gap-3.5 rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)] p-4 transition-all hover:border-[var(--primary-800)] hover:shadow-sm"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--surface-muted)] text-[var(--primary-800)]">
        <Icon size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-extrabold text-[var(--foreground)]">{title}</span>
        <span className="mt-1 block text-xs leading-6 text-[var(--text-muted)]">{description}</span>
      </span>
      <ChevronLeft size={16} className="mt-1 shrink-0 text-[var(--text-muted)] transition-transform group-hover:-translate-x-0.5" />
    </Link>
  );
}

export default function SettingsPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!Array.isArray(d.users)) throw new Error(d.error || "خطا در دریافت حساب‌ها.");
        setUsers(d.users);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div dir="rtl" className="space-y-8">
      <PageHeader
        title="تنظیمات"
        description="همه‌ی تنظیمات سامانه، دسته‌بندی‌شده. تنظیمات حساس فقط از حساب مدیر انجام می‌شود."
      />

      {GROUPS.map((group) => (
        <section key={group.title}>
          <h2 className="mb-3 text-sm font-extrabold text-[var(--text-muted)]">{group.title}</h2>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {group.items.map((item) => (
              <SettingLink key={item.href} {...item} />
            ))}
          </div>
        </section>
      ))}

      <Card>
        <SectionHeader
          title="حساب‌های کاربری فعال"
          description="چه کسانی وارد سامانه می‌شوند و کدام حساب به دستگاه مشخصی قفل شده است."
        />
        {error && <Alert variant="danger">{error}</Alert>}
        {!error && (
          <Table>
            <TableHead>
              <TableRow>
                <TableCell header>نام کاربری</TableCell>
                <TableCell header>نقش</TableCell>
                <TableCell header>قفل دستگاه</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading && (
                <TableRow>
                  <TableCell className="py-6 text-center text-[var(--text-muted)]" colSpan={3}>
                    در حال دریافت...
                  </TableCell>
                </TableRow>
              )}
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-extrabold">{u.username}</TableCell>
                  <TableCell>
                    <Badge variant={ROLE_VARIANTS[u.role] || "neutral"}>{ROLE_LABELS[u.role] || u.role}</Badge>
                  </TableCell>
                  <TableCell>
                    {u.deviceRegistered ? (
                      <Badge variant="success">
                        <ShieldCheck size={13} /> قفل شده
                      </Badge>
                    ) : (
                      <Badge variant="neutral">
                        <ShieldAlert size={13} /> بدون قفل
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
