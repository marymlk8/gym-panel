import { Fragment } from "react";
import { Dumbbell, Link2 } from "lucide-react";
import {
  buildExerciseBlocks,
  getLinkGroupLabel,
  muscleGroupLabel,
  faNumber,
  computeDaySummary,
  formatRestDuration,
} from "@/lib/workoutPlanDisplay";

const LINK_BADGE_STYLES = {
  SUPERSET: "bg-primary-50 text-primary-700 border-primary-200",
  DROPSET: "bg-amber-50 text-amber-700 border-amber-200",
};

function ExerciseRow({ exercise, index, dense }) {
  return (
    <tr className="bg-white transition hover:bg-neutral-50">
      <td className="px-4 py-4 text-center align-top">
        <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-100 text-xs font-black text-text-muted">
          {faNumber(exercise.order || index + 1)}
        </div>
      </td>

      <td className="px-4 py-4 align-top">
        <div className="flex items-center gap-3">
          {!dense && (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-premium-50 text-premium-600">
              <Dumbbell size={17} />
            </div>
          )}
          <div className="min-w-0">
            <div className="text-sm font-black text-text">{exercise.name || "بدون نام"}</div>
          </div>
        </div>
      </td>

      <td className="px-4 py-4 align-top">
        {exercise.muscleGroup ? (
          <span className="inline-flex whitespace-nowrap rounded-full bg-primary-50 px-3 py-1.5 text-[11px] font-black text-primary-700">
            {muscleGroupLabel(exercise.muscleGroup)}
          </span>
        ) : (
          <span className="text-xs font-bold text-text-muted">—</span>
        )}
      </td>

      <td className="px-4 py-4 text-center align-top">
        <TableValue value={faNumber(exercise.sets)} />
      </td>

      <td className="px-4 py-4 text-center align-top">
        <TableValue value={faNumber(exercise.reps)} />
      </td>

      <td className="px-4 py-4 text-center align-top">
        {exercise.load !== null && exercise.load !== undefined && exercise.load !== "" ? (
          <div className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-neutral-100 px-3 py-2">
            <span className="text-sm font-black text-text">{faNumber(exercise.load)}</span>
            <span className="text-[10px] font-bold text-text-muted">کیلو</span>
          </div>
        ) : (
          <span className="text-xs font-bold text-text-muted">—</span>
        )}
      </td>

      <td className="px-4 py-4 text-center align-top">
        {exercise.restSeconds !== null && exercise.restSeconds !== undefined && exercise.restSeconds !== "" ? (
          <div className="whitespace-nowrap text-sm font-black text-text">
            {faNumber(exercise.restSeconds)}
            <span className="mr-1 text-[10px] font-bold text-text-muted">ثانیه</span>
          </div>
        ) : (
          <span className="text-xs font-bold text-text-muted">—</span>
        )}
      </td>

      <td className="px-4 py-4 text-center align-top">
        {exercise.rpe !== null && exercise.rpe !== undefined && exercise.rpe !== "" ? (
          <TableValue value={faNumber(exercise.rpe)} />
        ) : (
          <span className="text-xs font-bold text-text-muted">—</span>
        )}
      </td>

      <td className="px-4 py-4 text-center align-top">
        {exercise.intensityPercent !== null && exercise.intensityPercent !== undefined && exercise.intensityPercent !== "" ? (
          <span className="text-sm font-black text-text">%{faNumber(exercise.intensityPercent)}</span>
        ) : (
          <span className="text-xs font-bold text-text-muted">—</span>
        )}
      </td>

      <td className="px-4 py-4 align-top">
        {exercise.notes ? (
          <p className="max-w-[260px] text-xs font-bold leading-6 text-text">{exercise.notes}</p>
        ) : (
          <span className="text-xs font-bold text-text-muted">—</span>
        )}
      </td>
    </tr>
  );
}

function TableValue({ value }) {
  return (
    <span
      className={`inline-flex min-w-10 items-center justify-center rounded-lg px-3 py-2 text-sm font-black ${
        value === "—" ? "bg-neutral-50 text-text-muted" : "bg-neutral-100 text-text"
      }`}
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
      <div className="px-5 py-8 text-center text-xs font-bold text-text-muted">
        برای این روز هنوز تمرینی ثبت نشده است.
      </div>
    );
  }

  const blocks = buildExerciseBlocks(exercises);

  return (
    <div className={dense ? "overflow-hidden" : "overflow-x-auto"}>
      <table className={`w-full border-collapse ${dense ? "" : "min-w-[1100px]"} text-sm print:text-xs`}>
        <thead>
          <tr className="border-b border-border bg-white">
            {HEAD_CELLS.map(([label, width]) => (
              <th
                key={label}
                className={`${width} px-4 py-4 text-[11px] font-black text-text-muted ${
                  label === "نام تمرین" || label === "عضله هدف" || label === "توضیحات" ? "text-right" : "text-center"
                }`}
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>

        <tbody className="divide-y divide-border">
          {blocks.map((block, blockIndex) => {
            if (block.type === "single") {
              return (
                <ExerciseRow key={block.exercise.id || `single-${blockIndex}`} exercise={block.exercise} index={blockIndex} dense={dense} />
              );
            }

            const badgeStyle = LINK_BADGE_STYLES[block.linkType] || "bg-neutral-100 text-neutral-700 border-neutral-200";
            const label = getLinkGroupLabel(block.linkType, block.exercises.length);

            return (
              <Fragment key={`group-${blockIndex}`}>
                <tr className="bg-neutral-50/70">
                  <td colSpan={HEAD_CELLS.length} className="px-4 py-2">
                    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-black ${badgeStyle}`}>
                      <Link2 size={12} />
                      {label} {faNumber(block.groupIndex)} · {faNumber(block.exercises.length)} حرکت پشت‌سرهم، بدون استراحت میان آن‌ها
                    </span>
                  </td>
                </tr>
                {block.exercises.map((exercise, i) => (
                  <ExerciseRow key={exercise.id || `group-${blockIndex}-${i}`} exercise={exercise} index={i} dense={dense} />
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

  return (
    <div className="flex flex-wrap gap-2 text-[11px] font-bold text-text-muted">
      <span className="rounded-full bg-neutral-100 px-3 py-1">
        {faNumber(summary.exerciseCount)} تمرین
      </span>
      <span className="rounded-full bg-neutral-100 px-3 py-1">
        {faNumber(summary.totalSets)} ست
      </span>
      {summary.totalVolume !== null && (
        <span className="rounded-full bg-neutral-100 px-3 py-1">
          حجم تخمینی: {faNumber(Math.round(summary.totalVolume))} کیلوگرم
        </span>
      )}
      <span className="rounded-full bg-neutral-100 px-3 py-1">
        مجموع استراحت: {formatRestDuration(summary.totalRestSeconds)}
      </span>
    </div>
  );
}
