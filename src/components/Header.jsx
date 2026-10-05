"use client";

import { usePathname } from "next/navigation";
import { signIn, signOut, useSession } from "next-auth/react";
import { LogIn, LogOut, Menu } from "lucide-react";
import SearchFormHeader from "@/app/members/search/SearchFormHeader";
import { findPageTitle } from "@/lib/navigation";
import { navIcon } from "@/components/navIcons";
import { SIDEBAR_TOGGLE_EVENT } from "@/components/Sidebar";

const roleLabels = { ADMIN: "مدیر", RECEPTION: "منشی", COACH: "مربی" };

export default function Header() {
  const pathname = usePathname();
  const { data: session, status } = useSession();

  const isLoggedIn = status === "authenticated";
  const user = session?.user;
  const role = user?.role;
  const roleLabel = roleLabels[role] || "کاربر";
  const initial = (user?.username || "ک").trim().charAt(0).toUpperCase();

  const title = findPageTitle(pathname, role);
  const Icon = navIcon(title.icon);

  const logout = () => signOut({ callbackUrl: "/login" });
  const login = () => signIn("credentials", { callbackUrl: "/" });
  const toggleSidebar = () => window.dispatchEvent(new Event(SIDEBAR_TOGGLE_EVENT));

  return (
    <header
      dir="rtl"
      className="sticky top-0 z-30 border-b border-[var(--border-soft)] bg-[var(--surface)]/90 backdrop-blur-xl transition-colors"
    >
      <div className="mx-auto flex min-h-[68px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        {/* دکمه‌ی منو (فقط موبایل/تبلت) */}
        {isLoggedIn && (
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="باز کردن منو"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] text-[var(--text-secondary)] transition-colors hover:border-[var(--primary-border)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary)] lg:hidden"
          >
            <Menu size={20} strokeWidth={2} />
          </button>
        )}

        {/* عنوان صفحه + گروه */}
        <div className="flex min-w-0 shrink-0 items-center gap-2.5">
          <div className="hidden h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] sm:flex">
            <Icon size={18} strokeWidth={2} />
          </div>
          <div className="min-w-0 leading-tight">
            {title.group && (
              <p className="hidden truncate text-[11px] font-bold text-[var(--text-muted)] sm:block">{title.group}</p>
            )}
            <p className="truncate text-sm font-extrabold text-[var(--foreground)] sm:text-base">{title.label}</p>
          </div>
        </div>

        {/* جستجو */}
        <div className="hidden flex-1 justify-center md:flex">
          <div className="w-full max-w-xl">{isLoggedIn && role !== "COACH" && <SearchFormHeader />}</div>
        </div>

        {/* کاربر و خروج */}
        <div className="mr-auto flex shrink-0 items-center gap-2.5">
          {isLoggedIn && user && (
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-800)] text-sm font-extrabold text-white">
                {initial}
              </div>
              <div className="hidden text-right leading-none sm:block">
                <div className="max-w-[120px] truncate text-xs font-extrabold text-[var(--foreground)]">
                  {user.username || "کاربر"}
                </div>
                <span className="mt-1 inline-flex rounded-md bg-[var(--primary-soft)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--primary)]">
                  {roleLabel}
                </span>
              </div>
            </div>
          )}

          {status !== "loading" &&
            (isLoggedIn ? (
              <button
                type="button"
                onClick={logout}
                title="خروج"
                aria-label="خروج"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] text-[var(--text-muted)] transition-all duration-200 hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-500"
              >
                <LogOut size={18} strokeWidth={2} />
              </button>
            ) : (
              <button
                type="button"
                onClick={login}
                title="ورود"
                aria-label="ورود"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--primary-border)] bg-[var(--primary-soft)] text-[var(--primary)] transition-all duration-200 hover:bg-[var(--primary-soft-hover)]"
              >
                <LogIn size={18} strokeWidth={2} />
              </button>
            ))}
        </div>
      </div>

      {/* جستجوی موبایل */}
      {isLoggedIn && role !== "COACH" && (
        <div className="border-t border-[var(--border-soft)] bg-[var(--surface-muted)]/70 px-4 py-3 md:hidden">
          <SearchFormHeader />
        </div>
      )}
    </header>
  );
}
