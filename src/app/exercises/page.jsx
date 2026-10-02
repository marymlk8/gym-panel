"use client";

import { useEffect, useMemo, useState } from "react";
import { Dumbbell, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import {
  Alert,
  Button,
  Card,
  Field,
  Input,
  SectionHeader,
} from "@/components/ui";
import { MUSCLE_GROUPS, MUSCLE_GROUP_LABELS } from "@/lib/workout/muscleGroups";

function emptyForm() {
  return { name: "", muscleGroup: "OTHER" };
}

export default function ExercisesPage() {
  const [exercises, setExercises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [muscleFilter, setMuscleFilter] = useState("");

  const [form, setForm] = useState(emptyForm());
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(emptyForm());
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingId, setDeletingId] = useState(null);

  async function loadExercises() {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (muscleFilter) params.set("muscleGroup", muscleFilter);

      const res = await fetch(`/api/exercises?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "خطا در دریافت بانک حرکات.");
      }

      setExercises(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
      setExercises([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      loadExercises();
    }, 250);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, muscleFilter]);

  async function handleCreate(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    const name = form.name.trim();
    if (!name) {
      setError("نام حرکت الزامی است.");
      return;
    }

    setCreating(true);

    try {
      const res = await fetch("/api/exercises", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, muscleGroup: form.muscleGroup }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "خطا در ثبت حرکت جدید.");
      }

      setForm(emptyForm());
      setNotice(`حرکت «${data.name}» با موفقیت ثبت شد.`);
      loadExercises();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  function startEdit(exercise) {
    setError("");
    setNotice("");
    setEditingId(exercise.id);
    setEditForm({ name: exercise.name, muscleGroup: exercise.muscleGroup });
  }

  function cancelEdit() {
    setEditingId(null);
    setEditForm(emptyForm());
  }

  async function handleUpdate(id) {
    const name = editForm.name.trim();

    if (!name) {
      setError("نام حرکت الزامی است.");
      return;
    }

    setSavingEdit(true);
    setError("");
    setNotice("");

    try {
      const res = await fetch(`/api/exercises/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, muscleGroup: editForm.muscleGroup }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "خطا در ویرایش حرکت.");
      }

      setNotice("حرکت با موفقیت ویرایش شد.");
      setEditingId(null);
      loadExercises();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete(exercise) {
    const confirmed = window.confirm(
      `آیا از حذف «${exercise.name}» از بانک حرکات مطمئن هستید؟ برنامه‌های تمرینی قبلی که از این حرکت استفاده کرده‌اند حذف نمی‌شوند، فقط ارتباطشان با بانک قطع می‌شود.`
    );

    if (!confirmed) return;

    setDeletingId(exercise.id);
    setError("");
    setNotice("");

    try {
      const res = await fetch(`/api/exercises/${exercise.id}`, {
        method: "DELETE",
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "خطا در حذف حرکت.");
      }

      setNotice(`حرکت «${exercise.name}» حذف شد.`);
      setExercises((current) => current.filter((ex) => ex.id !== exercise.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingId(null);
    }
  }

  const grouped = useMemo(() => {
    const map = new Map();
    exercises.forEach((ex) => {
      const key = ex.muscleGroup || "OTHER";
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(ex);
    });
    return map;
  }, [exercises]);

  return (
    <div dir="rtl" className="mx-auto max-w-5xl space-y-6">
      <SectionHeader
        eyebrow="EXERCISE LIBRARY"
        title="بانک حرکات"
        description="حرکاتی که اینجا ثبت می‌کنید، هنگام ساخت برنامه تمرینی قابل انتخاب هستند."
      />

      {error && <Alert variant="danger">{error}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}

      {/* افزودن حرکت جدید */}
      <Card>
        <h2 className="mb-4 flex items-center gap-2 text-sm font-extrabold text-[var(--foreground)]">
          <Plus size={16} className="text-[var(--primary)]" />
          افزودن حرکت جدید
        </h2>

        <form
          onSubmit={handleCreate}
          className="grid gap-4 sm:grid-cols-[1fr_220px_auto] sm:items-end"
        >
          <Field label="نام حرکت" required>
            <Input
              value={form.name}
              onChange={(e) =>
                setForm((c) => ({ ...c, name: e.target.value }))
              }
              placeholder="مثلاً پرس سینه هالتر"
            />
          </Field>

          <Field label="گروه عضلانی">
            <select
              value={form.muscleGroup}
              onChange={(e) =>
                setForm((c) => ({ ...c, muscleGroup: e.target.value }))
              }
              className="w-full rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-3 py-2.5 text-sm font-bold text-[var(--foreground)] outline-none transition focus:border-[var(--primary)]"
            >
              {MUSCLE_GROUPS.map((mg) => (
                <option key={mg} value={mg} className="bg-[var(--surface)] text-[var(--foreground)]">
                  {MUSCLE_GROUP_LABELS[mg]}
                </option>
              ))}
            </select>
          </Field>

          <Button type="submit" loading={creating} icon={<Plus size={16} />}>
            افزودن
          </Button>
        </form>
      </Card>

      {/* جستجو و فیلتر */}
      <Card>
        <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
          <div className="relative">
            <Search
              size={17}
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی نام حرکت..."
              className="pr-10"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-rose-500 transition-colors"
                aria-label="پاک کردن جستجو"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <select
            value={muscleFilter}
            onChange={(e) => setMuscleFilter(e.target.value)}
            className="w-full rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)] px-4 py-3.5 text-sm font-bold text-[var(--foreground)] outline-none transition focus:border-[var(--primary)]"
          >
            <option value="" className="bg-[var(--surface)] text-[var(--foreground)]">همه گروه‌های عضلانی</option>
            {MUSCLE_GROUPS.map((mg) => (
              <option key={mg} value={mg} className="bg-[var(--surface)] text-[var(--foreground)]">
                {MUSCLE_GROUP_LABELS[mg]}
              </option>
            ))}
          </select>
        </div>

        <p className="mt-3 text-xs font-bold text-[var(--text-muted)]">
          {loading
            ? "در حال دریافت..."
            : `${exercises.length} حرکت پیدا شد`}
        </p>
      </Card>

      {/* لیست حرکات */}
      <Card padding="p-0">
        {loading ? (
          <div className="py-14 text-center text-sm font-bold text-[var(--text-muted)]">
            در حال دریافت اطلاعات...
          </div>
        ) : exercises.length === 0 ? (
          <div className="py-14 text-center text-sm font-bold text-[var(--text-muted)]">
            <Dumbbell size={28} className="mx-auto mb-3 text-[var(--text-muted)]/40" />
            حرکتی پیدا نشد.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-soft)]">
            {[...grouped.entries()].map(([group, items]) => (
              <div key={group}>
                <div className="bg-[var(--surface-muted)]/80 px-5 py-2.5 text-[11px] font-extrabold text-[var(--text-muted)] border-y border-[var(--border-soft)] first:border-t-0">
                  {MUSCLE_GROUP_LABELS[group] || group} ({items.length})
                </div>

                {items.map((exercise) => (
                  <div
                    key={exercise.id}
                    className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-[var(--surface-muted)]/40 transition-colors"
                  >
                    {editingId === exercise.id ? (
                      <div className="grid w-full gap-3 sm:grid-cols-[1fr_200px_auto_auto] sm:items-center">
                        <Input
                          value={editForm.name}
                          onChange={(e) =>
                            setEditForm((c) => ({
                              ...c,
                              name: e.target.value,
                            }))
                          }
                          autoFocus
                        />

                        <select
                          value={editForm.muscleGroup}
                          onChange={(e) =>
                            setEditForm((c) => ({
                              ...c,
                              muscleGroup: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-3 py-2.5 text-sm font-bold text-[var(--foreground)] outline-none transition focus:border-[var(--primary)]"
                        >
                          {MUSCLE_GROUPS.map((mg) => (
                            <option key={mg} value={mg} className="bg-[var(--surface)] text-[var(--foreground)]">
                              {MUSCLE_GROUP_LABELS[mg]}
                            </option>
                          ))}
                        </select>

                        <Button
                          type="button"
                          size="sm"
                          loading={savingEdit}
                          onClick={() => handleUpdate(exercise.id)}
                        >
                          ذخیره
                        </Button>

                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={cancelEdit}
                        >
                          انصراف
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                            <Dumbbell size={16} />
                          </div>
                          <span className="text-sm font-bold text-[var(--foreground)]">
                            {exercise.name}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(exercise)}
                            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-soft)] text-[var(--text-muted)] transition hover:border-[var(--primary-border)] hover:text-[var(--primary)] hover:bg-[var(--surface-muted)]"
                            aria-label="ویرایش حرکت"
                          >
                            <Pencil size={15} />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(exercise)}
                            disabled={deletingId === exercise.id}
                            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-soft)] text-[var(--text-muted)] transition hover:border-rose-500/30 hover:text-rose-500 hover:bg-rose-500/10 disabled:opacity-40"
                            aria-label="حذف حرکت"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
