import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui";

// لینک بازگشت یکسان در همه‌ی زیرصفحه‌های تنظیمات
export default function BackToSettings() {
  return (
    <Button href="/settings" variant="ghost">
      <ArrowRight size={16} /> بازگشت به تنظیمات
    </Button>
  );
}
