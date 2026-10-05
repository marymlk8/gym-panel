"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signIn, signOut, useSession } from "next-auth/react";
import SearchFormHeader from "@/app/members/search/SearchFormHeader";
import {
  LayoutDashboard,
  Users,
  Dumbbell,
  WalletCards,
  BarChart3,
  ClipboardCheck,
  CalendarDays,
  Settings,
  LogIn,
  LogOut,
  UserRound,
  Menu,
  X,
  ChevronLeft,
  UserPlus,
} from "lucide-react";

const menuGroups = [
  {
    title: "اصلی",
    items: [{ href: "/", label: "داشبورد", icon: LayoutDashboard, roles: ["ADMIN", "RECEPTION"] }],
  },
  {
    title: "مدیریت باشگاه",
    items: [
      { href: "/members", label: "اعضا", icon: Users, roles: ["ADMIN", "RECEPTION"] },
      { href: "/classes", label: "کلاس‌ها", icon: Dumbbell, roles: ["ADMIN", "RECEPTION"] },
    ],
  },
  {
    title: "دسترسی سریع",
    items: [{ href: "/members/new", label: "ثبت عضو جدید", icon: UserPlus, roles: ["ADMIN", "RECEPTION"] }],
  },
  {
    title: "مالی",
    items: [
      { href: "/payments", label: "شهریه و پرداخت‌ها", icon: WalletCards, roles: ["ADMIN", "RECEPTION"] },
      { href: "/reports/payments", label: "گزارش مالی", icon: BarChart3, roles: ["ADMIN"] },
    ],
  },
  {
    title: "باشگاه",
    items: [
      { href: "/attendances", label: "حضور و غیاب", icon: ClipboardCheck, roles: ["ADMIN", "RECEPTION"] },
      { href: "/schedules", label: "برنامه کلاس‌ها", icon: CalendarDays, roles: ["ADMIN", "RECEPTION"] },
    ],
  },
  {
    title: "سیستم",
    items: [{ href: "/settings", label: "تنظیمات", icon: Settings, roles: ["ADMIN"] }],
  },
];

const roleLabels = { ADMIN: "مدیر", RECEPTION: "منشی", COACH: "مربی" };

export default function Header() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { data: session, status } = useSession();

  const isLoggedIn = status === "authenticated";
  const user = session?.user;
  const role = user?.role;
  const roleLabel = roleLabels[role] || "کاربر";

  function isActive(href) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  async function handleLogout() {
    await signOut({ callbackUrl: "/login" });
  }

  function handleLogin() {
    signIn("credentials", { callbackUrl: "/" });
  }

  const visibleGroups = menuGroups
    .map((group) => ({ ...group, items: group.items.filter((item) => isLoggedIn && item.roles?.includes(role)) }))
    .filter((group) => group.items.length > 0);

  return (
    <header
      dir="rtl"
      className="sticky top-0 z-30 border-b border-[var(--border-soft)] bg-[var(--surface)]/90 backdrop-blur-xl transition-colors"
    >
      <div className="mx-auto flex min-h-[68px] items-center gap-4 px-4 sm:px-6 lg:px-8">
        <div className="min-w-0 shrink-0">
          <PageTitle pathname={pathname} />
        </div>

        <div className="hidden flex-1 justify-center md:flex">
          <div className="w-full max-w-xl">
            {role !== "COACH" && <SearchFormHeader />}
          </div>
        </div>

        <div className="mr-auto flex shrink-0 items-center gap-2">
          {isLoggedIn && user && (
            <div className="hidden items-center gap-2.5 sm:flex">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                <UserRound size={18} strokeWidth={2} />
              </div>
              <div className="text-right leading-none">
                <div className="max-w-[120px] truncate text-xs font-extrabold text-[var(--foreground)]">
                  {user.username || "کاربر"}
                </div>
                <span className="mt-1 inline-flex rounded-md bg-[var(--primary-soft)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--primary)]">
                  {roleLabel}
                </span>
              </div>
            </div>
          )}

          {status !== "loading" && (
            <>
              {isLoggedIn ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  title="خروج"
                  aria-label="خروج"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] text-[var(--text-muted)] transition-all duration-200 hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-500"
                >
                  <LogOut size={18} strokeWidth={2} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleLogin}
                  title="ورود"
                  aria-label="ورود"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--primary-border)] bg-[var(--primary-soft)] text-[var(--primary)] transition-all duration-200 hover:bg-[var(--primary-soft-hover)]"
                >
                  <LogIn size={18} strokeWidth={2} />
                </button>
              )}
            </>
          )}

          {isLoggedIn && (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? "بستن منو" : "باز کردن منو"}
              aria-expanded={open}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] text-[var(--text-secondary)] transition-all duration-200 hover:border-[var(--primary-border)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary)] lg:hidden"
            >
              {open ? <X size={20} strokeWidth={2} /> : <Menu size={20} strokeWidth={2} />}
            </button>
          )}
        </div>
      </div>

      {/* نوار کاربری موبایل */}
      {isLoggedIn && user && (
        <div className="border-t border-[var(--border-soft)] bg-[var(--surface-muted)]/70 px-4 py-3 sm:hidden">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft-hover)] text-[var(--primary)]">
              <UserRound size={19} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-extrabold text-[var(--foreground)]">
                {user.username || "کاربر"}
              </div>
              <span className="mt-1 inline-flex rounded-md bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--primary)]">
                {roleLabel}
              </span>
            </div>
          </div>
          {role !== "COACH" && (
            <div className="mt-3">
              <SearchFormHeader />
            </div>
          )}
        </div>
      )}

      {/* منوی بازشونده موبایل */}
      {open && isLoggedIn && (
        <div className="border-t border-[var(--border-soft)] bg-[var(--surface)] px-4 py-4 shadow-lg lg:hidden">
          <nav aria-label="منوی موبایل" className="space-y-6">
            {visibleGroups.map((group) => (
              <div key={group.title}>
                <p className="mb-2 px-2 text-[11px] font-extrabold tracking-wide text-[var(--text-muted)]">
                  {group.title}
                </p>
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className={`group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-bold transition-all ${
                          active
                            ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                            : "text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                        }`}
                      >
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-all ${
                            active
                              ? "bg-[var(--primary)] text-white shadow-sm"
                              : "bg-[var(--surface-muted)] text-[var(--text-muted)] group-hover:bg-[var(--surface)] group-hover:text-[var(--primary)]"
                          }`}
                        >
                          <Icon size={18} strokeWidth={2} />
                        </span>
                        <span className="flex-1">{item.label}</span>
                        {active && <ChevronLeft size={16} className="text-[var(--primary)]" />}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}

function PageTitle({ pathname }) {
  const titles = [
    { href: "/members/new", label: "ثبت شاگرد جدید", icon: UserPlus },
    { href: "/members", label: "شاگردها", icon: Users },
    { href: "/classes", label: "مدیریت کلاس‌ها", icon: Dumbbell },
    { href: "/payments", label: "شهریه و پرداخت‌ها", icon: WalletCards },
    { href: "/reports/payments", label: "گزارش مالی", icon: BarChart3 },
    { href: "/attendances", label: "حضور و غیاب", icon: ClipboardCheck },
    { href: "/schedules", label: "برنامه کلاس‌ها", icon: CalendarDays },
    { href: "/settings", label: "تنظیمات", icon: Settings },
  ];

  const current = titles.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
  const Icon = current?.icon || LayoutDashboard;

  return (
    <div className="flex items-center gap-2.5">
      <div className="hidden h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] sm:flex">
        <Icon size={18} strokeWidth={2} />
      </div>
      <div>
        <p className="text-sm font-extrabold text-[var(--foreground)] sm:text-base">
          {current?.label || "داشبورد"}
        </p>
      </div>
    </div>
  );
}
