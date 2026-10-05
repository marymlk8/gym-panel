"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Dumbbell, UserPlus, X } from "lucide-react";
import { findActiveItem, menuFor } from "@/lib/navigation";
import { navIcon } from "@/components/navIcons";

// Header با این رویداد منو را در موبایل باز/بسته می‌کند
export const SIDEBAR_TOGGLE_EVENT = "gym:toggle-sidebar";

// گروه‌های کم‌استفاده به‌صورت پیش‌فرض بسته‌اند (مگر صفحه‌ی جاری داخلشان باشد)
const COLLAPSED_BY_DEFAULT = ["گزارش‌ها", "سیستم"];

export default function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const role = session?.user?.role;
  const isCoach = role === "COACH";

  const groups = useMemo(() => menuFor(role), [role]);
  const active = useMemo(() => findActiveItem(pathname, groups), [pathname, groups]);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => new Set(COLLAPSED_BY_DEFAULT));

  // گروهِ صفحه‌ی جاری همیشه باز است
  useEffect(() => {
    if (!active?.group) return;
    setCollapsed((cur) => {
      if (!cur.has(active.group)) return cur;
      const next = new Set(cur);
      next.delete(active.group);
      return next;
    });
  }, [active?.group]);

  // باز/بسته کردن از دکمه‌ی Header + Escape
  useEffect(() => {
    const toggle = () => setMobileOpen((v) => !v);
    const onKey = (e) => e.key === "Escape" && setMobileOpen(false);
    window.addEventListener(SIDEBAR_TOGGLE_EVENT, toggle);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(SIDEBAR_TOGGLE_EVENT, toggle);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  function toggleGroup(title) {
    setCollapsed((cur) => {
      const next = new Set(cur);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });
  }

  const close = () => setMobileOpen(false);
  const home = isCoach ? "/coach" : "/";

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="بستن منو"
          onClick={close}
          className="fixed inset-0 z-[55] bg-black/40 backdrop-blur-[1px] lg:hidden"
        />
      )}

      <aside
        aria-label="منوی اصلی"
        className={`fixed bottom-0 right-0 top-0 z-[60] flex h-full w-64 flex-col border-l border-[var(--border-soft)] bg-[var(--surface)] transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "translate-x-full lg:translate-x-0"
        }`}
      >
        {/* برند */}
        <div className="flex h-[68px] shrink-0 items-center border-b border-[var(--border-soft)] px-5">
          <Link href={home} onClick={close} className="flex w-full min-w-0 items-center gap-3" aria-label="بازگشت به داشبورد">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-800)] text-white">
              <Dumbbell size={19} />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold text-[var(--foreground)]">پنل باشگاه</h1>
              <p className="mt-0.5 truncate text-[11px] font-medium text-[var(--text-muted)]">سامانه مدیریت باشگاه</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={close}
            aria-label="بستن منو"
            className="mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] lg:hidden"
          >
            <X size={19} />
          </button>
        </div>

        {/* ثبت سریع (جایگزین گروه «ثبت سریع») */}
        {role && !isCoach && (
          <div className="shrink-0 px-3 pt-3">
            <Link
              href="/members/new"
              onClick={close}
              className="flex items-center justify-center gap-2 rounded-xl bg-[var(--primary-800)] px-3 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-[var(--primary-900)]"
            >
              <UserPlus size={17} />
              ثبت شاگرد جدید
            </Link>
          </div>
        )}

        {/* منو */}
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <div className="space-y-1">
            {groups.map((group) => {
              const isSingle = group.items.length === 1 && group.title === "اصلی";
              const isOpen = isSingle || !collapsed.has(group.title);
              const hasActive = active?.group === group.title;

              return (
                <div key={group.title}>
                  {!isSingle && (
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.title)}
                      aria-expanded={isOpen}
                      className="mt-2 flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-[11px] font-extrabold text-[var(--text-muted)] transition-colors hover:text-[var(--foreground)]"
                    >
                      <span className="flex items-center gap-1.5">
                        {group.title}
                        {!isOpen && hasActive && <span className="h-1.5 w-1.5 rounded-full bg-[var(--primary-800)]" />}
                      </span>
                      <ChevronDown size={14} className={`transition-transform ${isOpen ? "" : "-rotate-90"}`} />
                    </button>
                  )}

                  {isOpen && (
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const Icon = navIcon(item.icon);
                        const isActive = active?.href === item.href;
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={close}
                            aria-current={isActive ? "page" : undefined}
                            className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-bold transition-colors ${
                              isActive
                                ? "bg-[var(--primary-50)] text-[var(--primary-900)]"
                                : "text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                            }`}
                          >
                            {isActive && (
                              <span className="absolute bottom-2 right-0 top-2 w-1 rounded-l-full bg-[var(--primary-800)]" />
                            )}
                            <Icon
                              size={18}
                              strokeWidth={isActive ? 2.3 : 1.9}
                              className={isActive ? "text-[var(--primary-800)]" : "text-[var(--text-muted)]"}
                            />
                            <span className="flex-1">{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>

        <div className="shrink-0 border-t border-[var(--border-soft)] px-5 py-3 text-[11px] font-medium text-[var(--text-muted)]">
          Gym Manager
        </div>
      </aside>
    </>
  );
}
