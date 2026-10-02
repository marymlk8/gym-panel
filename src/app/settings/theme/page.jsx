import ThemeSettingsCard from "@/components/ThemeSettingsCard";

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="t-page-title">تنظیمات سیستم</h1>
        <p className="t-caption mt-1">مدیریت بخش‌های بصری و سیستم باشگاه</p>
      </div>

      {/* بخش تم باشگاه */}
      <ThemeSettingsCard />

      {/* بقیه تنظیماتت در اینجا... */}
    </div>
  );
}
