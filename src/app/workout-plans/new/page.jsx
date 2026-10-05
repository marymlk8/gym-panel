
"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { ArrowRight, Link2, Plus, Save, Trash2, Unlink } from "lucide-react";
import {
  Alert,
  Button,
  Card,
  Field,
  Input,
  SectionHeader,
  Textarea,
} from "@/components/ui";
import { MUSCLE_GROUPS, MUSCLE_GROUP_LABELS, LINK_TYPE_LABELS } from "@/lib/workout/muscleGroups.js";
import { VisibilityPicker } from "@/components/plans/PlanVisibility";
import { PlanPriceFields, planPricePayload } from "@/components/plans/PlanPriceFields";

const INITIAL_EXERCISES = 6;
const WEEK_DAYS = [3, 4, 5, 6];

function createExercise() {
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
  };
}

function makeLinkGroupId() {
  return `link-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function createDays(daysPerWeek) {
  return Array.from({ length: daysPerWeek }, (_, index) => ({
    dayNumber: index + 1,
    exercises: Array.from(
      { length: INITIAL_EXERCISES },
      () => createExercise()
    ),
  }));
}

export default function NewWorkoutPlanPage() {
  const { data: session } = useSession();
  const isCoachUser = session?.user?.role === "COACH";
  const [form, setForm] = useState({
    title: "",
    goal: "",
    description: "",
    coachId: "",
    daysPerWeek: "3",
    visibility: "PRIVATE",
  });

  const [price, setPrice] = useState({
    isFree: false,
    price: "",
  });

  const [days, setDays] = useState(() => createDays(3));
  const [coaches, setCoaches] = useState([]);
  const [loadingCoaches, setLoadingCoaches] = useState(true);
  const [exerciseBank, setExerciseBank] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // حالت انتخاب برای لینک‌کردن سوپرست/دراپ‌ست: فقط یک روز هر بار
  const [linkModeDay, setLinkModeDay] = useState(null);
  const [linkSelection, setLinkSelection] = useState([]);

  useEffect(() => {
    let active = true;

    // مدیر/منشی: فهرست همه‌ی مربی‌ها. مربی به /api/coaches دسترسی ندارد و
    // فقط خودش را از /api/coach می‌گیرد (مثل صفحه‌های حضور و غیاب و برنامه‌ی کلاس‌ها).
    fetch("/api/coaches", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 403) {
          const own = await fetch("/api/coach", { cache: "no-store" });
          const ownData = await own.json();
          if (!own.ok) throw new Error(ownData.error || "خطا در دریافت اطلاعات مربی.");
          return { coaches: ownData.coach ? [ownData.coach] : [] };
        }
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || "خطا در دریافت فهرست مربی‌ها.");
        }
        return data;
      })
      .then((data) => {
        if (active) {
          const list = Array.isArray(data.coaches) ? data.coaches : [];
          setCoaches(list);
          if (list.length === 1) {
            setForm((prev) => (prev.coachId ? prev : { ...prev, coachId: String(list[0].id) }));
          }
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message);
        }
      })
      .finally(() => {
        if (active) {
          setLoadingCoaches(false);
        }
      });

    fetch("/api/exercises", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (active && res.ok && Array.isArray(data)) {
          setExerciseBank(data);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  // وقتی نام تمرین با یکی از بانک حرکات دقیقاً یکی باشد، عضله‌ی هدف را خودکار پر می‌کنیم
  function handleExerciseNameChange(dayIndex, exerciseIndex, value) {
    changeExercise(dayIndex, exerciseIndex, "name", value);

    const match = exerciseBank.find(
      (ex) => ex.name.trim().toLowerCase() === value.trim().toLowerCase()
    );

    if (match) {
      changeExercise(dayIndex, exerciseIndex, "muscleGroup", match.muscleGroup);
    }
  }

  // انتخاب مستقیم یک حرکت از بانک حرکات (به‌جای تایپ آزاد)
  function handlePickFromBank(dayIndex, exerciseIndex, exerciseId) {
    if (!exerciseId) return;

    const match = exerciseBank.find(
      (ex) => String(ex.id) === String(exerciseId)
    );

    if (!match) return;

    setDays((current) =>
      current.map((day, index) => {
        if (index !== dayIndex) return day;

        return {
          ...day,
          exercises: day.exercises.map((exercise, itemIndex) =>
            itemIndex !== exerciseIndex
              ? exercise
              : {
                  ...exercise,
                  name: match.name,
                  muscleGroup: match.muscleGroup,
                }
          ),
        };
      })
    );
  }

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
      current.includes(exerciseIndex)
        ? current.filter((i) => i !== exerciseIndex)
        : [...current, exerciseIndex]
    );
  }

  function applyLink(linkType) {
    if (linkModeDay === null || linkSelection.length < 2) return;

    const groupId = makeLinkGroupId();

    setDays((current) =>
      current.map((day, index) => {
        if (index !== linkModeDay) return day;

        return {
          ...day,
          exercises: day.exercises.map((exercise, exIndex) =>
            linkSelection.includes(exIndex)
              ? { ...exercise, linkGroup: groupId, linkType }
              : exercise
          ),
        };
      })
    );

    cancelLinkMode();
  }

  function unlinkGroup(dayIndex, groupId) {
    setDays((current) =>
      current.map((day, index) => {
        if (index !== dayIndex) return day;

        return {
          ...day,
          exercises: day.exercises.map((exercise) =>
            exercise.linkGroup === groupId
              ? { ...exercise, linkGroup: null, linkType: null }
              : exercise
          ),
        };
      })
    );
  }

  // شماره‌گذاری نمایشی گروه‌های لینک‌شده در هر روز (به ترتیب اولین ظهور)
  function getGroupNumbers(day) {
    const order = [];
    day.exercises.forEach((exercise) => {
      if (exercise.linkGroup && !order.includes(exercise.linkGroup)) {
        order.push(exercise.linkGroup);
      }
    });
    return Object.fromEntries(order.map((id, index) => [id, index + 1]));
  }

  function change(key, value) {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));

    if (key === "daysPerWeek") {
      setDays(createDays(Number(value)));
    }
  }

  function changeExercise(dayIndex, exerciseIndex, field, value) {
    setDays((current) =>
      current.map((day, index) => {
        if (index !== dayIndex) return day;

        return {
          ...day,
          exercises: day.exercises.map((exercise, itemIndex) => {
            if (itemIndex !== exerciseIndex) return exercise;

            return {
              ...exercise,
              [field]: value,
            };
          }),
        };
      })
    );
  }

  function addExercise(dayIndex) {
    setDays((current) =>
      current.map((day, index) => {
        if (index !== dayIndex) return day;

        return {
          ...day,
          exercises: [...day.exercises, createExercise()],
        };
      })
    );
  }

  function removeExercise(dayIndex, exerciseIndex) {
    setDays((current) =>
      current.map((day, index) => {
        if (index !== dayIndex) return day;

        if (day.exercises.length <= 1) {
          return day;
        }

        return {
          ...day,
          exercises: day.exercises.filter(
            (_, itemIndex) => itemIndex !== exerciseIndex
          ),
        };
      })
    );
  }

  async function submit(event) {
    event.preventDefault();

    setSaving(true);
    setError("");

    const payload = {
      ...form,
      coachId: Number(form.coachId),
      daysPerWeek: Number(form.daysPerWeek),
      ...planPricePayload(price),

      days: days.map((day) => ({
        dayNumber: day.dayNumber,

        exercises: day.exercises
          .map((exercise, index) => ({
            name: exercise.name.trim(),
            muscleGroup: exercise.muscleGroup || null,
            sets: exercise.sets ? Number(exercise.sets) : null,
            reps: exercise.reps ? Number(exercise.reps) : null,
            load: exercise.load ? Number(exercise.load) : null,
            restSeconds: exercise.restSeconds
              ? Number(exercise.restSeconds)
              : null,
            notes: exercise.notes.trim() || null,
            rpe: exercise.rpe !== "" ? Number(exercise.rpe) : null,
            intensityPercent:
              exercise.intensityPercent !== ""
                ? Number(exercise.intensityPercent)
                : null,
            linkGroup: exercise.linkGroup || null,
            linkType: exercise.linkType || null,
            order: index + 1,
          }))
          .filter((exercise) => exercise.name),
      })),
    };

    try {
      const res = await fetch("/api/workout-plans", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "خطا در ثبت برنامه.");
      }

      window.location.href = `/workout-plans/${data.id}`;
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div dir="rtl" className="mx-auto max-w-6xl space-y-6">
      <Button
        href="/workout-plans"
        variant="ghost"
        icon={<ArrowRight size={17} />}
      >
        بازگشت به برنامه‌ها
      </Button>

      <SectionHeader
        eyebrow="NEW WORKOUT PLAN"
        title="ساخت قالب برنامه تمرینی"
        description="مشخصات برنامه را ثبت کنید و سپس تعداد روزهای تمرین و جزئیات هر تمرین را تعیین کنید."
      />

      {error && <Alert variant="danger">{error}</Alert>}

      <Card>
        <form onSubmit={submit} className="space-y-8">
          {/* سطح دسترسی: خصوصی یا عمومی */}
          <VisibilityPicker
            value={form.visibility}
            onChange={(value) => change("visibility", value)}
            disabled={saving}
          />

          {!isCoachUser && (
            <PlanPriceFields
              value={price}
              onChange={setPrice}
              disabled={saving}
            />
          )}

          {/* اطلاعات اصلی برنامه */}
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="نام برنامه" required>
              <Input
                value={form.title}
                onChange={(e) => change("title", e.target.value)}
                placeholder="مثلاً عضله‌سازی A"
                required
              />
            </Field>

            <Field label="هدف برنامه">
              <Input
                value={form.goal}
                onChange={(e) => change("goal", e.target.value)}
                placeholder="مثلاً عضله‌سازی"
              />
            </Field>

            <Field label="مربی" required>
              <select
                value={form.coachId}
                onChange={(e) => change("coachId", e.target.value)}
                required
                disabled={loadingCoaches}
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold outline-none transition focus:border-primary-500"
              >
                <option value="">
                  {loadingCoaches
                    ? "در حال دریافت مربی‌ها..."
                    : "انتخاب مربی"}
                </option>

                {coaches.map((coach) => (
                  <option key={coach.id} value={coach.id}>
                    {coach.firstname} {coach.lastname}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="تعداد روز تمرین در هفته" required>
              <select
                value={form.daysPerWeek}
                onChange={(e) => change("daysPerWeek", e.target.value)}
                required
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold outline-none transition focus:border-primary-500"
              >
                {WEEK_DAYS.map((count) => (
                  <option key={count} value={count}>
                    {count} روز در هفته
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="توضیحات">
            <Textarea
              rows={4}
              value={form.description}
              onChange={(e) => change("description", e.target.value)}
              placeholder="توضیحات کلی درباره این قالب برنامه..."
            />
          </Field>

          {/* روزهای برنامه */}
          <div className="space-y-5 border-t border-border pt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SectionHeader
                eyebrow="WEEKLY PROGRAM"
                title={`${form.daysPerWeek} روز تمرین`}
                description="برای هر روز تمرین‌ها را همراه با ست، تکرار، وزنه، عضله هدف و زمان استراحت وارد کنید."
              />

              <a
                href="/exercises"
                target="_blank"
                rel="noreferrer"
                className="whitespace-nowrap rounded-xl border border-border px-3 py-2 text-xs font-bold text-primary-700 transition hover:border-primary-300 hover:bg-primary-50"
              >
                مدیریت بانک حرکات ↗
              </a>
            </div>

            <div className="space-y-6">
              {days.map((day, dayIndex) => (
                <div
                  key={day.dayNumber}
                  className="rounded-2xl border border-border bg-surface/40 p-5"
                >
                  {/* عنوان روز */}
                  <div className="mb-5 flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-extrabold text-text">
                        روز {day.dayNumber}
                      </h2>

                      <p className="mt-1 text-xs font-bold text-text-muted">
                        جزئیات تمرین‌های این روز
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-extrabold text-primary-700">
                        {day.exercises.length} تمرین
                      </span>

                      {linkModeDay === dayIndex ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={linkSelection.length < 2}
                            onClick={() => applyLink("SUPERSET")}
                            className="rounded-lg bg-primary-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-primary-700 disabled:opacity-40"
                          >
                            سوپرست
                          </button>
                          <button
                            type="button"
                            disabled={linkSelection.length < 2}
                            onClick={() => applyLink("DROPSET")}
                            className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-amber-600 disabled:opacity-40"
                          >
                            دراپ‌ست
                          </button>
                          <button
                            type="button"
                            onClick={cancelLinkMode}
                            className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-bold text-text-muted"
                          >
                            انصراف
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startLinkMode(dayIndex)}
                          className="flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[11px] font-bold text-text-muted transition hover:border-primary-300 hover:text-primary-700"
                        >
                          <Link2 size={13} />
                          لینک سوپرست/دراپ‌ست
                        </button>
                      )}
                    </div>
                  </div>

                  {/* تمرین‌ها */}
                  <div className="space-y-5">
                    {(() => {
                      const groupNumbers = getGroupNumbers(day);

                      return day.exercises.map((exercise, exerciseIndex) => (
                      <div
                        key={`${day.dayNumber}-${exerciseIndex}`}
                        className={`rounded-2xl border bg-background p-4 ${
                          exercise.linkGroup
                            ? "border-primary-300 ring-1 ring-primary-100"
                            : "border-border"
                        }`}
                      >
                        {/* هدر تمرین */}
                        <div className="mb-4 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            {linkModeDay === dayIndex && (
                              <input
                                type="checkbox"
                                checked={linkSelection.includes(exerciseIndex)}
                                onChange={() => toggleLinkSelection(exerciseIndex)}
                                className="h-5 w-5 shrink-0 accent-primary-600"
                              />
                            )}

                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-sm font-extrabold text-primary-700">
                              {exerciseIndex + 1}
                            </div>

                            <div>
                              <h3 className="text-sm font-extrabold text-text">
                                تمرین {exerciseIndex + 1}
                              </h3>

                              <p className="text-xs font-bold text-text-muted">
                                مشخصات تمرین
                              </p>
                            </div>

                            {exercise.linkGroup && (
                              <span className="flex items-center gap-1 rounded-full bg-primary-50 px-2.5 py-1 text-[11px] font-extrabold text-primary-700">
                                {LINK_TYPE_LABELS[exercise.linkType]} {groupNumbers[exercise.linkGroup]}
                                <button
                                  type="button"
                                  onClick={() => unlinkGroup(dayIndex, exercise.linkGroup)}
                                  aria-label="حذف لینک"
                                  className="text-primary-700/70 hover:text-danger"
                                >
                                  <Unlink size={12} />
                                </button>
                              </span>
                            )}
                          </div>

                          {day.exercises.length > INITIAL_EXERCISES && (
                            <button
                              type="button"
                              onClick={() =>
                                removeExercise(dayIndex, exerciseIndex)
                              }
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border text-text-muted transition hover:border-danger/30 hover:text-danger"
                              aria-label="حذف تمرین"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>

                        {/* نام و عضله */}
                        <div className="grid gap-4 md:grid-cols-2">
                          <Field label="نام تمرین" required>
                            <div className="flex gap-2">
                              <Input
                                list="exercise-bank-names"
                                value={exercise.name}
                                onChange={(e) =>
                                  handleExerciseNameChange(
                                    dayIndex,
                                    exerciseIndex,
                                    e.target.value
                                  )
                                }
                                placeholder="مثلاً پرس سینه (از بانک حرکات جستجو می‌شود)"
                              />

                              <select
                                value=""
                                onChange={(e) =>
                                  handlePickFromBank(
                                    dayIndex,
                                    exerciseIndex,
                                    e.target.value
                                  )
                                }
                                className="w-36 shrink-0 rounded-xl border border-border bg-background px-2 text-xs font-bold outline-none transition focus:border-primary-500"
                                title="انتخاب از بانک حرکات"
                              >
                                <option value="">انتخاب از بانک</option>
                                {exerciseBank.map((ex) => (
                                  <option key={ex.id} value={ex.id}>
                                    {ex.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </Field>

                          <Field label="عضله هدف">
                            <select
                              value={exercise.muscleGroup}
                              onChange={(e) =>
                                changeExercise(
                                  dayIndex,
                                  exerciseIndex,
                                  "muscleGroup",
                                  e.target.value
                                )
                              }
                              className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold outline-none transition focus:border-primary-500"
                            >
                              <option value="">انتخاب نشده</option>
                              {MUSCLE_GROUPS.map((mg) => (
                                <option key={mg} value={mg}>
                                  {MUSCLE_GROUP_LABELS[mg]}
                                </option>
                              ))}
                            </select>
                          </Field>
                        </div>

                        {/* ست، تکرار، وزنه، استراحت */}
                        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                          <Field label="ست">
                            <Input
                              type="number"
                              min="1"
                              value={exercise.sets}
                              onChange={(e) =>
                                changeExercise(
                                  dayIndex,
                                  exerciseIndex,
                                  "sets",
                                  e.target.value
                                )
                              }
                              placeholder="4"
                            />
                          </Field>

                          <Field label="تکرار">
                            <Input
                              type="number"
                              min="1"
                              value={exercise.reps}
                              onChange={(e) =>
                                changeExercise(
                                  dayIndex,
                                  exerciseIndex,
                                  "reps",
                                  e.target.value
                                )
                              }
                              placeholder="12"
                            />
                          </Field>

                          <Field label="وزنه">
                            <Input
                              type="number"
                              min="0"
                              step="0.5"
                              value={exercise.load}
                              onChange={(e) =>
                                changeExercise(
                                  dayIndex,
                                  exerciseIndex,
                                  "load",
                                  e.target.value
                                )
                              }
                              placeholder="20"
                            />
                          </Field>

                          <Field label="استراحت (ثانیه)">
                            <Input
                              type="number"
                              min="0"
                              value={exercise.restSeconds}
                              onChange={(e) =>
                                changeExercise(
                                  dayIndex,
                                  exerciseIndex,
                                  "restSeconds",
                                  e.target.value
                                )
                              }
                              placeholder="60"
                            />
                          </Field>
                        </div>

                        {/* شدت تمرین: RPE و درصد 1RM */}
                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                          <Field label="RPE (۱ تا ۱۰)">
                            <Input
                              type="number"
                              min="1"
                              max="10"
                              step="0.5"
                              value={exercise.rpe}
                              onChange={(e) =>
                                changeExercise(
                                  dayIndex,
                                  exerciseIndex,
                                  "rpe",
                                  e.target.value
                                )
                              }
                              placeholder="مثلاً 8"
                            />
                          </Field>

                          <Field label="درصد از رکورد (1RM٪)">
                            <Input
                              type="number"
                              min="0"
                              max="100"
                              step="1"
                              value={exercise.intensityPercent}
                              onChange={(e) =>
                                changeExercise(
                                  dayIndex,
                                  exerciseIndex,
                                  "intensityPercent",
                                  e.target.value
                                )
                              }
                              placeholder="مثلاً 80"
                            />
                          </Field>
                        </div>

                        {/* توضیحات تمرین */}
                        <div className="mt-4">
                          <Field label="توضیحات تمرین">
                            <Textarea
                              rows={2}
                              value={exercise.notes}
                              onChange={(e) =>
                                changeExercise(
                                  dayIndex,
                                  exerciseIndex,
                                  "notes",
                                  e.target.value
                                )
                              }
                              placeholder="مثلاً اجرای کنترل‌شده، دامنه کامل حرکت..."
                            />
                          </Field>
                        </div>
                      </div>
                      ));
                    })()}
                  </div>

                  <datalist id="exercise-bank-names">
                    {exerciseBank.map((ex) => (
                      <option key={ex.id} value={ex.name} />
                    ))}
                  </datalist>

                  {/* افزودن تمرین */}
                  <Button
                    type="button"
                    variant="secondary"
                    icon={<Plus size={16} />}
                    className="mt-5"
                    onClick={() => addExercise(dayIndex)}
                  >
                    افزودن تمرین
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* ذخیره */}
          <div className="flex justify-end border-t border-border pt-5">
            <Button
              type="submit"
              loading={saving}
              icon={<Save size={17} />}
            >
              ذخیره برنامه
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
