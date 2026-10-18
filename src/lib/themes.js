// منبع واحد تم‌ها — هم پالت هدر و هم صفحه‌ی تنظیمات از اینجا می‌خوانند.
// رنگ‌های واقعی در app/globals.css تعریف شده‌اند؛ اینجا فقط برای پیش‌نمایش است.
export const THEME_STORAGE_KEY = "gym-theme"; // باید با اسکریپت app/layout.js یکی باشد
export const DEFAULT_THEME = "emerald";

export const THEMES = [
  { id: "emerald", name: "زمردی کلاسیک", desc: "حس اصالت، تمرکز و اعتبار ورزشی", accent: "#2f6e5b", badge: "#b99a5b", bg: "#f4f1ea", surface: "#ffffff" },
  { id: "violet", name: "ویولت ملایم", desc: "مدرن، تکنولوژیک و آرام", accent: "#5d5eae", badge: "#a07cc0", bg: "#f5f6fa", surface: "#ffffff" },
  { id: "berry", name: "رز خاکستری", desc: "لطیف و گرم؛ ویژه باشگاه‌های بانوان", accent: "#b64670", badge: "#d27a6c", bg: "#fcf5f6", surface: "#ffffff" },
  { id: "volt", name: "سبز طبیعی", desc: "پرانرژی ولی آرام برای چشم", accent: "#3b7549", badge: "#93a73f", bg: "#f4f7f3", surface: "#ffffff" },
  { id: "stealth", name: "کربن تیره", desc: "دارک نرم، بدون خستگی چشم", accent: "#5eb0dd", badge: "#d9a441", bg: "#0e1219", surface: "#151b26" },
];

export function applyTheme(id) {
  if (!THEMES.some((t) => t.id === id)) return;
  window.localStorage.setItem(THEME_STORAGE_KEY, id);
  document.documentElement.setAttribute("data-theme", id);
  // storage event در همان تب اجرا نمی‌شود؛ برای همگام‌سازی کامپوننت‌ها دستی می‌فرستیم
  window.dispatchEvent(new StorageEvent("storage", { key: THEME_STORAGE_KEY, newValue: id }));
}

export function getStoredTheme() {
  if (typeof window === "undefined") return DEFAULT_THEME;
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  return THEMES.some((t) => t.id === saved) ? saved : DEFAULT_THEME;
}

export function subscribeToTheme(cb) {
  const on = (e) => e.key === THEME_STORAGE_KEY && cb();
  window.addEventListener("storage", on);
  return () => window.removeEventListener("storage", on);
}
