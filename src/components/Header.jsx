"use client";

import { usePathname } from "next/navigation";
import { signIn, signOut, useSession } from "next-auth/react";
import { LogIn, LogOut, Menu } from "lucide-react";
import SearchFormHeader from "@/app/members/search/SearchFormHeader";
import { findPageTitle } from "@/lib/navigation";
import { NavIcon } from "@/components/navIcons";
import { SIDEBAR_TOGGLE_EVENT } from "@/components/Sidebar";
import HeaderThemePicker from "@/components/HeaderThemePicker";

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
  const logout = () => signOut({ callbackUrl: "/login" });
  const login = () => signIn("credentials", { callbackUrl: "/" });
  const toggleSidebar = () => window.dispatchEvent(new Event(SIDEBAR_TOGGLE_EVENT));

  return (
    <header
      dir="rtl"
      className="glass sticky top-0 z-30 border-b transition-colors"
    >
      <div className="mx-auto flex min-h-[68px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        {/* دکمه‌ی منو (فقط موبایل/تبلت) */}
        {isLoggedIn && (
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="باز کردن منو"
            className="ui-btn flex h-10 w-10 shrink-0 items-center justify-center lg:hidden"
          >
            <Menu size={20} strokeWidth={2} />
          </button>
        )}

        {/* عنوان صفحه + گروه */}
        <div className="flex min-w-0 shrink-0 items-center gap-2.5">
          <div className="hidden h-10 w-10 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)] sm:flex">
            <NavIcon name={title.icon} size={18} strokeWidth={2} />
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
          <HeaderThemePicker />

          {isLoggedIn && user && (
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[image:var(--grad-brand)] text-sm font-extrabold text-white shadow-[0_8px_18px_-8px_var(--primary)] ring-2 ring-[var(--surface)]">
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
                className="ui-btn flex h-10 w-10 items-center justify-center"
              >
                <LogOut size={18} strokeWidth={2} />
              </button>
            ) : (
              <button
                type="button"
                onClick={login}
                title="ورود"
                aria-label="ورود"
                className="ui-btn ui-btn-soft flex h-10 w-10 items-center justify-center"
              >
                <LogIn size={18} strokeWidth={2} />
              </button>
            ))}
        </div>
      </div>

      {/* جستجوی موبایل */}
      {isLoggedIn && role !== "COACH" && (
        <div className="border-t border-[var(--glass-border)] px-4 py-3 md:hidden">
          <SearchFormHeader />
        </div>
      )}
    </header>
  );
}
