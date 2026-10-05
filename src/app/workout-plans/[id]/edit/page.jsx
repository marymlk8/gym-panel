
"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { ArrowRight, Link2, Plus, Save, Trash2, Lock, Unlink } from "lucide-react";
import { useParams, useRouter } from "next/navigation";

import {
  Alert,
  Button,
  Card,
  Field,
  Input,
  SectionHeader,
  Textarea,
} from "@/components/ui";
import { MUSCLE_GROUPS, MUSCLE_GROUP_LABELS } from "@/lib/workout/muscleGroups.js";
import { getLinkGroupLabel } from "@/lib/workout/workoutPlanDisplay.js";
import { VisibilityPicker } from "@/components/plans/PlanVisibility";
import { PlanPriceFields, planPriceFromRecord, planPricePayload } from "@/components/plans/PlanPriceFields";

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

function normalizeExercise(exercise) {
  return {
    id: exercise.id,
    name: exercise.name ?? "",
    muscleGroup: exercise.muscleGroup ?? "",
    sets: exercise.sets ?? "",
    reps: exercise.reps ?? "",
    load: exercise.load ?? "",
    restSeconds: exercise.restSeconds ?? "",
    notes: exercise.notes ?? "",
    rpe: exercise.rpe ?? "",
    intensityPercent: exercise.intensityPercent ?? "",
    linkGroup: exercise.linkGroup ?? null,
    linkType: exercise.linkType ?? null,
  };
}

function normalizeDay(day) {
  return {
    id: day.id,
    dayNumber: day.dayNumber,
    exercises: Array.isArray(day.exercises)
      ? day.exercises.map(normalizeExercise)
      : [],
  };
}

export default function EditWorkoutPlanPage() {
  const { data: session } = useSession();
  const isCoachUser = session?.user?.role === "COACH";
  const params = useParams();
  const router = useRouter();

  const planId = params?.id;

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

  const [loading, setLoading] = useState(true);
  const [loadingCoaches, setLoadingCoaches] = useState(true);
  const [saving, setSaving] = useState(false);

  const [locked, setLocked] = useState(false);
  const [assignedCount, setAssignedCount] = useState(0);

  const [error, setError] = useState("");

  // حالت لینک‌کردن سوپرست/دراپ‌ست/تری‌ست
  const [linkModeDay, setLinkModeDay] = useState(null);
  const [linkSelection, setLinkSelection] = useState([]);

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

    setDays((current) =>
      current.map((day, index) => {
        if (index !== linkModeDay) return day;
        return {
          ...day,
          exercises: day.exercises.map((exercise, exIndex) =>
            linkSelection.includes(exIndex) ? { ...exercise, linkGroup: groupId, linkType } : exercise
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
            exercise.linkGroup === groupId ? { ...exercise, linkGroup: null, linkType: null } : exercise
          ),
        };
      })
    );
  }

  function getGroupNumbers(day) {
    const order = [];
    day.exercises.forEach((exercise) => {
      if (exercise.linkGroup && !order.includes(exercise.linkGroup)) order.push(exercise.linkGroup);
    });
    return Object.fromEntries(order.map((id, index) => [id, index + 1]));
  }

  // --------------------------------------------------
  // دریافت برنامه و مربی‌ها
  // --------------------------------------------------

  useEffect(() => {
    if (!planId) return;

    let active = true;

    async function loadData() {
      setLoading(true);
      setError("");

      try {
        const [planRes, coachesRes] = await Promise.all([
          fetch(`/api/workout-plans/${planId}`, {
            cache: "no-store",
          }),
          fetch("/api/coaches", {
            cache: "no-store",
          }),
        ]);

        const planData = await planRes.json();
        let coachesData = await coachesRes.json();

        // مربی به /api/coaches دسترسی ندارد؛ فقط پرونده‌ی خودش را از /api/coach بگیر.
        let coachesOk = coachesRes.ok;
        if (!coachesOk && planRes.ok) {
          const ownRes = await fetch("/api/coach", { cache: "no-store" });
          if (ownRes.ok) {
            const own = await ownRes.json();
            coachesData = { coaches: own.coach ? [own.coach] : [] };
            coachesOk = true;
          }
        }

        if (!planRes.ok) {
          throw new Error(
            planData.error || "خطا در دریافت برنامه تمرینی."
          );
        }

        if (!coachesOk) {
          throw new Error(
            coachesData.error || "خطا در دریافت فهرست مربی‌ها."
          );
        }

        if (!active) return;

        const plan = planData;

        setForm({
          title: plan.title ?? "",
          goal: plan.goal ?? "",
          description: plan.description ?? "",
          coachId: String(plan.coachId ?? ""),
          daysPerWeek: String(plan.daysPerWeek ?? 3),
          visibility: plan.visibility === "PUBLIC" ? "PUBLIC" : "PRIVATE",
        });

        setPrice(planPriceFromRecord(plan));

        const loadedDays = Array.isArray(plan.days)
          ? plan.days.map(normalizeDay)
          : [];

        setDays(
          loadedDays.length > 0
            ? loadedDays
            : createDays(Number(plan.daysPerWeek ?? 3))
        );

        const count = Number(plan._count?.memberPlans ?? 0);

        setAssignedCount(count);
        setLocked(false);

        setCoaches(
          Array.isArray(coachesData.coaches)
            ? coachesData.coaches
            : []
        );
      } catch (err) {
        if (active) {
          setError(err.message || "خطا در دریافت اطلاعات برنامه.");
        }
      } finally {
        if (active) {
          setLoading(false);
          setLoadingCoaches(false);
        }
      }
    }

    loadData();

    return () => {
      active = false;
    };
  }, [planId]);

  // --------------------------------------------------
  // تغییر اطلاعات اصلی
  // --------------------------------------------------

  function change(key, value) {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));

    if (key === "daysPerWeek") {
      const newCount = Number(value);

      setDays((current) => {
        if (!newCount || newCount < 1) {
          return current;
        }

        // اگر تعداد روزها کمتر شد، روزهای اضافی حذف می‌شوند.
        if (newCount < current.length) {
          return current
            .slice(0, newCount)
            .map((day, index) => ({
              ...day,
              dayNumber: index + 1,
            }));
        }

        // اگر تعداد روزها بیشتر شد، روز جدید اضافه می‌کنیم.
        if (newCount > current.length) {
          const additionalDays = Array.from(
            { length: newCount - current.length },
            (_, index) => ({
              dayNumber: current.length + index + 1,
              exercises: Array.from(
                { length: INITIAL_EXERCISES },
                () => createExercise()
              ),
            })
          );

          return [...current, ...additionalDays];
        }

        return current;
      });
    }
  }

  // --------------------------------------------------
  // تغییر تمرین
  // --------------------------------------------------

  function changeExercise(
    dayIndex,
    exerciseIndex,
    field,
    value
  ) {
    setDays((current) =>
      current.map((day, index) => {
        if (index !== dayIndex) {
          return day;
        }

        return {
          ...day,
          exercises: day.exercises.map(
            (exercise, itemIndex) => {
              if (itemIndex !== exerciseIndex) {
                return exercise;
              }

              return {
                ...exercise,
                [field]: value,
              };
            }
          ),
        };
      })
    );
  }

  // --------------------------------------------------
  // افزودن تمرین
  // --------------------------------------------------

  function addExercise(dayIndex) {
    setDays((current) =>
      current.map((day, index) => {
        if (index !== dayIndex) {
          return day;
        }

        return {
          ...day,
          exercises: [
            ...day.exercises,
            createExercise(),
          ],
        };
      })
    );
  }

  // --------------------------------------------------
  // حذف تمرین
  // --------------------------------------------------

  function removeExercise(dayIndex, exerciseIndex) {
    setDays((current) =>
      current.map((day, index) => {
        if (index !== dayIndex) {
          return day;
        }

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

  // --------------------------------------------------
  // اعتبارسنجی فرم
  // --------------------------------------------------

  function validateForm() {
    if (!form.title.trim()) {
      return "نام برنامه را وارد کنید.";
    }

    if (!form.coachId) {
      return "مربی برنامه را انتخاب کنید.";
    }

    const daysPerWeek = Number(form.daysPerWeek);

    if (
      !Number.isInteger(daysPerWeek) ||
      daysPerWeek < 1 ||
      daysPerWeek > 7
    ) {
      return "تعداد روزهای تمرین معتبر نیست.";
    }

    if (days.length !== daysPerWeek) {
      return "تعداد روزهای برنامه با تعداد روزهای انتخاب‌شده مطابقت ندارد.";
    }

    for (let dayIndex = 0; dayIndex < days.length; dayIndex++) {
      const day = days[dayIndex];

      if (
        !Array.isArray(day.exercises) ||
        day.exercises.length === 0
      ) {
        return `برای روز ${day.dayNumber} حداقل یک تمرین وارد کنید.`;
      }

      for (
        let exerciseIndex = 0;
        exerciseIndex < day.exercises.length;
        exerciseIndex++
      ) {
        const exercise = day.exercises[exerciseIndex];

        if (!exercise.name.trim()) {
          return `نام تمرین ${exerciseIndex + 1} در روز ${day.dayNumber} را وارد کنید.`;
        }

        if (
          exercise.sets !== "" &&
          (!Number.isInteger(Number(exercise.sets)) ||
            Number(exercise.sets) < 1)
        ) {
          return `تعداد ست تمرین ${exerciseIndex + 1} در روز ${day.dayNumber} معتبر نیست.`;
        }

        if (
          exercise.reps !== "" &&
          (!Number.isInteger(Number(exercise.reps)) ||
            Number(exercise.reps) < 1)
        ) {
          return `تعداد تکرار تمرین ${exerciseIndex + 1} در روز ${day.dayNumber} معتبر نیست.`;
        }

        if (
          exercise.load !== "" &&
          (!Number.isFinite(Number(exercise.load)) ||
            Number(exercise.load) < 0)
        ) {
          return `وزنه تمرین ${exerciseIndex + 1} در روز ${day.dayNumber} معتبر نیست.`;
        }

        if (
          exercise.restSeconds !== "" &&
          (!Number.isInteger(
            Number(exercise.restSeconds)
          ) ||
            Number(exercise.restSeconds) < 0)
        ) {
          return `زمان استراحت تمرین ${exerciseIndex + 1} در روز ${day.dayNumber} معتبر نیست.`;
        }
      }
    }

    return "";
  }

  // --------------------------------------------------
  // ذخیره تغییرات
  // --------------------------------------------------

  async function submit(event) {
    event.preventDefault();

    if (locked) {
      setError(
        `این برنامه به ${assignedCount} شاگرد اختصاص داده شده و امکان ویرایش آن وجود ندارد.`
      );
      return;
    }

    const validationError = validateForm();

    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError("");

    const payload = {
      title: form.title.trim(),
      goal: form.goal.trim() || null,
      description: form.description.trim() || null,
      coachId: Number(form.coachId),
      daysPerWeek: Number(form.daysPerWeek),
      visibility: form.visibility,
      ...planPricePayload(price),

      days: days.map((day) => ({
        dayNumber: day.dayNumber,

        exercises: day.exercises.map(
          (exercise, index) => ({
            name: exercise.name.trim(),
            muscleGroup:
              exercise.muscleGroup.trim() || null,

            sets:
              exercise.sets !== ""
                ? Number(exercise.sets)
                : null,

            reps:
              exercise.reps !== ""
                ? Number(exercise.reps)
                : null,

            load:
              exercise.load !== ""
                ? Number(exercise.load)
                : null,

            restSeconds:
              exercise.restSeconds !== ""
                ? Number(exercise.restSeconds)
                : null,

            notes:
              exercise.notes.trim() || null,

            rpe:
              exercise.rpe !== "" ? Number(exercise.rpe) : null,

            intensityPercent:
              exercise.intensityPercent !== ""
                ? Number(exercise.intensityPercent)
                : null,

            linkGroup: exercise.linkGroup || null,
            linkType: exercise.linkType || null,

            order: index + 1,
          })
        ),
      })),
    };

    try {
      const res = await fetch(
        `/api/workout-plans/${planId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.error || "خطا در ویرایش برنامه."
        );
      }

      router.push(`/workout-plans/${planId}`);
      router.refresh();
    } catch (err) {
      setError(
        err.message || "خطا در ذخیره تغییرات برنامه."
      );
      setSaving(false);
    }
  }

  // --------------------------------------------------
  // Loading
  // --------------------------------------------------

  if (loading) {
    return (
      <div
        dir="rtl"
        className="mx-auto max-w-6xl space-y-6"
      >
        <Button
          href="/workout-plans"
          variant="ghost"
          icon={<ArrowRight size={17} />}
        >
          بازگشت به برنامه‌ها
        </Button>

        <Card>
          <div className="py-16 text-center">
            <p className="text-sm font-bold text-text-muted">
              در حال دریافت اطلاعات برنامه...
            </p>
          </div>
        </Card>
      </div>
    );
  }

  // --------------------------------------------------
  // Locked state
  // --------------------------------------------------

  if (locked) {
    return (
      <div
        dir="rtl"
        className="mx-auto max-w-6xl space-y-6"
      >
        <Button
          href={`/workout-plans/${planId}`}
          variant="ghost"
          icon={<ArrowRight size={17} />}
        >
          بازگشت به برنامه
        </Button>

        <SectionHeader
          eyebrow="WORKOUT PLAN"
          title="ویرایش برنامه تمرینی"
          description="این برنامه در حال استفاده است و اطلاعات اصلی آن قابل تغییر نیست."
        />

        <Alert variant="danger">
          <div className="flex items-start gap-3">
            <Lock
              size={18}
              className="mt-0.5 shrink-0"
            />

            <div>
              <p className="font-extrabold">
                برنامه قفل شده است
              </p>

              <p className="mt-1 text-sm">
                این برنامه به {assignedCount} شاگرد اختصاص داده
                شده است. برای جلوگیری از تغییر برنامه‌ای که در
                حال استفاده است، امکان ویرایش، حذف و تغییر وضعیت
                آن وجود ندارد.
              </p>
            </div>
          </div>
        </Alert>

        <Card>
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-50 text-primary-700">
              <Lock size={28} />
            </div>

            <h2 className="mt-5 text-lg font-extrabold text-text">
              این برنامه قابل ویرایش نیست
            </h2>

            <p className="mt-2 max-w-md text-sm font-bold leading-7 text-text-muted">
              اگر لازم است برنامه متفاوتی برای شاگرد ایجاد
              کنید، از همین قالب یک برنامه جدید بسازید.
            </p>

            {/* حتی برنامه‌ی قفل‌شده را می‌شود خصوصی/عمومی کرد؛ شاگردان با «کپی» کار می‌کنند */}
            <div className="mt-8 w-full max-w-xl text-right">
              <VisibilityPicker
                value={form.visibility}
                disabled={saving}
                onChange={async (value) => {
                  const previous = form.visibility;
                  change("visibility", value);
                  setSaving(true);
                  setError("");
                  try {
                    const res = await fetch(`/api/workout-plans/${planId}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ visibility: value }),
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error || "خطا در تغییر سطح دسترسی.");
                  } catch (err) {
                    change("visibility", previous);
                    setError(err.message);
                  } finally {
                    setSaving(false);
                  }
                }}
              />
            </div>

            <div className="mt-6">
              <Button
                href={`/workout-plans/${planId}`}
                variant="secondary"
              >
                مشاهده برنامه
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  // --------------------------------------------------
  // Main UI
  // --------------------------------------------------

  return (
    <div
      dir="rtl"
      className="mx-auto max-w-6xl space-y-6"
    >
      <Button
        href={`/workout-plans/${planId}`}
        variant="ghost"
        icon={<ArrowRight size={17} />}
      >
        بازگشت به برنامه
      </Button>

      <SectionHeader
        eyebrow="EDIT WORKOUT PLAN"
        title="ویرایش برنامه تمرینی"
        description="مشخصات برنامه و جزئیات تمرین‌های آن را ویرایش کنید."
      />

      {assignedCount > 0 && (
        <Alert variant="info">
          این برنامه یک «قالب» است و به {Number(assignedCount).toLocaleString("fa-IR")} شاگرد اختصاص داده شده.
          هر شاگرد کپی مستقل خودش را دارد؛ تغییرات شما فقط روی اختصاص‌های بعدی اثر می‌گذارد و برنامه‌ی شاگردان فعلی تغییر نمی‌کند.
        </Alert>
      )}

      {error && (
        <Alert variant="danger">
          {error}
        </Alert>
      )}

      <Card>
        <form
          onSubmit={submit}
          className="space-y-8"
        >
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
            <Field
              label="نام برنامه"
              required
            >
              <Input
                value={form.title}
                onChange={(e) =>
                  change("title", e.target.value)
                }
                placeholder="مثلاً عضله‌سازی A"
                required
              />
            </Field>

            <Field label="هدف برنامه">
              <Input
                value={form.goal}
                onChange={(e) =>
                  change("goal", e.target.value)
                }
                placeholder="مثلاً عضله‌سازی"
              />
            </Field>

            <Field
              label="مربی"
              required
            >
              <select
                value={form.coachId}
                onChange={(e) =>
                  change("coachId", e.target.value)
                }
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
                  <option
                    key={coach.id}
                    value={coach.id}
                  >
                    {coach.firstname} {coach.lastname}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              label="تعداد روز تمرین در هفته"
              required
            >
              <select
                value={form.daysPerWeek}
                onChange={(e) =>
                  change(
                    "daysPerWeek",
                    e.target.value
                  )
                }
                required
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold outline-none transition focus:border-primary-500"
              >
                {WEEK_DAYS.map((count) => (
                  <option
                    key={count}
                    value={count}
                  >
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
              onChange={(e) =>
                change(
                  "description",
                  e.target.value
                )
              }
              placeholder="توضیحات کلی درباره این قالب برنامه..."
            />
          </Field>

          {/* روزهای برنامه */}

          <div className="space-y-5 border-t border-border pt-6">
            <SectionHeader
              eyebrow="WEEKLY PROGRAM"
              title={`${form.daysPerWeek} روز تمرین`}
              description="برای هر روز تمرین‌ها را همراه با ست، تکرار، وزنه، عضله هدف و زمان استراحت وارد کنید."
            />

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
                            سوپرست/تری‌ست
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
                          لینک سوپرست/دراپ‌ست/تری‌ست
                        </button>
                      )}
                    </div>
                  </div>

                  {/* تمرین‌ها */}

                  <div className="space-y-5">
                    {(() => {
                      const groupNumbers = getGroupNumbers(day);
                      return day.exercises.map(
                      (
                        exercise,
                        exerciseIndex
                      ) => (
                        <div
                          key={
                            exercise.id ??
                            `${day.dayNumber}-${exerciseIndex}`
                          }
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
                                  تمرین{" "}
                                  {exerciseIndex + 1}
                                </h3>

                                <p className="text-xs font-bold text-text-muted">
                                  مشخصات تمرین
                                </p>
                              </div>

                              {exercise.linkGroup && (
                                <span className="flex items-center gap-1 rounded-full bg-primary-50 px-2.5 py-1 text-[11px] font-extrabold text-primary-700">
                                  {getLinkGroupLabel(exercise.linkType, day.exercises.filter((e) => e.linkGroup === exercise.linkGroup).length)} {groupNumbers[exercise.linkGroup]}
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

                            {day.exercises.length >
                              1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  removeExercise(
                                    dayIndex,
                                    exerciseIndex
                                  )
                                }
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border text-text-muted transition hover:border-danger/30 hover:text-danger"
                                aria-label="حذف تمرین"
                              >
                                <Trash2
                                  size={16}
                                />
                              </button>
                            )}
                          </div>

                          {/* نام و عضله */}

                          <div className="grid gap-4 md:grid-cols-2">
                            <Field
                              label="نام تمرین"
                              required
                            >
                              <Input
                                value={
                                  exercise.name
                                }
                                onChange={(e) =>
                                  changeExercise(
                                    dayIndex,
                                    exerciseIndex,
                                    "name",
                                    e.target.value
                                  )
                                }
                                placeholder="مثلاً پرس سینه"
                                required
                              />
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
                                value={
                                  exercise.sets
                                }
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
                                value={
                                  exercise.reps
                                }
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
                                value={
                                  exercise.load
                                }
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
                                value={
                                  exercise.restSeconds
                                }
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
                                value={
                                  exercise.notes
                                }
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
                      )
                    );
                    })()}
                  </div>

                  {/* افزودن تمرین */}

                  <Button
                    type="button"
                    variant="secondary"
                    icon={<Plus size={16} />}
                    className="mt-5"
                    onClick={() =>
                      addExercise(dayIndex)
                    }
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
              ذخیره تغییرات
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
