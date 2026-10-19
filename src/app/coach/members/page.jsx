"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search, Users } from "lucide-react";
import { Alert, Button, Card, Input, SectionHeader, Select } from "@/components/ui";
import { Table, TableBody, TableCell, TableHead, TableRow } from "@/components/ui";

function MembersInner() {
  const params = useSearchParams();
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState(params.get("classId") || "");
  const [q, setQ] = useState("");
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load(nextClassId = classId, nextQ = q) {
    setLoading(true);
    setError("");
    try {
      const p = new URLSearchParams();
      if (nextClassId) p.set("classId", nextClassId);
      if (nextQ.trim()) p.set("q", nextQ.trim());
      const res = await fetch(`/api/coach/members?${p}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در دریافت شاگردها");
      setMembers(data.members || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
  (async () => {
    try {
      const res = await fetch("/api/coach", { cache: "no-store" });
      if (res.ok) setClasses((await res.json()).classes || []);

      await load();
    } catch {}
  })();

  // eslint-disable-next-line react-hooks/exhaustive-deps
}, []);

  return (
    <div dir="rtl" className="space-y-6">
      <SectionHeader eyebrow="MY MEMBERS" title="شاگردهای من" description="شاگردهایی که در کلاس‌های شما ثبت‌نام فعال دارند." />

      <Card>
        <form
          className="flex flex-col gap-4 md:flex-row md:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
        >
          <div className="flex-1">
            <label className="mb-2 block text-xs font-bold text-text">جستجو</label>
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="نام، نام خانوادگی یا شماره تماس" />
          </div>
          <div className="flex-1">
            <label className="mb-2 block text-xs font-bold text-text">کلاس</label>
            <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
              <option value="">همه کلاس‌ها</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </Select>
          </div>
          <Button type="submit" loading={loading}><Search size={17} /> نمایش</Button>
        </form>
      </Card>

      {error && <Alert variant="danger">{error}</Alert>}

      <Card>
        <SectionHeader eyebrow="RESULTS" title={`${members.length.toLocaleString("fa-IR")} شاگرد`} />
        {members.length === 0 ? (
          <div className="py-10 text-center text-sm font-bold text-text-muted">
            <Users className="mx-auto mb-3" size={24} />
            {loading ? "در حال بارگذاری..." : "شاگردی برای نمایش وجود ندارد."}
          </div>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableCell header>شاگرد</TableCell>
                <TableCell header>تماس</TableCell>
                <TableCell header>کلاس‌ها</TableCell>
                <TableCell header>محدودیت جسمی</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {members.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="font-extrabold"><Link href={`/coach/members/${m.id}`} className="hover:underline">{m.firstname} {m.lastname}</Link></TableCell>
                  <TableCell dir="ltr">{m.phone}</TableCell>
                  <TableCell>{m.classes.map((c) => c.title).join("، ")}</TableCell>
                  <TableCell>{m.physicalLimitations || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}

export default function CoachMembersPage() {
  return (
    <Suspense fallback={null}>
      <MembersInner />
    </Suspense>
  );
}
