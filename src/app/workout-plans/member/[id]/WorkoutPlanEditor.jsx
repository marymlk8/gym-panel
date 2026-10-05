"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { ArrowRight, Link2, Plus, Printer, Save, Trash2, Unlink } from "lucide-react";
import { Alert, Button, Card, Field, Input, SectionHeader, Textarea } from "@/components/ui";
import { MUSCLE_GROUPS, MUSCLE_GROUP_LABELS, LINK_TYPE_LABELS } from "@/lib/workout/muscleGroups.js";
import { getLinkGroupLabel } from "@/lib/workout/workoutPlanDisplay.js";
import { DaySummaryBar } from "@/components/workout-plans/ExerciseDayView";
import WorkoutEnergyCard from "@/components/workout-plans/WorkoutEnergyCard";

function emptyExercise() {
  return {
    name: "",
    muscleGroup: "",
    sets: "",
    reps: "",
    load: "",
    restSeconds: "",
    notes: "",
    rpe: "",
    intensityPercent: "",
    linkGroup: null,
    linkType: null,
    exerciseId: null,
    libraryExerciseId: null,
  };
}

function makeLinkGroupId() {
  return `link-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function normalizePlan(data) {
  return {
    ...data,
    title: data.title || "",
    description: data.description || "",
    goal: data.goal || "",
    days: (data.days || []).map((day) => ({
      id: day.id,
      dayNumber: day.dayNumber,
      exercises: (day.exercises || []).map((exercise) => ({
        id: exercise.id,
        exerciseId: exercise.exerciseId ?? null,
        libraryExerciseId: exercise.libraryExerciseId ?? null,
        name: exercise.name || "",
        muscleGroup: exercise.muscleGroup || "",
        sets: exercise.sets ?? "",
        reps: exercise.reps ?? "",
        load: exercise.load ?? "",
        restSeconds: exercise.restSeconds ?? "",
        rpe: exercise.rpe ?? "",
        intensityPercent: exercise.intensityPercent ?? "",
        notes: exercise.notes || "",
        linkGroup: exercise.linkGroup || null,
        linkType: exercise.linkType || null,
      })),
    })),
  };
}

export default function WorkoutPlanEditor({ planId }) {
  const { data: session } = useSession();
  const isCoachUser = session?.user?.role === "COACH";
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [linkModeDay, setLinkModeDay] = useState(null);
  const [linkSelection, setLinkSelection] = useState([]);

  const id = Number(planId);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/workout-plans/member/${id}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در دریافت برنامه.");
      setPlan(normalizePlan(data));
    } catch (err) {
      setError(err.message || "خطا در دریافت برنامه.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      if (Number.isInteger(id) && id > 0) {
        void load();
      } else {
        setError("شناسه برنامه نامعتبر است.");
        setLoading(false);
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [id]);

  function changePlan(key, value) {
    setPlan((current) => ({ ...current, [key]: value }));
  }

  function changeExercise(dayIndex, exerciseIndex, key, value) {
    setPlan((current) => ({
      ...current,
      days: current.days.map((day, index) => index !== dayIndex ? day : ({
        ...day,
        exercises: day.exercises.map((exercise, itemIndex) => itemIndex !== exerciseIndex ? exercise : ({ ...exercise, [key]: value })),
      })),
    }));
  }

  function addDay() {
    setPlan((current) => ({
      ...current,
      days: [...current.days, { dayNumber: current.days.length + 1, exercises: [emptyExercise()] }],
    }));
  }

  function removeDay(dayIndex) {
    setPlan((current) => ({
      ...current,
      days: current.days.filter((_, index) => index !== dayIndex).map((day, index) => ({ ...day, dayNumber: index + 1 })),
    }));
  }

  function addExercise(dayIndex) {
    setPlan((current) => ({
      ...current,
      days: current.days.map((day, index) => index !== dayIndex ? day : ({ ...day, exercises: [...day.exercises, emptyExercise()] })),
    }));
  }

  function removeExercise(dayIndex, exerciseIndex) {
    setPlan((current) => ({
      ...current,
      days: current.days.map((day, index) => index !== dayIndex ? day : ({
        ...day,
        exercises: day.exercises.filter((_, itemIndex) => itemIndex !== exerciseIndex),
      })),
    }));
  }

  // ---------------- لینک سوپرست / دراپ‌ست / تری‌ست ----------------

  function startLinkMode(dayIndex) {
    setLinkModeDay(dayIndex);
    setLinkSelection([]);
  }

  function cancelLinkMode() {
    setLinkModeDay(null);
    setLinkSelection([]);
  }

  function toggleLinkSelection(exerciseIndex) {
    setLinkSelection((current) =>
      current.includes(exerciseIndex) ? current.filter((i) => i !== exerciseIndex) : [...current, exerciseIndex]
    );
  }

  function applyLink(linkType) {
    if (linkModeDay === null || linkSelection.length < 2) return;
    const groupId = makeLinkGroupId();

    setPlan((current) => ({
      ...current,
      days: current.days.map((day, index) => {
        if (index !== linkModeDay) return day;
        return {
          ...day,
          exercises: day.exercises.map((exercise, exIndex) =>
            linkSelection.includes(exIndex) ? { ...exercise, linkGroup: groupId, linkType } : exercise
          ),
        };
      }),
    }));

    cancelLinkMode();
  }

  function unlinkGroup(dayIndex, groupId) {
    setPlan((current) => ({
      ...current,
      days: current.days.map((day, index) => {
        if (index !== dayIndex) return day;
        return {
          ...day,
          exercises: day.exercises.map((exercise) =>
            exercise.linkGroup === groupId ? { ...exercise, linkGroup: null, linkType: null } : exercise
          ),
        };
      }),
    }));
  }

  function getGroupNumbers(day) {
    const order = [];
    day.exercises.forEach((exercise) => {
      if (exercise.linkGroup && !order.includes(exercise.linkGroup)) order.push(exercise.linkGroup);
    });
    return Object.fromEntries(order.map((id, index) => [id, index + 1]));
  }

  async function save() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload = {
        title: plan.title.trim(),
        description: plan.description.trim() || null,
        goal: plan.goal.trim() || null,
        isActive: plan.isActive,
        days: plan.days.map((day) => ({
          dayNumber: day.dayNumber,
          exercises: day.exercises.map((exercise) => ({
            exerciseId: exercise.exerciseId,
            libraryExerciseId: exercise.libraryExerciseId,
            name: exercise.name,
            muscleGroup: exercise.muscleGroup || null,
            sets: exercise.sets,
            reps: exercise.reps,
            load: exercise.load,
            restSeconds: exercise.restSeconds,
            rpe: exercise.rpe,
            intensityPercent: exercise.intensityPercent,
            linkGroup: exercise.linkGroup || null,
            linkType: exercise.linkType || null,
            notes: exercise.notes,
          })),
        })),
      };

      if (!payload.title) throw new Error("نام برنامه نمی‌تواند خالی باشد.");
      const res = await fetch(`/api/workout-plans/member/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در ذخیره برنامه.");
      setPlan(normalizePlan(data));
      setMessage("تغییرات برنامه شاگرد با موفقیت ذخیره شد.");
    } catch (err) {
      setError(err.message || "خطا در ذخیره برنامه.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <main dir="rtl" className="mx-auto max-w-6xl p-6"><Card><p className="p-8 text-center font-bold text-text-muted">در حال دریافت برنامه...</p></Card></main>;
  if (!plan) return <main dir="rtl" className="mx-auto max-w-6xl p-6"><Alert variant="danger">{error || "برنامه پیدا نشد."}</Alert></main>;

  const memberName = [plan.member?.firstname, plan.member?.lastname].filter(Boolean).join(" ") || "شاگرد";
  const coachName = [plan.coach?.firstname, plan.coach?.lastname].filter(Boolean).join(" ") || "—";

  return (
    <main dir="rtl" className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
  <div className="flex flex-wrap gap-2">
    {plan.member?.id && (
      <Button
        href={isCoachUser ? `/coach/members/${plan.member.id}` : `/members/${plan.member.id}`}
        variant="ghost"
        icon={<ArrowRight size={17} />}
      >
        بازگشت به صفحه شاگرد
      </Button>
    )}

    <Button
      href={plan.member?.id ? `/workout-plans?memberId=${plan.member.id}` : "/workout-plans"}
      variant="ghost"
    >
      اختصاص برنامه دیگر
    </Button>

    {plan.template?.id && (
      <Button
        href={`/workout-plans/${plan.template.id}`}
        variant="ghost"
      >
        مشاهده قالب اصلی
      </Button>
    )}

    <Button
      href={`/workout-plans/member/${id}/print`}
      variant="ghost"
      icon={<Printer size={16} />}
    >
      پرینت برنامه
    </Button>
  </div>

  <Button
    onClick={save}
    disabled={saving}
    icon={<Save size={17} />}
  >
    {saving ? "در حال ذخیره..." : "ذخیره تغییرات"}
  </Button>
</div>

      <SectionHeader eyebrow="MEMBER WORKOUT PLAN" title={plan.title || "برنامه تمرینی شاگرد"} description="این نسخه مستقل از قالب اصلی است؛ تغییرات این صفحه قالب اصلی برنامه را تغییر نمی‌دهد." />

      {error && <Alert variant="danger">{error}</Alert>}
      {message && <Alert>{message}</Alert>}

      <Card>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          <div><p className="text-xs font-bold text-text-muted">شاگرد</p><p className="mt-1 font-extrabold text-text">{memberName}</p></div>
          <div><p className="text-xs font-bold text-text-muted">مربی</p><p className="mt-1 font-extrabold text-text">{coachName}</p></div>
          <div><p className="text-xs font-bold text-text-muted">قالب اصلی</p><p className="mt-1 font-extrabold text-text">{plan.template?.title || "—"}</p></div>
          <div><p className="text-xs font-bold text-text-muted">دوره</p><p className="mt-1 font-extrabold text-text">{plan.tuitionPeriod ? `${new Date(plan.tuitionPeriod.startDate).toLocaleDateString("fa-IR")} تا ${new Date(plan.tuitionPeriod.endDate).toLocaleDateString("fa-IR")}` : "—"}</p></div>
        </div>
      </Card>

      <Card>
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="نام برنامه"><Input value={plan.title} onChange={(e) => changePlan("title", e.target.value)} /></Field>
          <Field label="هدف"><Input value={plan.goal} onChange={(e) => changePlan("goal", e.target.value)} /></Field>
        </div>
        <div className="mt-5"><Field label="توضیحات"><Textarea rows={3} value={plan.description} onChange={(e) => changePlan("description", e.target.value)} /></Field></div>
        <label className="mt-5 flex items-center gap-3 text-sm font-bold text-text"><input type="checkbox" checked={Boolean(plan.isActive)} onChange={(e) => changePlan("isActive", e.target.checked)} /> برنامه فعال است</label>
      </Card>

      <WorkoutEnergyCard
        days={plan.days}
        defaultWeight={plan.member?.bodyMeasurements?.[0]?.weight ?? plan.member?.initialWeight ?? null}
      />

      <div className="space-y-5">
        {plan.days.map((day, dayIndex) => {
          const groupNumbers = getGroupNumbers(day);

          return (
            <Card key={`${day.id || "new"}-${dayIndex}`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div><h2 className="text-lg font-extrabold text-text">روز {day.dayNumber}</h2><p className="mt-1 text-xs font-bold text-text-muted">نسخه اختصاصی شاگرد</p></div>
                <div className="flex flex-wrap items-center gap-2">
                  {linkModeDay === dayIndex ? (
                    <div className="flex items-center gap-1.5">
                      <button type="button" disabled={linkSelection.length < 2} onClick={() => applyLink("SUPERSET")} className="rounded-lg bg-primary-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-primary-700 disabled:opacity-40">
                        سوپرست/تری‌ست
                      </button>
                      <button type="button" disabled={linkSelection.length < 2} onClick={() => applyLink("DROPSET")} className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-amber-600 disabled:opacity-40">
                        دراپ‌ست
                      </button>
                      <button type="button" onClick={cancelLinkMode} className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-bold text-text-muted">انصراف</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => startLinkMode(dayIndex)} className="flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[11px] font-bold text-text-muted transition hover:border-primary-300 hover:text-primary-700">
                      <Link2 size={13} /> لینک سوپرست/دراپ‌ست/تری‌ست
                    </button>
                  )}
                  <Button variant="ghost" onClick={() => addExercise(dayIndex)} icon={<Plus size={16} />}>افزودن تمرین</Button>
                  <Button variant="ghost" onClick={() => removeDay(dayIndex)} icon={<Trash2 size={16} />}>حذف روز</Button>
                </div>
              </div>

              <div className="mb-4"><DaySummaryBar exercises={day.exercises} /></div>

              <div className="space-y-4">
                {day.exercises.map((exercise, exerciseIndex) => (
                  <div
                    key={exercise.id || `new-${exerciseIndex}`}
                    className={`rounded-2xl border bg-surface/40 p-4 ${exercise.linkGroup ? "border-primary-300 ring-1 ring-primary-100" : "border-border"}`}
                  >
                    <div className="mb-3 flex items-center gap-3">
                      {linkModeDay === dayIndex && (
                        <input
                          type="checkbox"
                          checked={linkSelection.includes(exerciseIndex)}
                          onChange={() => toggleLinkSelection(exerciseIndex)}
                          className="h-5 w-5 shrink-0 accent-primary-600"
                        />
                      )}
                      {exercise.linkGroup && (
                        <span className="flex items-center gap-1 rounded-full bg-primary-50 px-2.5 py-1 text-[11px] font-extrabold text-primary-700">
                          {getLinkGroupLabel(exercise.linkType, day.exercises.filter((e) => e.linkGroup === exercise.linkGroup).length)} {groupNumbers[exercise.linkGroup]}
                          <button type="button" onClick={() => unlinkGroup(dayIndex, exercise.linkGroup)} aria-label="حذف لینک" className="text-primary-700/70 hover:text-danger">
                            <Unlink size={12} />
                          </button>
                        </span>
                      )}
                    </div>

                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                      <Field label="نام تمرین"><Input value={exercise.name} onChange={(e) => changeExercise(dayIndex, exerciseIndex, "name", e.target.value)} /></Field>
                      <Field label="عضله هدف">
                        <select
                          value={exercise.muscleGroup}
                          onChange={(e) => changeExercise(dayIndex, exerciseIndex, "muscleGroup", e.target.value)}
                          className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold outline-none transition focus:border-primary-500"
                        >
                          <option value="">انتخاب نشده</option>
                          {MUSCLE_GROUPS.map((mg) => (
                            <option key={mg} value={mg}>{MUSCLE_GROUP_LABELS[mg]}</option>
                          ))}
                        </select>
                      </Field>
                      <Field label="ست"><Input type="number" min="1" value={exercise.sets} onChange={(e) => changeExercise(dayIndex, exerciseIndex, "sets", e.target.value)} /></Field>
                      <Field label="تکرار"><Input type="number" min="1" value={exercise.reps} onChange={(e) => changeExercise(dayIndex, exerciseIndex, "reps", e.target.value)} /></Field>
                      <Field label="وزنه"><Input type="number" min="0" step="0.1" value={exercise.load} onChange={(e) => changeExercise(dayIndex, exerciseIndex, "load", e.target.value)} /></Field>
                      <Field label="استراحت (ثانیه)"><Input type="number" min="0" value={exercise.restSeconds} onChange={(e) => changeExercise(dayIndex, exerciseIndex, "restSeconds", e.target.value)} /></Field>
                      <Field label="RPE (۱ تا ۱۰)"><Input type="number" min="1" max="10" step="0.5" value={exercise.rpe} onChange={(e) => changeExercise(dayIndex, exerciseIndex, "rpe", e.target.value)} /></Field>
                      <Field label="درصد از رکورد (1RM٪)"><Input type="number" min="0" max="100" value={exercise.intensityPercent} onChange={(e) => changeExercise(dayIndex, exerciseIndex, "intensityPercent", e.target.value)} /></Field>
                      <div className="md:col-span-2 lg:col-span-4"><Field label="توضیحات تمرین"><Input value={exercise.notes} onChange={(e) => changeExercise(dayIndex, exerciseIndex, "notes", e.target.value)} /></Field></div>
                    </div>
                    <div className="mt-3 flex justify-end"><Button variant="ghost" onClick={() => removeExercise(dayIndex, exerciseIndex)} icon={<Trash2 size={16} />}>حذف تمرین</Button></div>
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>

      <Button variant="ghost" onClick={addDay} icon={<Plus size={17} />}>افزودن روز تمرین</Button>

      <div className="flex justify-end"><Button onClick={save} disabled={saving} icon={<Save size={17} />}>{saving ? "در حال ذخیره..." : "ذخیره تغییرات"}</Button></div>
    </main>
  );
}
