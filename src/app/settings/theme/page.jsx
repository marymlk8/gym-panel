import ThemeSettingsCard from "@/components/ThemeSettingsCard";
import BackToSettings from "@/components/settings/BackToSettings";
import { PageHeader } from "@/components/ui";

export default function ThemeSettingsPage() {
  return (
    <div dir="rtl" className="space-y-6">
      <PageHeader
        back={<BackToSettings />}
        title="ظاهر و تم"
        description="رنگ‌بندی و حالت روشن/تیره‌ی پنل باشگاه."
      />
      <ThemeSettingsCard />
    </div>
  );
}
