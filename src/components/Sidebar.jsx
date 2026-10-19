"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Dumbbell, UserPlus, X } from "lucide-react";
import { findActiveItem, menuFor } from "@/lib/navigation";
import { NavIcon } from "@/components/navIcons";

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
          className="anim-fade fixed inset-0 z-[55] bg-black/40 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        aria-label="منوی اصلی"
        className={`glass fixed bottom-0 right-0 top-0 z-[60] flex h-full w-64 flex-col border-l shadow-[-12px_0_40px_-24px_rgb(0_0_0/.25)] transition-transform duration-500 [transition-timing-function:var(--ease-out)] lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "translate-x-full lg:translate-x-0"
        }`}
      >
        {/* برند */}
        <div className="flex h-[68px] shrink-0 items-center border-b border-[var(--glass-border)] px-5">
          <Link href={home} onClick={close} className="flex w-full min-w-0 items-center gap-3" aria-label="بازگشت به داشبورد">
            <span className="group relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[image:var(--grad-brand)] text-white shadow-[0_8px_20px_-8px_var(--primary)]">
              <span className="absolute inset-0 rounded-2xl bg-[var(--primary)]/40" style={{ animation: "ring-ping 2.8s ease-out infinite" }} />
              <Dumbbell size={19} className="relative transition-transform duration-500 group-hover:-rotate-45" />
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
              className="btn-shine btn-press flex items-center justify-center gap-2 rounded-2xl bg-[image:var(--grad-primary)] px-3 py-3 text-[13px] font-bold text-[var(--on-primary)] shadow-[0_10px_24px_-10px_var(--primary)]"
            >
              <UserPlus size={17} />
              ثبت شاگرد جدید
            </Link>
          </div>
        )}

        {/* منو */}
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <div className="stagger space-y-1">
            {groups.map((group) => {
              const isSingle = group.items.length === 1 && group.title === "اصلی";
              const hasActive = active?.group === group.title;
              const isOpen = isSingle || !collapsed.has(group.title) || hasActive;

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
                        {!isOpen && hasActive && <span className="h-1.5 w-1.5 rounded-full bg-[var(--primary)]" />}
                      </span>
                      <ChevronDown size={14} className={`transition-transform ${isOpen ? "" : "-rotate-90"}`} />
                    </button>
                  )}

                  {isOpen && (
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const isActive = active?.href === item.href;
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={close}
                            aria-current={isActive ? "page" : undefined}
                            className={`group/item relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[13px] font-bold transition-all duration-300 hover:-translate-x-0.5 ${
                              isActive
                                ? "bg-gradient-to-l from-[var(--primary-soft)] to-transparent text-[var(--primary)]"
                                : "text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                            }`}
                          >
                            {isActive && (
                              <span className="absolute bottom-2 right-0 top-2 w-1 rounded-l-full bg-[image:var(--grad-brand)] shadow-[0_0_12px_var(--primary)]" />
                            )}
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-all duration-300 group-hover/item:scale-110 ${
                                isActive
                                  ? "bg-[var(--primary)] text-[var(--on-primary)] shadow-[0_6px_14px_-6px_var(--primary)]"
                                  : "bg-[var(--surface-muted)] text-[var(--text-muted)] group-hover/item:text-[var(--primary)]"
                              }`}
                            >
                              <NavIcon name={item.icon} size={17} strokeWidth={isActive ? 2.3 : 1.9} />
                            </span>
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

        <div className="flex shrink-0 items-center gap-2 border-t border-[var(--glass-border)] px-5 py-3 text-[11px] font-medium text-[var(--text-muted)]">
          <span className="relative flex h-2 w-2">
            <span className="absolute inset-0 rounded-full bg-emerald-500" style={{ animation: "ring-ping 2s ease-out infinite" }} />
            <span className="relative h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          Gym Manager
        </div>
      </aside>
    </>
  );
}
