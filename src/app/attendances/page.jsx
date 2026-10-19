"use client";
import { useCallback, useEffect, useState } from "react";
import moment from "moment-jalaali";
import { Check, Clock3, Users } from "lucide-react";
import { Badge, Alert, Button, Card, SectionHeader, Select, Input } from "@/components/ui";
import { Table, TableBody, TableCell, TableHead, TableRow } from "@/components/ui";

moment.loadPersian({ dialect: "persian-modern", usePersianDigits: false });
const statuses = [["PRESENT", "حاضر"], ["ABSENT", "غایب"], ["EXCUSED", "موجه"]];
const today = () => moment().format("jYYYY/jMM/jDD");

export default function AttendancesPage() {
  const [date, setDate] = useState(today()); const [classes, setClasses] = useState([]); const [classId, setClassId] = useState(""); const [data, setData] = useState(null); const [draft, setDraft] = useState({}); const [loading, setLoading] = useState(false); const [error, setError] = useState(""); const [message, setMessage] = useState("");
  const loadClasses = useCallback(async () => { await Promise.resolve(); const r = await fetch(`/api/attendances?date=${encodeURIComponent(date)}`, { cache: "no-store" }); const d = await r.json(); if (!r.ok) { const cr = await fetch("/api/coach", { cache: "no-store" }); const cd = await cr.json(); if (!cr.ok) throw new Error(d.error || "خطا"); setClasses((cd.classes || []).map((c) => ({ id: c.id, title: c.title, type: c.type, coach: cd.coach }))); return; } setClasses(d.classes || []); }, [date]);
  const load = useCallback(async () => { await Promise.resolve(); if (!classId) return; setLoading(true); setError(""); try { const r = await fetch(`/api/attendances?classId=${classId}&date=${encodeURIComponent(date)}`, { cache: "no-store" }); const d = await r.json(); if (!r.ok) throw new Error(d.error || "خطا"); setData(d); const next = {}; for (const m of d.members || []) for (const a of m.attendances || []) if (a.attendance) next[`${m.id}:${a.scheduleId}`] = a.attendance.status; setDraft(next); } catch (e) { setError(e.message); setData(null); } finally { setLoading(false); } }, [classId, date]);
  useEffect(() => { const timer = setTimeout(() => { loadClasses().catch((e) => setError(e.message)); }, 0); return () => clearTimeout(timer); }, [loadClasses]);
  useEffect(() => { const timer = setTimeout(() => { void load(); }, 0); return () => clearTimeout(timer); }, [load]);

  async function save() {
    if (!data) return;
    setLoading(true); setError(""); setMessage("");
    try {
      const records = [];
      for (const m of data.members || []) {
        for (const a of m.attendances || []) {
          const status = draft[`${m.id}:${a.scheduleId}`];
          if (!status) continue;
          records.push({
            memberId: m.id,
            ...(a.scheduleType === "MEMBER"
              ? { memberScheduleId: a.scheduleId }
              : { classScheduleId: a.scheduleId }),
            status,
          });
        }
      }
      const r = await fetch("/api/attendances", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ classId: Number(classId), date, records }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "ذخیره انجام نشد");
      setMessage("حضور و غیاب با موفقیت ذخیره شد.");
      await load();
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  }

  return <div dir="rtl" className="space-y-6"><SectionHeader eyebrow="ATTENDANCE" title="حضور و غیاب" description="ثبت حضور اعضای کلاس با همان کامپوننت‌ها و الگوی UI پنل باشگاه." />
    <Card><div className="grid gap-4 md:grid-cols-[1fr_1fr_auto]"><div><label className="mb-2 block text-xs font-bold text-text">تاریخ</label><Input dir="ltr" value={date} onChange={e=>setDate(e.target.value)} /></div><div><label className="mb-2 block text-xs font-bold text-text">کلاس</label><Select value={classId} onChange={e=>setClassId(e.target.value)}><option value="">انتخاب کلاس</option>{classes.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</Select></div><div className="flex items-end"><Button onClick={save} loading={loading} disabled={!data}><Check size={17}/> ذخیره</Button></div></div></Card>
    {error && <Alert variant="danger">{error}</Alert>}{message && <Alert variant="success">{message}</Alert>}
    {data && <Card><SectionHeader eyebrow={data.class?.type === "PRIVATE" ? "PRIVATE" : "GROUP"} title={data.class?.title || "کلاس"} description={`${data.members?.length || 0} شاگرد`} /><Table><TableHead><TableRow><TableCell header>شاگرد</TableCell><TableCell header>برنامه</TableCell><TableCell header>وضعیت</TableCell></TableRow></TableHead><TableBody>{(data.members||[]).flatMap(m=>(m.attendances||[]).map(a=><TableRow key={`${m.id}-${a.scheduleId}`}><TableCell><div className="font-extrabold text-text">{m.firstname} {m.lastname}</div><div className="mt-1 text-[11px] text-text-muted">{m.phone || "—"}</div></TableCell><TableCell><div className="flex items-center gap-2 text-text-secondary"><Clock3 size={15}/>{a.startTime} تا {a.endTime}</div></TableCell><TableCell><div className="flex flex-wrap gap-2">{statuses.map(([v,l])=><button key={v} type="button" onClick={()=>setDraft(x=>({...x,[`${m.id}:${a.scheduleId}`]:v}))} className={`rounded-xl border px-3 py-2 text-xs font-bold ${draft[`${m.id}:${a.scheduleId}`]===v?"border-brand-700 bg-brand-700 text-white":"border-border bg-[var(--surface)] text-text-secondary hover:bg-surface-muted"}`}>{l}</button>)}{!a.attendance && <Badge variant="neutral">ثبت نشده</Badge>}</div></TableCell></TableRow>))}</TableBody></Table></Card>}
    {!data && !loading && <Card><div className="py-10 text-center text-sm font-bold text-text-muted"><Users className="mx-auto mb-3" size={24}/>ابتدا تاریخ و کلاس را انتخاب کنید.</div></Card>}
  </div>;
}
