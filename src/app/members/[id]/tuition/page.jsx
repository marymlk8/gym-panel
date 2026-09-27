"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import TuitionForm from "../components/TuitionForm";

export default function TuitionPage() {
  const params = useParams();
  const memberId = Number(params.id);

  const [memberName, setMemberName] = useState("");
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!memberId) {
      return;
    }

    async function fetchMember() {
      try {
        const res = await fetch(`/api/members/${memberId}`);
        const data = await res.json();
        if (res.ok) {
          setMemberName(`${data.firstname || ""} ${data.lastname || ""}`.trim());
          setEnrollments(data.enrollments || []);
        }
      } catch (err) {
        console.error("خطا در دریافت اطلاعات شاگرد:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchMember();
  }, [memberId]);

  if (!memberId) {
    return (
      <div className="p-6 max-w-2xl mx-auto bg-danger-50 text-danger-600 rounded">
        شناسه شاگرد نامعتبر است.
      </div>
    );
  }

  return (
    <div className="p-6 max-w-2xl mx-auto bg-neutral-100 rounded shadow-sm">
      <h1 className="text-2xl font-bold mb-4 text-neutral-800">
        ثبت شهریه برای شاگرد: {loading ? "در حال بارگذاری..." : memberName || "—"}
      </h1>
      <TuitionForm memberId={memberId} enrollments={enrollments} />
    </div>
  );
}
