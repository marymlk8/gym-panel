
"use client";

import { useSyncExternalStore } from "react";
import { Check, Palette } from "lucide-react";

const THEMES = [
  {
    id: "emerald",
    name: "زمردی کلاسیک",
    desc: "حس اصالت، تمرکز و اعتبار ورزشی",
    accent: "#047857",
    bg: "#f0fdf4",
    surface: "#ffffff",
    badge: "#10b981",
  },
  {
    id: "violet",
    name: "سایبر ویولت",
    desc: "مدرن، تکنولوژیک و ترند روز",
    accent: "#6d28d9",
    bg: "#f5f3ff",
    surface: "#ffffff",
    badge: "#8b5cf6",
  },
  {
    id: "berry",
    name: "رز بری (باشگاه بانوان)",
    desc: "پرانرژی، لطیف و ویژه باشگاه‌های بانوان",
    accent: "#db2777",
    bg: "#fdf2f8",
    surface: "#ffffff",
    badge: "#ec4899",
  },
  {
    id: "stealth",
    name: "کربن بلک اصلاح‌شده",
    desc: "دارک شیک، کنتراست بالا و بدون خستگی چشم",
    accent: "#38bdf8",
    bg: "#090d16",
    surface: "#0f172a",
    badge: "#0284c7",
  },
  {
    id: "volt",
    name: "سبز ولت (فسفری)",
    desc: "هیجان بالا و انرژی کراس‌فیت",
    accent: "#65a30c",
    bg: "#f7fee7",
    surface: "#ffffff",
    badge: "#84cc16",
  },
];

const DEFAULT_THEME = "emerald";

// باید دقیقاً همان کلیدی باشد که اسکریپت app/layout.js هنگام بارگذاری می‌خواند
const THEME_STORAGE_KEY = "gym-theme";


function getStoredTheme() {
  if (typeof window === "undefined") {
    return DEFAULT_THEME;
  }

  const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);

  if (THEMES.some((theme) => theme.id === savedTheme)) {
    return savedTheme;
  }

  return DEFAULT_THEME;
}

function subscribeToTheme(callback) {
  const handleStorage = (event) => {
    if (event.key === THEME_STORAGE_KEY) {
      callback();
    }
  };

  window.addEventListener("storage", handleStorage);

  return () => {
    window.removeEventListener("storage", handleStorage);
  };
}

function getServerTheme() {
  return DEFAULT_THEME;
}

export default function ThemeSettingsCard() {
  const activeTheme = useSyncExternalStore(
    subscribeToTheme,
    getStoredTheme,
    getServerTheme
  );

  const handleSelectTheme = (themeId) => {
    if (!THEMES.some((theme) => theme.id === themeId)) {
      return;
    }

    window.localStorage.setItem(THEME_STORAGE_KEY, themeId);
    document.documentElement.setAttribute("data-theme", themeId);

    // چون storage event در همان tab اجرا نمی‌شود،
    // یک event سفارشی برای آپدیت همین کامپوننت dispatch می‌کنیم.
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: THEME_STORAGE_KEY,
        newValue: themeId,
      })
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-sm">
      {/* هدر بخش انتخاب تم */}
      <div className="flex items-center justify-between pb-6 border-b border-slate-100">
        <div>
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <span>پالت رنگ و تم ظاهری پنل</span>
          </h3>

          <p className="text-sm text-slate-500 mt-1">
            رنگ هویت بصری باشگاه را مطابق سلیقه یا برند ورزشی خود انتخاب کنید.
          </p>
        </div>

        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
          <Palette className="w-5 h-5" />
        </div>
      </div>

      {/* گرید کارت‌های تم */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 mt-6">
        {THEMES.map((theme) => {
          const isSelected = activeTheme === theme.id;

          return (
            <button
              key={theme.id}
              onClick={() => handleSelectTheme(theme.id)}
              type="button"
              className={`relative text-right p-4 rounded-xl border-2 transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden ${
                isSelected
                  ? "border-emerald-600 bg-emerald-50/20 shadow-md ring-2 ring-emerald-500/20"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm"
              }`}
            >
              {/* نشانگر انتخاب */}
              {isSelected && (
                <div className="absolute top-3 left-3 w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-sm z-10">
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                </div>
              )}

              {/* پیش‌نمایش تم */}
              <div
                className="w-full h-16 rounded-lg p-2.5 flex items-center justify-between mb-4 border border-slate-200/60 shadow-inner"
                style={{ backgroundColor: theme.bg }}
              >
                <div
                  className="h-full px-3 rounded-md flex items-center shadow-xs text-xs font-semibold"
                  style={{
                    backgroundColor: theme.surface,
                    color:
                      theme.id === "stealth" ? "#f8fafc" : "#1e293b",
                  }}
                >
                  پیش‌نمایش
                </div>

                <div className="flex gap-1.5 items-center">
                  <span
                    className="w-4 h-4 rounded-full shadow-xs"
                    style={{ backgroundColor: theme.accent }}
                  />

                  <span
                    className="w-3 h-3 rounded-full opacity-80"
                    style={{ backgroundColor: theme.badge }}
                  />
                </div>
              </div>

              {/* عنوان و توضیحات */}
              <div>
                <div className="font-bold text-slate-800 text-sm sm:text-base flex items-center gap-2">
                  <span>{theme.name}</span>
                </div>

                <div className="text-xs text-slate-500 mt-1 line-clamp-1">
                  {theme.desc}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
