/**
 * واحد طبیعی و وزن تقریبی متوسطِ مواد رایج.
 *
 * هدف: کاربر در فرانت‌اند بگوید «۱ عدد تخم‌مرغ»، «نصف موز»، «۱ لیوان شیر»، «۱ کف دست نان»
 * و تبدیل به گرم/میلی‌لیتر فقط در بک‌اند (برای کالری و ماکرو) انجام شود.
 *
 * فقط وقتی استفاده می‌شود که برای ماده در بانک غذایی واحد سرو تعریف نشده باشد
 * (servingUnit همان واحد پایه/گرم باشد). اگر مدیر در بانک واحد سرو گذاشته باشد، همان معتبر است.
 * وزن‌ها تقریبی‌اند و مدیر می‌تواند در بانک غذایی هر ماده را دقیق‌تر کند.
 */

const SERVINGS = [
  // [کلیدواژه (توکن‌های متوالی نام)، واحد، مقدار در واحد پایه، کلمات استثنا]
  ["تخم مرغ", "PIECE", 50],
  ["تخم", "PIECE", 50, ["بلدرچین"]],
  ["سیب زمینی", "PIECE", 150],
  ["سیب", "PIECE", 180],
  ["موز", "PIECE", 120],
  ["پرتقال", "PIECE", 180, ["آب"]],
  ["نارنگی", "PIECE", 80],
  ["خیار", "PIECE", 100],
  ["گوجه فرنگی", "PIECE", 120],
  ["گوجه", "PIECE", 120],
  ["هویج", "PIECE", 80],
  ["خرما", "PIECE", 10],
  ["گردو", "PIECE", 5],
  ["بادام", "PIECE", 1.2, ["زمینی"]],
  ["نان تست", "SLICE", 30],
  ["نان", "PALM", 40],
  ["لواش", "PALM", 30],
  ["سنگک", "PALM", 40],
  ["بربری", "PALM", 40],
  ["تافتون", "PALM", 40],
  ["پنیر", "SLICE", 25],
  ["شیر", "GLASS", 250, ["برنج", "کاکائو"]],
  ["دوغ", "GLASS", 250],
  ["چای", "CUP", 150],
  ["قهوه", "CUP", 150],
  ["برنج پخته", "TABLESPOON", 25],
  ["روغن", "TABLESPOON", 14],
  ["عسل", "TABLESPOON", 20],
  ["شکر", "TEASPOON", 5],
].sort((a, b) => b[0].split(" ").length - a[0].split(" ").length || b[0].length - a[0].length);

function normalize(value) {
  return String(value ?? "")
    .replace(/[\u064A\u0649]/g, "\u06CC")
    .replace(/\u0643/g, "\u06A9")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[\u200C\u200D]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function tokensContain(tokens, phrase) {
  const p = phrase.split(" ");
  for (let i = 0; i + p.length <= tokens.length; i++) {
    if (p.every((w, j) => tokens[i + j] === w)) return true;
  }
  return false;
}

function guessServing(name) {
  const tokens = normalize(name).split(" ").filter(Boolean);
  for (const [keyword, servingUnit, servingBaseAmount, exclude] of SERVINGS) {
    if (!tokensContain(tokens, keyword)) continue;
    if (exclude && exclude.some((w) => tokens.includes(w))) continue;
    return { servingUnit, servingBaseAmount };
  }
  return null;
}

/**
 * واحد سرو مؤثر یک ماده: اگر در بانک تعریف شده همان؛ وگرنه حدس خودکار از روی نام؛ وگرنه فقط واحد پایه.
 */
export function resolveServing(food) {
  if (!food) return { servingUnit: null, servingBaseAmount: 1 };

  const defined =
    food.servingUnit &&
    food.servingUnit !== food.baseUnit &&
    food.servingUnit !== "GRAM" &&
    food.servingUnit !== "ML";

  if (defined) {
    return { servingUnit: food.servingUnit, servingBaseAmount: food.servingBaseAmount || 1 };
  }

  return guessServing(food.name) || { servingUnit: food.baseUnit, servingBaseAmount: 1 };
}

/** ماده را با واحد سرو مؤثر برمی‌گرداند (برای پاسخ API و رابط کاربری). */
export function withResolvedServing(food) {
  return { ...food, ...resolveServing(food) };
}
