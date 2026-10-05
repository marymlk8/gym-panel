
"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Gift,
  LayoutDashboard,
  Users,
  Dumbbell,
  WalletCards,
  BarChart3,
  ClipboardCheck,
  CalendarDays,
  Settings,
  Smartphone,
  Palette,
  UtensilsCrossed,
  UserPlus,
  UserRoundPlus,
  UserRound,
  Ruler,
  Apple,
  ClipboardList,
  ListChecks,
  Tag,
  History,
  Percent,
  ShoppingBag,
  Banknote,
  Receipt,
  TrendingUp,
  X,
  Menu,
} from "lucide-react";

const menuGroups = [
  {
    title: "اصلی",
    items: [
      {
        href: "/",
        label: "داشبورد",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    title: "مدیریت باشگاه",
    items: [
      {
        href: "/members",
        label: "شاگردها",
        icon: Users,
      },
      {
        href: "/coaches",
        label: "مربی‌ها",
        icon: UserRound,
      },
      {
        href: "/classes",
        label: "کلاس‌ها",
        icon: Dumbbell,
      },
    ],
  },
  {
    title: "ثبت سریع",
    items: [
      {
        href: "/members/new",
        label: "ثبت شاگرد جدید",
        icon: UserPlus,
      },
      {
        href: "/coaches/new",
        label: "ثبت مربی جدید",
        icon: UserRoundPlus,
      },
      {
        href: "/classes/new",
        label: "ثبت کلاس جدید",
        icon: Dumbbell,
      },
    ],
  },
  {
    title: "برنامه و خدمات",
    items: [
      {
        href: "/schedules",
        label: "برنامه کلاس‌ها",
        icon: CalendarDays,
      },
      {
        href: "/attendances",
        label: "حضور و غیاب",
        icon: ClipboardCheck,
      },
      {
        href: "/assessments",
        label: "ارزیابی شاگردها",
        icon: ClipboardList,
      },
      {
        href: "/body-measurements",
        label: "اندازه‌گیری بدن",
        icon: Ruler,
      },
      {
        href: "/workout-plans",
        label: "برنامه‌های تمرینی",
        icon: Dumbbell,
      },
      {
        href: "/exercises",
        label: "بانک حرکات",
        icon: ListChecks,
      },
      {
        href: "/nutrition-plans",
        label: "برنامه‌های غذایی",
        icon: Apple,
      },
      {
        href: "/nutrition-foods",
        label: "بانک غذا",
        icon: Apple,
      },
    ],
  },
  {
    title: "مالی",
    items: [
      {
        href: "/payments",
        label: "شهریه و پرداخت‌ها",
        icon: WalletCards,
      },
      {
        href: "/plan-sales",
        label: "فروش برنامه",
        icon: ShoppingBag,
      },
      {
        href: "/reports/payments",
        label: "گزارش مالی",
        icon: BarChart3,
      },
      {
        href: "/finance/payouts",
        label: "تسویه با مربیان",
        icon: Banknote,
      },
      {
        href: "/finance/expenses",
        label: "هزینه‌های باشگاه",
        icon: Receipt,
      },
      {
        href: "/reports/finance",
        label: "گزارش مالی کلی",
        icon: TrendingUp,
      },
      {
        href: "/settings/club-share",
        label: "سهم باشگاه از شهریه",
        icon: Percent,
      },
      {
        href: "/discount-codes",
        label: "کدهای تخفیف",
        icon: Tag,
      },
      {
        href: "/reports/discount-codes",
        label: "سابقه کدهای تخفیف",
        icon: History,
      },
    ],
  },
  {
    title: "سیستم",
    items: [
      {
        href: "/settings",
        label: "تنظیمات عمومی",
        icon: Settings,
      },
      {
        href: "/settings/device",
        label: "مدیریت دستگاه‌ها",
        icon: Smartphone,
      },
      {
        href: "/settings/theme",
        label: "تنظیمات ظاهر و تم",
        icon: Palette,
      },
      {
        href: "/settings/food-requests",
        label: "درخواست‌های غذایی",
        icon: UtensilsCrossed,
      },
    ],
  },
];

const coachMenuGroups = [
  {
    title: "اصلی",
    items: [
      {
        href: "/coach",
        label: "داشبورد",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    title: "شاگردها و کلاس‌ها",
    items: [
      {
        href: "/coach/members",
        label: "شاگردهای من",
        icon: Users,
      },
      {
        href: "/coach/classes",
        label: "کلاس‌های من",
        icon: Dumbbell,
      },
      {
        href: "/coach/schedule",
        label: "برنامه کلاس‌ها",
        icon: CalendarDays,
      },
    ],
  },
  {
    title: "خدمات مربی",
    items: [
      {
        href: "/coach/attendance",
        label: "حضور و غیاب",
        icon: ClipboardCheck,
      },
      {
        href: "/coach/assessments",
        label: "ارزیابی شاگردها",
        icon: ClipboardList,
      },
      {
        href: "/coach/workout-plans",
        label: "برنامه‌های تمرینی من",
        icon: Dumbbell,
      },
      {
        href: "/nutrition-plans",
        label: "برنامه‌های غذایی من",
        icon: Apple,
      },
      {
        href: "/coach/plan-purchases",
        label: "خرید برنامه‌ی شاگردان",
        icon: Gift,
      },
      {
        href: "/coach/body-measurements",
        label: "اندازه‌گیری بدن",
        icon: Ruler,
      },
      {
        href: "/coach/exercises",
        label: "بانک حرکات",
        icon: ListChecks,
      },
    ],
  },
  {
    title: "مالی",
    items: [
      {
        href: "/coach/finance",
        label: "مالی من",
        icon: WalletCards,
      },
    ],
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();

  const [mobileOpen, setMobileOpen] = useState(false);

  const isCoach = session?.user?.role === "COACH";
  const visibleMenuGroups = isCoach ? coachMenuGroups : menuGroups;

  function isActive(href) {
    if (href === "/" || href === "/coach") {
      return pathname === href;
    }

    if (href === "/settings") {
      return pathname === "/settings";
    }

    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function closeMobileSidebar() {
    setMobileOpen(false);
  }

  return (
    <>
      {/* دکمه باز کردن منوی موبایل */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label="باز کردن منوی اصلی"
        aria-expanded={mobileOpen}
        className="fixed right-4 top-4 z-[60] flex h-10 w-10 items-center justify-center rounded-xl border border-border-soft bg-white text-foreground shadow-sm lg:hidden"
      >
        <Menu size={20} />
      </button>

      {/* بک‌دراپ موبایل */}
      {mobileOpen && (
        <button
          type="button"
          aria-label="بستن منو"
          onClick={closeMobileSidebar}
          className="fixed inset-0 z-[55] bg-black/30 backdrop-blur-[1px] lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed right-0 top-0 bottom-0 z-[60]
          flex h-full w-64 flex-col
          border-l border-border-soft bg-white
          transition-transform duration-300 ease-in-out
          lg:translate-x-0
          ${
            mobileOpen
              ? "translate-x-0"
              : "translate-x-full lg:translate-x-0"
          }
        `}
      >
        {/* Header */}
        <div className="flex h-[68px] shrink-0 items-center border-b border-border-soft px-5">
          <Link
            href={isCoach ? "/coach" : "/"}
            onClick={closeMobileSidebar}
            className="flex min-w-0 w-full items-center gap-3"
            aria-label="بازگشت به داشبورد"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-800 text-white">
              <Dumbbell size={19} />
            </span>

            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold text-foreground">
                پنل باشگاه
              </h1>

              <p className="mt-0.5 truncate text-[11px] font-medium text-text-muted">
                سامانه مدیریت باشگاه
              </p>
            </div>
          </Link>

          {/* دکمه بستن موبایل */}
          <button
            type="button"
            onClick={closeMobileSidebar}
            aria-label="بستن منوی اصلی"
            className="mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-text-muted hover:bg-surface-muted hover:text-foreground lg:hidden"
          >
            <X size={19} />
          </button>
        </div>

        {/* Navigation */}
        <nav
          className="flex-1 overflow-y-auto px-3 py-4"
          aria-label="منوی اصلی"
        >
          <div className="space-y-5">
            {visibleMenuGroups.map((group) => (
              <div key={group.title}>
                <p className="mb-1.5 px-3 text-[11px] font-bold text-text-muted">
                  {group.title}
                </p>

                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.href);

                    return (
                      <Link
                        key={item.href + item.label}
                        href={item.href}
                        onClick={closeMobileSidebar}
                        aria-current={active ? "page" : undefined}
                        className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-bold transition-colors ${
                          active
                            ? "bg-primary-50 text-primary-900"
                            : "text-text-secondary hover:bg-surface-muted hover:text-foreground"
                        }`}
                      >
                        {active && (
                          <span className="absolute right-0 top-2 bottom-2 w-1 rounded-l-full bg-primary-800" />
                        )}

                        <Icon
                          size={18}
                          strokeWidth={active ? 2.3 : 1.9}
                          className={
                            active
                              ? "text-primary-800"
                              : "text-text-muted"
                          }
                        />

                        <span className="flex-1">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </nav>

        {/* Footer */}
        <div className="shrink-0 border-t border-border-soft px-5 py-3 text-[11px] font-medium text-text-muted">
          Gym Manager
        </div>
      </aside>
    </>
  );
}
