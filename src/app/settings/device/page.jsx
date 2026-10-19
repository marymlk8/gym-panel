"use client";

import { useState } from "react";
import { Smartphone } from "lucide-react";
import { Alert, Button, Card, PageHeader } from "@/components/ui";
import BackToSettings from "@/components/settings/BackToSettings";

const ERROR_MESSAGES = {
  UNAUTHORIZED: "ابتدا باید وارد حساب مدیر شوید.",
  FORBIDDEN: "فقط مدیر اجازه ثبت دستگاه را دارد.",
  RECEPTION_USER_NOT_FOUND: "حساب پذیرش پیدا نشد.",
};

export default function DeviceRegistrationPage() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function registerDevice() {
    setLoading(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/auth/register-device", { method: "POST" });
      const data = await response.json();

      if (!response.ok) {
        setError(ERROR_MESSAGES[data.error] || "ثبت دستگاه انجام نشد.");
        return;
      }
      setMessage(data.message);
    } catch (err) {
      console.error(err);
      setError("ارتباط با سرور برقرار نشد.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div dir="rtl" className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        back={<BackToSettings />}
        title="دستگاه پذیرش"
        description="با ثبت این دستگاه، حساب پذیرش فقط از همین مرورگر می‌تواند وارد سیستم شود."
      />

      <Card className="space-y-5">
        <Alert variant="warning">
          این عملیات را فقط روی دستگاهی انجام دهید که قرار است دستگاه مجاز پذیرش باشد.
        </Alert>

        <Button onClick={registerDevice} loading={loading} icon={<Smartphone size={17} />} className="w-full">
          ثبت این دستگاه برای پذیرش
        </Button>

        {message && <Alert variant="success">{message}</Alert>}
        {error && <Alert variant="danger">{error}</Alert>}
      </Card>
    </div>
  );
}
