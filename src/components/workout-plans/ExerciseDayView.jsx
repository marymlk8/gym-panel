import { Fragment } from "react";
import { Dumbbell, Link2 } from "lucide-react";
import {
  buildExerciseBlocks,
  getLinkGroupLabel,
  muscleGroupLabel,
  faNumber,
  computeDaySummary,
  formatRestDuration,
} from "@/lib/workout/workoutPlanDisplay.js";

const LINK_BADGE_STYLES = {
  SUPERSET:
    "bg-[var(--surface-muted)] text-[var(--primary-800)] border-[var(--border-soft)]",
  DROPSET:
    "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25",
};

function ExerciseRow({ exercise, index, dense }) {
  return (
    <tr
      style={{
        backgroundColor: "var(--surface)",
        borderColor: "var(--border-soft)",
      }}
      className="transition-colors hover:bg-[var(--surface-muted)]"
    >
      {/* شماره حرکت */}
      <td className="px-4 py-4 text-center align-top">
        <div
          style={{
            backgroundColor: "var(--surface-muted)",
            color: "var(--text-muted)",
          }}
          className="mx-auto flex h-8 w-8 items-center justify-center rounded-xl text-xs font-extrabold"
        >
          {faNumber(exercise.order || index + 1)}
        </div>
      </td>

      {/* نام تمرین */}
      <td className="px-4 py-4 align-top">
        <div className="flex items-center gap-3">
          {!dense && (
            <div
              style={{
                backgroundColor: "var(--surface-muted)",
                color: "var(--primary-800)",
              }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-xs"
            >
              <Dumbbell size={17} />
            </div>
          )}
          <div className="min-w-0">
            <div
              style={{ color: "var(--foreground)" }}
              className="text-sm font-extrabold"
            >
              {exercise.name || "بدون نام"}
            </div>
          </div>
        </div>
      </td>

      {/* عضله هدف */}
      <td className="px-4 py-4 align-top">
        {exercise.muscleGroup ? (
          <span
            style={{
              backgroundColor: "var(--surface-muted)",
              color: "var(--primary-800)",
              borderColor: "var(--border-soft)",
            }}
            className="inline-flex whitespace-nowrap rounded-full border px-3 py-1 text-[11px] font-extrabold"
          >
            {muscleGroupLabel(exercise.muscleGroup)}
          </span>
        ) : (
          <span style={{ color: "var(--text-muted)" }} className="text-xs font-bold">
            —
          </span>
        )}
      </td>

      {/* ست */}
      <td className="px-4 py-4 text-center align-top">
        <TableValue value={faNumber(exercise.sets)} />
      </td>

      {/* تکرار */}
      <td className="px-4 py-4 text-center align-top">
        <TableValue value={faNumber(exercise.reps)} />
      </td>

      {/* وزنه */}
      <td className="px-4 py-4 text-center align-top">
        {exercise.load !== null && exercise.load !== undefined && exercise.load !== "" ? (
          <div
            style={{
              backgroundColor: "var(--surface-muted)",
              borderColor: "var(--border-soft)",
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5"
          >
            <span
              style={{ color: "var(--foreground)" }}
              className="text-sm font-extrabold"
            >
              {faNumber(exercise.load)}
            </span>
            <span
              style={{ color: "var(--text-muted)" }}
              className="text-[11px] font-bold"
            >
              کیلو
            </span>
          </div>
        ) : (
          <span style={{ color: "var(--text-muted)" }} className="text-xs font-bold">
            —
          </span>
        )}
      </td>

      {/* استراحت */}
      <td className="px-4 py-4 text-center align-top">
        {exercise.restSeconds !== null && exercise.restSeconds !== undefined && exercise.restSeconds !== "" ? (
          <div
            style={{ color: "var(--foreground)" }}
            className="whitespace-nowrap text-sm font-extrabold"
          >
            {faNumber(exercise.restSeconds)}
            <span
              style={{ color: "var(--text-muted)" }}
              className="mr-1 text-[11px] font-bold"
            >
              ثانیه
            </span>
          </div>
        ) : (
          <span style={{ color: "var(--text-muted)" }} className="text-xs font-bold">
            —
          </span>
        )}
      </td>

      {/* RPE */}
      <td className="px-4 py-4 text-center align-top">
        {exercise.rpe !== null && exercise.rpe !== undefined && exercise.rpe !== "" ? (
          <TableValue value={faNumber(exercise.rpe)} />
        ) : (
          <span style={{ color: "var(--text-muted)" }} className="text-xs font-bold">
            —
          </span>
        )}
      </td>

      {/* شدت */}
      <td className="px-4 py-4 text-center align-top">
        {exercise.intensityPercent !== null && exercise.intensityPercent !== undefined && exercise.intensityPercent !== "" ? (
          <span
            style={{ color: "var(--foreground)" }}
            className="text-sm font-extrabold"
          >
            %{faNumber(exercise.intensityPercent)}
          </span>
        ) : (
          <span style={{ color: "var(--text-muted)" }} className="text-xs font-bold">
            —
          </span>
        )}
      </td>

      {/* توضیحات */}
      <td className="px-4 py-4 align-top">
        {exercise.notes ? (
          <p
            style={{ color: "var(--foreground)" }}
            className="max-w-[260px] text-xs font-medium leading-6"
          >
            {exercise.notes}
          </p>
        ) : (
          <span style={{ color: "var(--text-muted)" }} className="text-xs font-bold">
            —
          </span>
        )}
      </td>
    </tr>
  );
}

function TableValue({ value }) {
  const isDash = value === "—";
  return (
    <span
      style={{
        backgroundColor: "var(--surface-muted)",
        borderColor: "var(--border-soft)",
        color: isDash ? "var(--text-muted)" : "var(--foreground)",
      }}
      className="inline-flex min-w-10 items-center justify-center rounded-xl border px-3 py-1.5 text-sm font-extrabold"
    >
      {value}
    </span>
  );
}

const HEAD_CELLS = [
  ["#", "w-14"],
  ["نام تمرین", "min-w-[200px]"],
  ["عضله هدف", "min-w-[120px]"],
  ["ست", "w-20"],
  ["تکرار", "w-20"],
  ["وزنه", "w-24"],
  ["استراحت", "w-28"],
  ["RPE", "w-16"],
  ["شدت", "w-16"],
  ["توضیحات", "min-w-[200px]"],
];

/**
 * جدول تمرین‌های یک روز، با گروه‌بندی بصری سوپرست/دراپ‌ست/تری‌ست.
 */
export function ExerciseDayTable({ exercises = [], dense = false }) {
  if (!exercises.length) {
    return (
      <div
        style={{ color: "var(--text-muted)" }}
        className="px-5 py-8 text-center text-xs font-bold"
      >
        برای این روز هنوز تمرینی ثبت نشده است.
      </div>
    );
  }

  const blocks = buildExerciseBlocks(exercises);

  return (
    <div className={dense ? "overflow-hidden" : "overflow-x-auto"}>
      <table className={`w-full border-collapse ${dense ? "" : "min-w-[1100px]"} text-sm print:text-xs`}>
        <thead>
          <tr
            style={{
              backgroundColor: "var(--surface-muted)",
              borderColor: "var(--border-soft)",
            }}
            className="border-b"
          >
            {HEAD_CELLS.map(([label, width]) => (
              <th
                key={label}
                style={{ color: "var(--text-muted)" }}
                className={`${width} px-4 py-3.5 text-[11px] font-extrabold ${
                  label === "نام تمرین" || label === "عضله هدف" || label === "توضیحات"
                    ? "text-right"
                    : "text-center"
                }`}
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>

        <tbody style={{ borderColor: "var(--border-soft)" }} className="divide-y">
          {blocks.map((block, blockIndex) => {
            if (block.type === "single") {
              return (
                <ExerciseRow
                  key={block.exercise.id || `single-${blockIndex}`}
                  exercise={block.exercise}
                  index={blockIndex}
                  dense={dense}
                />
              );
            }

            const badgeStyle =
              LINK_BADGE_STYLES[block.linkType] ||
              "bg-[var(--surface-muted)] text-[var(--foreground)] border-[var(--border-soft)]";
            const label = getLinkGroupLabel(block.linkType, block.exercises.length);

            return (
              <Fragment key={`group-${blockIndex}`}>
                <tr
                  style={{
                    backgroundColor: "var(--surface-muted)",
                    borderColor: "var(--border-soft)",
                  }}
                  className="bg-opacity-50"
                >
                  <td colSpan={HEAD_CELLS.length} className="px-4 py-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold ${badgeStyle}`}
                    >
                      <Link2 size={12} />
                      {label} {faNumber(block.groupIndex)} · {faNumber(block.exercises.length)} حرکت پشت‌سرهم، بدون استراحت میان آن‌ها
                    </span>
                  </td>
                </tr>
                {block.exercises.map((exercise, i) => (
                  <ExerciseRow
                    key={exercise.id || `group-${blockIndex}-${i}`}
                    exercise={exercise}
                    index={i}
                    dense={dense}
                  />
                ))}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * خلاصه‌ی بار تمرینی یک روز (تعداد ست، حجم تخمینی، زمان استراحت مجموع).
 */
export function DaySummaryBar({ exercises = [] }) {
  const summary = computeDaySummary(exercises);

  const pillStyle = {
    backgroundColor: "var(--surface-muted)",
    borderColor: "var(--border-soft)",
    color: "var(--text-muted)",
  };

  return (
    <div className="flex flex-wrap gap-2 text-[11px] font-bold">
      <span style={pillStyle} className="rounded-full border px-3 py-1">
        {faNumber(summary.exerciseCount)} تمرین
      </span>
      <span style={pillStyle} className="rounded-full border px-3 py-1">
        {faNumber(summary.totalSets)} ست
      </span>
      {summary.totalVolume !== null && (
        <span style={pillStyle} className="rounded-full border px-3 py-1">
          حجم تخمینی: {faNumber(Math.round(summary.totalVolume))} کیلوگرم
        </span>
      )}
      <span style={pillStyle} className="rounded-full border px-3 py-1">
        مجموع استراحت: {formatRestDuration(summary.totalRestSeconds)}
      </span>
    </div>
  );
}
