"use client";

import { useSession } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
LayoutDashboard,
Users,
Dumbbell,
WalletCards,
BarChart3,
ClipboardCheck,
CalendarDays,
Settings,
ChevronLeft,
UserPlus,
UserRoundPlus,
UserRound,
Ruler,
Apple,
ClipboardList,
ListChecks,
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
href: "/reports/payments",
label: "گزارش مالی",
icon: BarChart3,
},
],
},

{
title: "سیستم",
items: [
{
href: "/settings",
label: "تنظیمات",
icon: Settings,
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
href: "/members",
label: "شاگردها",
icon: Users,
},
{
href: "/classes",
label: "کلاس‌های من",
icon: Dumbbell,
},
{
href: "/schedules",
label: "برنامه کلاس‌ها",
icon: CalendarDays,
},
],
},

{
title: "خدمات مربی",
items: [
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
href: "/coach/workout-plans",
label: "برنامه‌های تمرینی من",
icon: Dumbbell,
},
{
href: "/exercises",
label: "بانک حرکات",
icon: ListChecks,
},
{
href: "/coach/nutrition-plans",
label: "برنامه‌های غذایی من",
icon: Apple,
},
{
href: "/nutrition-foods",
label: "بانک غذا",
icon: Apple,
},
],
},
];

export default function Sidebar() {
const pathname = usePathname();
const { data: session } = useSession();

const isCoach = session?.user?.role === "COACH";

const visibleMenuGroups = isCoach ? coachMenuGroups : menuGroups;

function isActive(href) {
if (href === "/" || href === "/coach") {
return pathname === href;
}


return pathname === href || pathname.startsWith(`${href}/`);


}

return ( <aside
   dir="rtl"
   className="fixed right-0 top-0 bottom-0 z-40 hidden w-72 flex-col border-l border-[var(--border)] bg-[var(--surface)] lg:flex"
 >
{/* Header */} <div className="flex h-[72px] shrink-0 items-center border-b border-[var(--border-soft)] px-5">
<Link
href={isCoach ? "/coach" : "/"}
className="group flex w-full items-center gap-3 rounded-2xl"
aria-label="بازگشت به داشبورد"
> <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[var(--primary)] text-white shadow-sm transition-transform group-hover:scale-105"> <Dumbbell size={20} /> </span>


      <div className="min-w-0">
        <h1 className="truncate text-sm font-black text-[var(--foreground)]">
          پنل باشگاه
        </h1>

        <p className="mt-0.5 truncate text-[10px] font-bold text-[var(--text-muted)]">
          سامانه مدیریت باشگاه
        </p>
      </div>
    </Link>
  </div>

  {/* Navigation */}
  <nav
    className="flex-1 overflow-y-auto px-4 py-5"
    aria-label="منوی اصلی"
  >
    <div className="space-y-6">
      {visibleMenuGroups.map((group) => (
        <div key={group.title}>
          <p className="mb-2 px-3 text-[10px] font-black tracking-wide text-[var(--text-muted)]">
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
                  aria-current={active ? "page" : undefined}
                  className={`group flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-bold transition-all duration-200 ${
                    active
                      ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-all ${
                      active
                        ? "bg-[var(--primary)] text-white shadow-sm"
                        : "bg-[var(--surface-muted)] text-[var(--text-muted)] group-hover:bg-white group-hover:text-[var(--primary)]"
                    }`}
                  >
                    <Icon size={18} strokeWidth={2} />
                  </span>

                  <span className="flex-1">
                    {item.label}
                  </span>

                  {active && (
                    <ChevronLeft
                      size={16}
                      className="text-[var(--primary)]"
                    />
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  </nav>

  {/* Footer */}
  <div className="shrink-0 border-t border-[var(--border-soft)] p-4">
    <div className="rounded-2xl bg-[var(--surface-muted)] px-4 py-3">
      <p className="text-[10px] font-bold text-[var(--text-muted)]">
        نسخه سامانه
      </p>

      <p className="mt-1 text-xs font-black text-[var(--text-secondary)]">
        Gym Manager
      </p>
    </div>
  </div>
</aside>


);
}
