import { MUSCLE_GROUP_LABELS, LINK_TYPE_LABELS } from "@/lib/workout/muscleGroups";

/**
 * تمرین‌های یک روز را بر اساس linkGroup به بلوک‌های نمایشی تبدیل می‌کند.
 * هر بلوک یا یک تمرین تکی است، یا مجموعه‌ای از تمرین‌های لینک‌شده
 * (سوپرست / دراپ‌ست / تری‌ست / جاینت‌ست).
 *
 * خروجی: آرایه‌ای از { type: "single", exercise } یا { type: "group", linkType, exercises, groupIndex }
 */
export function buildExerciseBlocks(exercises = []) {
  const blocks = [];
  const groupIndexByKey = new Map();
  const blockByGroupKey = new Map();

  exercises.forEach((exercise) => {
    if (!exercise.linkGroup) {
      blocks.push({ type: "single", exercise });
      return;
    }

    const key = exercise.linkGroup;

    if (!blockByGroupKey.has(key)) {
      const groupIndex = groupIndexByKey.size + 1;
      groupIndexByKey.set(key, groupIndex);

      const block = {
        type: "group",
        linkType: exercise.linkType,
        groupIndex,
        exercises: [],
      };

      blockByGroupKey.set(key, block);
      blocks.push(block);
    }

    blockByGroupKey.get(key).exercises.push(exercise);
  });

  return blocks;
}

/**
 * برچسب نمایشی گروه لینک‌شده را برمی‌گرداند.
 * سوپرست با ۲ تمرین => «سوپرست»
 * سوپرست با ۳ تمرین => «تری‌ست»
 * سوپرست با ۴ یا بیشتر => «جاینت‌ست»
 * دراپ‌ست همیشه => «دراپ‌ست»
 */
export function getLinkGroupLabel(linkType, exerciseCount) {
  if (linkType === "DROPSET") {
    return LINK_TYPE_LABELS.DROPSET;
  }

  if (linkType === "SUPERSET") {
    if (exerciseCount >= 4) return "جاینت‌ست";
    if (exerciseCount === 3) return "تری‌ست";
    return LINK_TYPE_LABELS.SUPERSET;
  }

  return LINK_TYPE_LABELS[linkType] || "لینک‌شده";
}

export function muscleGroupLabel(value) {
  if (!value) return null;
  return MUSCLE_GROUP_LABELS[value] || value;
}

const faNumber = (value) =>
  value === null || value === undefined || value === ""
    ? "—"
    : Number(value).toLocaleString("fa-IR");

export { faNumber };

/**
 * خلاصه‌ی بار تمرینی یک روز را حساب می‌کند:
 * تعداد تمرین، مجموع ست‌ها، حجم تخمینی (ست × تکرار × وزنه برای تمرین‌هایی که وزنه دارند)
 * و مجموع زمان استراحت بین ست‌ها.
 */
export function computeDaySummary(exercises = []) {
  let totalSets = 0;
  let totalVolume = 0;
  let hasVolume = false;
  let totalRestSeconds = 0;

  exercises.forEach((exercise) => {
    const sets = Number(exercise.sets) || 0;
    totalSets += sets;

    if (exercise.load !== null && exercise.load !== undefined && exercise.load !== "") {
      const reps = Number(exercise.reps) || 0;
      const load = Number(exercise.load) || 0;
      totalVolume += sets * reps * load;
      hasVolume = true;
    }

    if (exercise.restSeconds !== null && exercise.restSeconds !== undefined && exercise.restSeconds !== "") {
      totalRestSeconds += (Number(exercise.restSeconds) || 0) * sets;
    }
  });

  return {
    exerciseCount: exercises.length,
    totalSets,
    totalVolume: hasVolume ? totalVolume : null,
    totalRestSeconds,
  };
}

export function formatRestDuration(totalSeconds) {
  if (!totalSeconds) return "—";
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  if (minutes <= 0) return `${faNumber(seconds)} ثانیه`;
  if (seconds === 0) return `${faNumber(minutes)} دقیقه`;
  return `${faNumber(minutes)} دقیقه و ${faNumber(seconds)} ثانیه`;
}
