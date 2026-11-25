// src/lib/navigation.js
// تنها منبع منوی برنامه: هم Sidebar و هم عنوان صفحه در Header از همین‌جا می‌خوانند،
// تا لینک‌ها، نام‌ها و دسترسی‌ها دو جا جدا از هم تغییر نکنند.
//
//  • adminOnly: فقط ADMIN (همان صفحه‌هایی که proxy.js برای منشی redirect می‌کند).
//  • also: مسیرهای مشترکی که این آیتم را «فعال» نشان می‌دهند (مثل /workout-plans برای مربی).

export const staffMenu = [
  {
    title: "اصلی",
    items: [
      { href: "/", label: "داشبورد", icon: "LayoutDashboard" },
      { href: "/reports/club-stats", label: "آمار و عملکرد", icon: "Activity", adminOnly: true },
    ],
  },
  {
    title: "شاگردان و کلاس‌ها",
    items: [
      { href: "/members", label: "شاگردها", icon: "Users" },
      { href: "/classes", label: "کلاس‌ها", icon: "Dumbbell" },
      { href: "/schedules", label: "برنامه کلاس‌ها", icon: "CalendarDays" },
      { href: "/attendances", label: "حضور و غیاب", icon: "ClipboardCheck" },
      { href: "/assessments", label: "ارزیابی شاگردها", icon: "ClipboardList" },
      { href: "/body-measurements", label: "اندازه‌گیری بدن", icon: "Ruler" },
    ],
  },
  {
    title: "مربیان",
    items: [{ href: "/coaches", label: "مربی‌ها", icon: "UserRound" }],
  },
  {
    title: "برنامه‌ها",
    items: [
      { href: "/workout-plans", label: "برنامه‌های تمرینی", icon: "Dumbbell" },
      { href: "/exercises", label: "بانک حرکات", icon: "ListChecks" },
      { href: "/nutrition-plans", label: "برنامه‌های غذایی", icon: "Apple" },
      { href: "/nutrition-foods", label: "بانک غذا", icon: "Utensils" },
      { href: "/settings/food-requests", label: "درخواست‌های غذایی", icon: "UtensilsCrossed", adminOnly: true },
    ],
  },
  {
    title: "مالی",
    items: [
      { href: "/payments", label: "شهریه و پرداخت‌ها", icon: "WalletCards" },
      { href: "/payments/debtors", label: "بدهکاران و مهلت‌ها", icon: "ClipboardList" },
      { href: "/plan-sales", label: "فروش برنامه", icon: "ShoppingBag" },
      { href: "/finance/payouts", label: "تسویه با مربیان", icon: "Banknote", adminOnly: true },
      { href: "/finance/expenses", label: "هزینه‌های باشگاه", icon: "Receipt", adminOnly: true },
      { href: "/discount-codes", label: "کدهای تخفیف", icon: "Tag", adminOnly: true },
      { href: "/settings/club-share", label: "سهم باشگاه از شهریه", icon: "Percent", adminOnly: true },
    ],
  },
  {
    title: "گزارش‌ها",
    items: [
      { href: "/reports/payments", label: "گزارش پرداخت‌ها", icon: "BarChart3", adminOnly: true },
      { href: "/reports/finance", label: "گزارش مالی کلی", icon: "TrendingUp", adminOnly: true },
      { href: "/reports/discount-codes", label: "سابقه کدهای تخفیف", icon: "History", adminOnly: true },
    ],
  },
  {
    title: "سیستم",
    items: [
      { href: "/settings", label: "تنظیمات عمومی", icon: "Settings", adminOnly: true },
      { href: "/settings/coach-accounts", label: "حساب ورود مربی‌ها", icon: "KeyRound", adminOnly: true },
      { href: "/settings/device", label: "دستگاه پذیرش", icon: "Smartphone", adminOnly: true },
      { href: "/settings/theme", label: "ظاهر و تم", icon: "Palette", adminOnly: true },
    ],
  },
];

export const coachMenu = [
  {
    title: "اصلی",
    items: [{ href: "/coach", label: "داشبورد", icon: "LayoutDashboard" }],
  },
  {
    title: "شاگردان و کلاس‌ها",
    items: [
      { href: "/coach/members", label: "شاگردهای من", icon: "Users", also: ["/members"] },
      { href: "/coach/classes", label: "کلاس‌های من", icon: "Dumbbell" },
      { href: "/coach/schedule", label: "برنامه کلاس‌ها", icon: "CalendarDays" },
      { href: "/coach/attendance", label: "حضور و غیاب", icon: "ClipboardCheck" },
      { href: "/coach/assessments", label: "ارزیابی شاگردها", icon: "ClipboardList" },
      { href: "/coach/body-measurements", label: "اندازه‌گیری بدن", icon: "Ruler" },
    ],
  },
  {
    title: "برنامه‌ها",
    items: [
      { href: "/coach/workout-plans", label: "برنامه‌های تمرینی من", icon: "Dumbbell", also: ["/workout-plans"] },
      { href: "/nutrition-plans", label: "برنامه‌های غذایی من", icon: "Apple" },
      { href: "/coach/exercises", label: "بانک حرکات", icon: "ListChecks" },
      { href: "/coach/plan-purchases", label: "خرید برنامه‌ی شاگردان", icon: "Gift" },
    ],
  },
  {
    title: "مالی",
    items: [{ href: "/coach/finance", label: "مالی من", icon: "WalletCards" }],
  },
];

// صفحه‌هایی که در منو نیستند ولی عنوان درست می‌خواهند
const EXTRA_TITLES = [
  { href: "/members/new", label: "ثبت شاگرد جدید", group: "شاگردان و کلاس‌ها" },
  { href: "/members/search", label: "جستجوی شاگرد", group: "شاگردان و کلاس‌ها" },
  { href: "/coaches/new", label: "ثبت مربی جدید", group: "مربیان" },
  { href: "/classes/new", label: "ثبت کلاس جدید", group: "شاگردان و کلاس‌ها" },
  { href: "/workout-plans/new", label: "برنامه‌ی تمرینی جدید", group: "برنامه‌ها" },
  { href: "/nutrition-plans/new", label: "برنامه‌ی غذایی جدید", group: "برنامه‌ها" },
  { href: "/coach/body-measurements/new", label: "اندازه‌گیری جدید", group: "شاگردان و کلاس‌ها" },
  { href: "/body-measurements/new", label: "اندازه‌گیری جدید", group: "شاگردان و کلاس‌ها" },
];

export function menuFor(role) {
  if (role === "COACH") return coachMenu;
  return staffMenu
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.adminOnly || role === "ADMIN") }))
    .filter((g) => g.items.length > 0);
}

function matches(pathname, href) {
  if (href === "/" || href === "/coach") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** آیتم فعال = طولانی‌ترین مسیر منطبق (تا /settings و /settings/device هم‌زمان روشن نشوند) */
export function findActiveItem(pathname, groups) {
  let best = null;
  let bestLen = -1;
  for (const group of groups) {
    for (const item of group.items) {
      for (const href of [item.href, ...(item.also || [])]) {
        if (matches(pathname, href) && href.length > bestLen) {
          best = { ...item, group: group.title };
          bestLen = href.length;
        }
      }
    }
  }
  return best;
}

/** عنوان صفحه برای Header: اول صفحه‌های جزئی (مثل «ثبت شاگرد جدید»)، بعد منو */
export function findPageTitle(pathname, role) {
  const extra = EXTRA_TITLES.filter((e) => matches(pathname, e.href)).sort(
    (a, b) => b.href.length - a.href.length
  )[0];
  const menuItem = findActiveItem(pathname, menuFor(role));
  if (extra && (!menuItem || extra.href.length >= menuItem.href.length)) {
    return { label: extra.label, group: extra.group, icon: menuItem?.icon || "LayoutDashboard" };
  }
  if (menuItem) return { label: menuItem.label, group: menuItem.group, icon: menuItem.icon };
  return { label: "پنل باشگاه", group: null, icon: "LayoutDashboard" };
}
