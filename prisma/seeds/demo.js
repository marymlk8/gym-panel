// prisma/seeds/demo.js
//
// ساخت داده‌ی تستی/دموی کامل برای پنل:
//   • ۱۰ مربی (یکی از آن‌ها «مربی عمومی» است: کلاس‌های نیمه‌خصوصیِ «ورزش آزاد» برای کسانی که
//     مربی نمی‌خواهند و خودشان برنامه دارند)
//   • ۵۰ شاگرد با شهر، سطح، هدف و ...
//   • کلاس‌های گروهی / نیمه‌خصوصی / خصوصی با برنامه‌ی هفتگی
//   • شهریه‌های پرداخت‌شده (نقدی/آنلاین/کارتخوان) با ریز اقلام و سهم مربی،
//     کد تخفیف، پرداخت‌های حذف/ویرایش‌شده، دوره‌های شهریه (فعال/تمام‌شده/معلق)
//   • حضور و غیاب، ارزیابی جلسه، اندازه‌گیری بدن
//   • برنامه‌ی تمرینی و غذایی (اگر تمرین‌ها/غذاها قبلاً seed شده باشند)
//   • تسویه با مربی‌ها و هزینه‌های باشگاه
//
// اجرا:
//   node prisma/seeds/demo.js            ← پاک‌سازی دموی قبلی + ساخت دوباره
//   node prisma/seeds/demo.js --reset    ← فقط پاک‌سازی داده‌ی دمو
//
// همه‌ی داده‌ی دمو قابل شناسایی است (کدملی مربی‌ها با 980 و شاگردها با 990 شروع می‌شود،
// کد تخفیف‌ها با DEMO، توضیح هزینه‌ها با [دمو]) و به داده‌ی واقعی دست نمی‌زند.

const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

const COACH_PREFIX = "980";
const MEMBER_PREFIX = "990";
const DEMO_NOTE = "[دمو]";
const DEMO_PASSWORD = "Demo@1234";

// تعداد شاگردهایی که عمداً «ناقص» می‌مانند تا هشدارهای پنل (شهریه‌ی پرداخت‌نشده / دوره‌ی تمام‌شده)
// هم قابل تست باشد. اگر برای دمو همه‌چیز کامل می‌خواهی عدد را 0 کن.
const EDGE_CASE_COUNT = 5;

const NOW = new Date();
const DAY = 24 * 60 * 60 * 1000;
const TEHRAN_MS = 3.5 * 60 * 60 * 1000;

// ------------------------------------------------------------
// ابزارهای عمومی (عدد تصادفی ثابت تا هر بار همان داده ساخته شود)
// ------------------------------------------------------------
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(1405);
const int = (min, max) => Math.floor(rnd() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const chance = (p) => rnd() < p;
const round = (n, step = 1) => Math.round(n / step) * step;

function weighted(pairs) {
  const total = pairs.reduce((s, [, w]) => s + w, 0);
  let r = rnd() * total;
  for (const [value, w] of pairs) {
    r -= w;
    if (r < 0) return value;
  }
  return pairs[pairs.length - 1][0];
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ------------------------------------------------------------
// تاریخ (وقت تهران؛ شنبه=0 ... جمعه=6 مثل خود پروژه)
// ------------------------------------------------------------
function tehranYmd(date) {
  return new Date(date.getTime() + TEHRAN_MS).toISOString().slice(0, 10);
}
function tehranMidnight(date) {
  return new Date(`${tehranYmd(date)}T00:00:00+03:30`);
}
function projectDow(ymd) {
  const [y, m, d] = ymd.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 1) % 7;
}
function paidAtDaysAgo(daysAgo) {
  const base = new Date(NOW.getTime() - daysAgo * DAY);
  const hh = String(int(9, 20)).padStart(2, "0");
  const mm = String(int(0, 59)).padStart(2, "0");
  const d = new Date(`${tehranYmd(base)}T${hh}:${mm}:00+03:30`);
  return d > NOW ? new Date(NOW.getTime() - 60 * 60 * 1000) : d;
}
function addMonthsClamped(date, months = 1) {
  const result = new Date(date.getTime());
  const day = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const last = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, last));
  return result;
}

// ------------------------------------------------------------
// محاسبه‌ی سهم مربی (همان منطق lib/tuitionShare.js)
// ------------------------------------------------------------
function toRule(type, value) {
  if (!type || value === null || value === undefined) return null;
  const v = Number(value);
  if (!Number.isFinite(v) || v < 0) return null;
  return { type, value: v };
}
function resolveRule(coachType, coachValue, clubType, clubValue) {
  return toRule(coachType, coachValue) || toRule(clubType, clubValue);
}
function computeShare({ rule, gross, final, coachDiscount = 0 }) {
  gross = Math.round(gross);
  final = Math.round(final);
  if (!rule) return { coachShareAmount: 0, sharePercent: null };
  let clubCut = rule.type === "PERCENT" ? Math.round((gross * rule.value) / 100) : Math.round(rule.value);
  clubCut = Math.min(Math.max(clubCut, 0), gross);
  const entitlement = gross - clubCut;
  const coachShareAmount = Math.min(final, Math.max(0, entitlement - Math.round(coachDiscount)));
  const sharePercent = gross > 0 ? Math.round((entitlement / gross) * 10000) / 100 : 0;
  return { coachShareAmount, sharePercent };
}

// ------------------------------------------------------------
// داده‌های پایه
// ------------------------------------------------------------
const CLUB_SETTING = { classShareType: "PERCENT", classShareValue: 30, planShareType: "PERCENT", planShareValue: 20 };

// slots گروهی: [روزها, شروع, پایان] — dow: شنبه=0 ... جمعه=6
const GROUP_SLOTS = [
  [[0, 2], "18:00", "19:30"],
  [[1, 3], "17:00", "18:30"],
  [[0, 2], "07:00", "08:30"],
  [[2, 4], "19:00", "20:30"],
  [[1, 4], "18:30", "20:00"],
];
// جفت‌روزهای کلاس خصوصی (هر شاگرد یک جفت، دو جلسه در هفته)
const PRIVATE_PAIRS = [
  [[1, 3], "09:00", "10:00"],
  [[2, 4], "09:00", "10:00"],
  [[1, 3], "10:00", "11:00"],
  [[2, 4], "10:00", "11:00"],
  [[1, 3], "11:00", "12:00"],
  [[2, 4], "11:00", "12:00"],
];
const SEMI_PAIR = [[2, 4], "14:30", "16:00"];

// مربی‌ها: آخری «مربی عمومی» است.
const COACHES = [
  {
    firstname: "سارا", lastname: "راد", specialization: "تغذیه ورزشی و رژیم", teachingYears: 5,
    education: "کارشناسی ارشد", fieldOfStudy: "علوم تغذیه", members: 5,
    group: "تناسب اندام و کاهش وزن", second: ["PRIVATE", "مشاوره تمرین و تغذیه خصوصی"],
    workoutPrice: 700000, nutritionPrice: 600000,
  },
  {
    firstname: "علی", lastname: "کاظمی", specialization: "بدنسازی و فیتنس", teachingYears: 8,
    education: "کارشناسی", fieldOfStudy: "تربیت بدنی", members: 5,
    group: "بدنسازی مقدماتی", second: ["PRIVATE", "بدنسازی خصوصی"],
    workoutPrice: 900000, nutritionPrice: 500000,
    classShare: ["PERCENT", 25], // استثنای اختصاصی: سهم باشگاه ۲۵٪
  },
  {
    firstname: "نیلوفر", lastname: "امینی", specialization: "حرکات اصلاحی و پیلاتس", teachingYears: 4,
    education: "کارشناسی", fieldOfStudy: "حرکات اصلاحی", members: 4,
    group: "حرکات اصلاحی گروهی", second: ["SEMI_PRIVATE", "پیلاتس نیمه‌خصوصی"],
    workoutPrice: 650000, nutritionPrice: 400000,
  },
  {
    firstname: "رضا", lastname: "شریفی", specialization: "کراس‌فیت و فانکشنال", teachingYears: 6,
    education: "کارشناسی", fieldOfStudy: "تربیت بدنی", members: 4,
    group: "کراس‌فیت", second: ["SEMI_PRIVATE", "فانکشنال نیمه‌خصوصی"],
    workoutPrice: 800000, nutritionPrice: 450000,
    planShare: ["PERCENT", 10], // سهم باشگاه از برنامه‌ها ۱۰٪
  },
  {
    firstname: "مهسا", lastname: "کمالی", specialization: "یوگا و انعطاف‌پذیری", teachingYears: 3,
    education: "کارشناسی", fieldOfStudy: "تربیت بدنی", members: 4,
    group: "یوگا و کشش", second: ["PRIVATE", "یوگای خصوصی"],
    workoutPrice: 550000, nutritionPrice: 350000,
  },
  {
    firstname: "امیرحسین", lastname: "نظری", specialization: "TRX و استقامت", teachingYears: 7,
    education: "کارشناسی", fieldOfStudy: "فیزیولوژی ورزشی", members: 4,
    group: "TRX و استقامت", second: ["SEMI_PRIVATE", "TRX نیمه‌خصوصی"],
    workoutPrice: 750000, nutritionPrice: 450000,
    classShare: ["FIXED", 400000], // سهم باشگاه مبلغ ثابت
  },
  {
    firstname: "پرستو", lastname: "فرجی", specialization: "ایروبیک و زومبا", teachingYears: 5,
    education: "کارشناسی", fieldOfStudy: "تربیت بدنی", members: 4,
    group: "ایروبیک و زومبا", second: ["PRIVATE", "تمرین خصوصی کاردیو"],
    workoutPrice: 600000, nutritionPrice: 400000,
  },
  {
    firstname: "کامران", lastname: "بهرامی", specialization: "پاورلیفتینگ", teachingYears: 10,
    education: "کارشناسی ارشد", fieldOfStudy: "فیزیولوژی ورزشی", members: 5,
    group: "پاورلیفتینگ", second: ["PRIVATE", "پاورلیفتینگ خصوصی"],
    workoutPrice: 1000000, nutritionPrice: 550000,
  },
  {
    firstname: "الهام", lastname: "توکلی", specialization: "آمادگی جسمانی بانوان", teachingYears: 6,
    education: "کارشناسی", fieldOfStudy: "تربیت بدنی", members: 5,
    group: "آمادگی جسمانی", second: ["SEMI_PRIVATE", "آمادگی جسمانی نیمه‌خصوصی"],
    workoutPrice: 650000, nutritionPrice: 400000,
  },
  {
    // «مربی عمومی»: شاگردهایی که با مربی مشخص نمی‌آیند اینجا ثبت می‌شوند.
    // کلاس‌های او «نیمه‌خصوصی» است (ظرفیت هر نوبت ۵ نفر): شاگرد خودش برنامه دارد،
    // نوبت مشخص دارد ولی مربیِ اختصاصی ندارد. (گروهی نوبت ثابت مشترک می‌خواهد و
    // خصوصی ظرفیت هر نوبت را یک نفر می‌کند؛ نیمه‌خصوصی بهترین انتخاب است.)
    firstname: "مربی", lastname: "عمومی", specialization: "ورزش آزاد (بدون مربی اختصاصی)", teachingYears: 5,
    education: "—", fieldOfStudy: "—", members: 10, isGeneral: true,
    selfTraining: [
      { title: "ورزش آزاد - نوبت صبح", slot: [[0, 2, 4], "08:00", "09:30"], amount: 1500000 },
      { title: "ورزش آزاد - نوبت عصر", slot: [[0, 2, 4], "19:30", "21:00"], amount: 1800000 },
    ],
    workoutPrice: 500000, nutritionPrice: 300000,
  },
];

// تمرین‌ها و غذاهای نمونه: فقط اگر کتابخانه‌ی دیتابیس تقریباً خالی باشد اضافه می‌شوند
// (نام‌ها یکتاست و تکراری‌ها رد می‌شوند).
const EXERCISE_SEED = [
  ["پرس سینه هالتر", "CHEST"], ["پرس سینه دمبل", "CHEST"], ["بالا سینه هالتر", "CHEST"], ["بالا سینه دمبل", "CHEST"], ["فلای سینه دمبل (قفسه سینه)", "CHEST"], ["شنا سوئدی (Push-up)", "CHEST"],
  ["لت سیم‌کش از جلو (Lat Pulldown)", "BACK"], ["قایقی سیم‌کش (سیتد رو)", "BACK"], ["زیربغل هالتر خم", "BACK"], ["بارفیکس دست باز", "BACK"], ["ددلیفت رومانیایی", "BACK"],
  ["اسکوات با هالتر از پشت (Back Squat)", "LEGS"], ["پرس پا دستگاه", "LEGS"], ["جلو پا ماشین (Leg Extension)", "LEGS"], ["پشت پا ماشین خوابیده (Lying Leg Curl)", "LEGS"], ["لانجز (قیچی) با دمبل پیاده‌روی", "LEGS"],
  ["هیپ تراست با هالتر (Hip Thrust)", "GLUTES"], ["پل باسن روی زمین (Glute Bridge)", "GLUTES"], ["کیک بک سیم‌کش برای باسن", "GLUTES"],
  ["پرس سرشانه دمبل", "SHOULDERS"], ["نشر از جانب دمبل", "SHOULDERS"], ["نشر از جلو دمبل", "SHOULDERS"], ["فیس پول سیم‌کش", "SHOULDERS"],
  ["جلو بازو هالتر", "BICEPS"], ["جلو بازو دمبل چکشی", "BICEPS"], ["جلو بازو سیم‌کش", "BICEPS"],
  ["پشت بازو سیم‌کش", "TRICEPS"], ["پشت بازو دمبل خوابیده", "TRICEPS"], ["دیپ نیمکت", "TRICEPS"],
  ["ساعد هالتر", "FOREARMS"], ["مچ دست دمبل", "FOREARMS"],
  ["کرانچ شکم", "ABS"], ["پلانک", "ABS"], ["بالا آوردن پا آویزان", "ABS"],
  ["ساق پا ایستاده دستگاه", "CALVES"], ["ساق پا نشسته", "CALVES"],
  ["دویدن روی تردمیل", "CARDIO"], ["دوچرخه ثابت", "CARDIO"], ["الپتیکال", "CARDIO"], ["طناب‌زنی", "CARDIO"],
].map(([name, muscleGroup]) => ({ name, muscleGroup }));

const FOOD_SEED = [
  // [نام, دسته, کالری, پروتئین, کربوهیدرات, چربی, فیبر, واحد سروینگ, مقدار هر سروینگ (گرم/میلی‌لیتر)]
  ["تخم‌مرغ آب‌پز", "EGGS", 155, 13, 1.1, 11, 0, "PIECE", 50],
  ["نان سنگک", "GRAINS", 250, 9, 50, 1.5, 4, "PIECE", 80],
  ["جو دوسر", "GRAINS", 389, 17, 66, 7, 10, "TABLESPOON", 10],
  ["برنج پخته", "GRAINS", 130, 2.7, 28, 0.3, 0.4, "TABLESPOON", 25],
  ["ماکارونی پخته", "GRAINS", 131, 5, 25, 1.1, 1.8, "GRAM", 1],
  ["سیب‌زمینی پخته", "VEGETABLE", 87, 1.9, 20, 0.1, 1.8, "GRAM", 1],
  ["سینه مرغ پخته", "MEAT", 165, 31, 0, 3.6, 0, "GRAM", 1],
  ["گوشت گوساله کم‌چرب", "MEAT", 187, 26, 0, 9, 0, "GRAM", 1],
  ["ماهی سالمون", "SEAFOOD", 208, 20, 0, 13, 0, "GRAM", 1],
  ["ماهی قزل‌آلا", "SEAFOOD", 141, 20, 0, 6, 0, "GRAM", 1],
  ["تن ماهی", "SEAFOOD", 116, 26, 0, 1, 0, "GRAM", 1],
  ["شیر کم‌چرب", "DAIRY", 42, 3.4, 5, 1, 0, "GLASS", 250],
  ["ماست کم‌چرب", "DAIRY", 56, 5.7, 7.7, 0.2, 0, "CUP", 200],
  ["پنیر سفید", "DAIRY", 264, 17, 1.5, 21, 0, "GRAM", 1],
  ["عدس پخته", "LEGUMES", 116, 9, 20, 0.4, 7.9, "GRAM", 1],
  ["نخود پخته", "LEGUMES", 164, 8.9, 27, 2.6, 7.6, "GRAM", 1],
  ["لوبیا چیتی پخته", "LEGUMES", 143, 9, 26, 0.6, 9, "GRAM", 1],
  ["بادام", "NUTS_SEEDS", 579, 21, 22, 50, 12.5, "GRAM", 1],
  ["گردو", "NUTS_SEEDS", 654, 15, 14, 65, 6.7, "GRAM", 1],
  ["کره بادام‌زمینی", "NUTS_SEEDS", 588, 25, 20, 50, 6, "TABLESPOON", 16],
  ["سیب", "FRUIT", 52, 0.3, 14, 0.2, 2.4, "PIECE", 180],
  ["موز", "FRUIT", 89, 1.1, 23, 0.3, 2.6, "PIECE", 120],
  ["پرتقال", "FRUIT", 47, 0.9, 12, 0.1, 2.4, "PIECE", 150],
  ["خیار", "VEGETABLE", 15, 0.7, 3.6, 0.1, 0.5, "PIECE", 100],
  ["گوجه‌فرنگی", "VEGETABLE", 18, 0.9, 3.9, 0.2, 1.2, "PIECE", 120],
  ["کاهو", "VEGETABLE", 15, 1.4, 2.9, 0.2, 1.3, "GRAM", 1],
  ["بروکلی", "VEGETABLE", 34, 2.8, 7, 0.4, 2.6, "GRAM", 1],
  ["اسفناج", "VEGETABLE", 23, 2.9, 3.6, 0.4, 2.2, "GRAM", 1],
  ["روغن زیتون", "FAT_OIL", 884, 0, 0, 100, 0, "TABLESPOON", 14],
  ["عسل", "SWEET", 304, 0.3, 82, 0, 0.2, "TEASPOON", 7],
  ["پودر پروتئین وی", "SUPPLEMENT", 400, 80, 8, 6, 0, "PIECE", 30],
  ["چای سبز", "BEVERAGE", 1, 0, 0, 0, 0, "CUP", 200],
].map(([name, category, calories, protein, carbs, fat, fiber, servingUnit, servingBaseAmount]) => ({
  name, category, baseUnit: "GRAM", calories, protein, carbs, fat, fiber, servingUnit, servingBaseAmount, isActive: true, isApproved: true,
}));

const WORKOUT_TEMPLATES = [
  { key: "base", title: "مبتدی ۳ روزه (تمام بدن)", goal: "آمادگی جسمانی", days: [["CHEST", "BACK", "LEGS"], ["SHOULDERS", "BICEPS", "TRICEPS"], ["LEGS", "GLUTES", "ABS"]] },
  { key: "gain", title: "حجم‌سازی ۴ روزه", goal: "افزایش حجم", days: [["CHEST", "TRICEPS"], ["BACK", "BICEPS"], ["LEGS", "CALVES"], ["SHOULDERS", "ABS"]] },
  { key: "loss", title: "چربی‌سوزی ۳ روزه", goal: "کاهش وزن", days: [["LEGS", "GLUTES", "CARDIO"], ["CHEST", "BACK", "ABS"], ["SHOULDERS", "BICEPS", "TRICEPS", "CARDIO"]] },
];
const NUTRITION_TEMPLATES = [
  { key: "loss", title: "رژیم کاهش وزن ۱۸۰۰ کالری", calories: 1800, protein: 130, carbs: 190, fat: 55, qty: [1, 2] },
  { key: "gain", title: "رژیم افزایش حجم ۲۸۰۰ کالری", calories: 2800, protein: 180, carbs: 340, fat: 80, qty: [2, 4] },
];
// وعده‌ها: [نوع وعده, دسته‌های غذایی مناسب, تعداد آیتم]
const MEAL_PLAN = [
  ["BREAKFAST", ["EGGS", "DAIRY", "GRAINS", "FRUIT"], 3],
  ["SNACK_1", ["FRUIT", "NUTS_SEEDS"], 1],
  ["LUNCH", ["MEAT", "GRAINS", "VEGETABLE", "LEGUMES"], 3],
  ["SNACK_2", ["DAIRY", "FRUIT", "NUTS_SEEDS"], 1],
  ["DINNER", ["SEAFOOD", "EGGS", "DAIRY", "VEGETABLE"], 3],
];
const wKeyOf = (goal) => (["MUSCLE_GAIN", "STRENGTH"].includes(goal) ? "gain" : ["WEIGHT_LOSS", "FAT_LOSS", "ENDURANCE"].includes(goal) ? "loss" : "base");
const nKeyOf = (goal) => (["MUSCLE_GAIN", "STRENGTH"].includes(goal) ? "gain" : "loss");
const r1 = (n) => Math.round(n * 10) / 10;

const FEMALE_NAMES = ["فاطمه", "زهرا", "مریم", "سارا", "نگار", "هانیه", "الهه", "مهسا", "ریحانه", "پگاه", "ترانه", "شیما", "ساناز", "آیدا", "نازنین", "مینا", "کیمیا", "غزل", "سمیرا", "نیلوفر", "پرنیان", "الناز", "سپیده", "ملیکا", "رومینا"];
const MALE_NAMES = ["محمد", "علی", "حسین", "امیرحسین", "رضا", "مهدی", "سینا", "آرمان", "پارسا", "کیان", "بهرام", "امین", "آرش", "حامد", "میلاد", "سعید", "پوریا", "نیما", "دانیال", "یاسین", "شایان", "بنیامین", "کوروش", "فرهاد", "ماهان"];
const LASTNAMES = ["احمدی", "رضایی", "کریمی", "حسینی", "موسوی", "صادقی", "محمدی", "جعفری", "اکبری", "قاسمی", "نجفی", "مرادی", "عباسی", "رحیمی", "یوسفی", "سلطانی", "زارعی", "فروغی", "اسدی", "شجاعی", "نوری", "طاهری", "پناهی", "کاظمی", "ملکی"];
const CITIES = [["تهران", 58], ["کرج", 8], ["اصفهان", 8], ["شیراز", 7], ["مشهد", 7], ["تبریز", 5], ["رشت", 4], ["قم", 3]];
const STREETS = ["خیابان ولیعصر", "بلوار کاوه", "خیابان شریعتی", "میدان آزادی", "خیابان انقلاب", "بلوار امام خمینی", "خیابان مطهری", "شهرک غرب", "خیابان پاسداران", "بلوار فردوس"];
const FIELDS = ["مهندسی کامپیوتر", "حسابداری", "پزشکی", "معماری", "روانشناسی", "ادبیات", "مهندسی مکانیک", "مدیریت", "حقوق", "گرافیک"];
const GOALS = ["WEIGHT_LOSS", "MUSCLE_GAIN", "FAT_LOSS", "FITNESS", "STRENGTH", "ENDURANCE", "FLEXIBILITY", "REHABILITATION", "HEALTH"];
const GOAL_LABEL = { WEIGHT_LOSS: "کاهش وزن", MUSCLE_GAIN: "افزایش حجم", FAT_LOSS: "چربی‌سوزی", STRENGTH: "قدرت", FITNESS: "آمادگی جسمانی", ENDURANCE: "استقامت", FLEXIBILITY: "انعطاف‌پذیری", REHABILITATION: "توانبخشی", HEALTH: "سلامت عمومی" };
const LEVELS = ["BEGINNER", "ELEMENTARY", "INTERMEDIATE", "UPPER_INTERMEDIATE", "ADVANCED"];
const EDU = ["DIPLOMA", "ASSOCIATE", "BACHELOR", "BACHELOR", "MASTER", "CURRENTLY_STUDYING"];
const TRAITS = ["منظم و پیگیر", "کم‌حوصله ولی با انگیزه", "رقابتی", "آرام و دقیق", "پرانرژی", "نیاز به تشویق مداوم"];
const OPINIONS = ["پیشرفت خوبی داشته", "نیاز به تمرکز روی فرم حرکات دارد", "در حال آماده‌سازی برای مسابقه", "حضور منظم، نتیجه عالی", "باید بیشتر روی تغذیه کار کند"];
const MEDICAL = ["آسم خفیف", "فشار خون بالا (کنترل‌شده)", "دیسک کمر", "حساسیت فصلی"];
const LIMITS = ["درد زانوی راست", "محدودیت حرکتی شانه", "ستون فقرات: دیسک L4-L5", "ضعف مچ پا"];
const EVAL_NOTES = ["فرم حرکات عالی", "نیاز به تمرکز بیشتر", "تلاش خوب در جلسه", "افت انرژی در انتهای جلسه", "پیشرفت قابل توجه"];

const PAYMENT_METHODS = [["CASH", 35], ["ONLINE", 40], ["POS", 25]];
const ATTENDANCE_STATUSES = [["PRESENT", 86], ["ABSENT", 4], ["EXCUSED", 6], ["CANCELLED", 4]];
const GRADES = [["A_PLUS", 15], ["A", 25], ["B_PLUS", 25], ["B", 20], ["C_PLUS", 8], ["C", 5], ["D", 2]];

// ------------------------------------------------------------
// پاک‌سازی داده‌ی دمو (ترتیب با توجه به Restrict ها)
// ------------------------------------------------------------
async function resetDemo() {
  const coaches = await prisma.coach.findMany({ where: { nationalCode: { startsWith: COACH_PREFIX } }, select: { id: true } });
  const members = await prisma.member.findMany({ where: { nationalCode: { startsWith: MEMBER_PREFIX } }, select: { id: true } });
  const coachIds = coaches.map((c) => c.id);
  const memberIds = members.map((m) => m.id);

  await prisma.memberEvaluation.deleteMany({ where: { memberId: { in: memberIds } } });
  await prisma.attendance.deleteMany({ where: { memberId: { in: memberIds } } });
  await prisma.memberBodyMeasurement.deleteMany({ where: { memberId: { in: memberIds } } });
  await prisma.memberWorkoutPlan.deleteMany({ where: { OR: [{ memberId: { in: memberIds } }, { coachId: { in: coachIds } }] } });
  await prisma.memberNutritionPlan.deleteMany({ where: { OR: [{ memberId: { in: memberIds } }, { coachId: { in: coachIds } }] } });
  await prisma.tuitionPeriodExtension.deleteMany({ where: { tuitionPeriod: { memberId: { in: memberIds } } } });
  await prisma.tuitionPeriod.deleteMany({ where: { memberId: { in: memberIds } } });
  await prisma.tuition.deleteMany({ where: { OR: [{ memberId: { in: memberIds } }, { coachId: { in: coachIds } }] } });
  await prisma.discountCode.deleteMany({ where: { code: { startsWith: "DEMO" } } });
  await prisma.memberSchedule.deleteMany({ where: { memberId: { in: memberIds } } });
  await prisma.enrollment.deleteMany({ where: { memberId: { in: memberIds } } });
  await prisma.workoutPlanTemplate.deleteMany({ where: { coachId: { in: coachIds } } });
  await prisma.nutritionPlanTemplate.deleteMany({ where: { coachId: { in: coachIds } } });
  await prisma.class.deleteMany({ where: { coachId: { in: coachIds } } });
  await prisma.coachPayout.deleteMany({ where: { coachId: { in: coachIds } } });
  await prisma.expense.deleteMany({ where: { note: { startsWith: DEMO_NOTE } } });
  await prisma.user.deleteMany({ where: { coachId: { in: coachIds } } });
  await prisma.coach.deleteMany({ where: { id: { in: coachIds } } });
  await prisma.member.deleteMany({ where: { id: { in: memberIds } } });
}

// ------------------------------------------------------------
// برنامه‌ی جلسات یک دوره (حضور و غیاب)
// ------------------------------------------------------------
function planSessions({ slots, start, end, totalSessions }) {
  const rows = [];
  let used = 0;
  const last = end < NOW ? end : NOW;
  for (let t = tehranMidnight(start).getTime(); t <= last.getTime(); t += DAY) {
    const ymd = tehranYmd(new Date(t));
    const dow = projectDow(ymd);
    for (const slot of slots.filter((s) => s.dayOfWeek === dow).sort((a, b) => a.startTime.localeCompare(b.startTime))) {
      const sessionStart = new Date(`${ymd}T${slot.startTime}:00+03:30`);
      if (sessionStart > NOW || sessionStart < start) continue;
      const status = weighted(ATTENDANCE_STATUSES);
      const counts = status === "PRESENT" || status === "ABSENT";
      if (counts && used >= totalSessions) return { rows, used };
      if (counts) used++;
      rows.push({ date: new Date(`${ymd}T00:00:00+03:30`), slot, status });
    }
  }
  return { rows, used };
}

// ------------------------------------------------------------
// اجرای اصلی
// ------------------------------------------------------------
async function seedDemo() {
  const stats = { tuitions: 0, deletedTuitions: 0, periods: 0, attendances: 0, evaluations: 0, measurements: 0, workoutPlans: 0, nutritionPlans: 0, planSales: 0 };
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // --- تنظیم سهم باشگاه (فقط اگر هنوز تعریف نشده) ---
  const existingSetting = await prisma.clubSetting.findUnique({ where: { id: 1 } });
  if (!existingSetting || (!existingSetting.classShareType && !existingSetting.planShareType)) {
    await prisma.clubSetting.upsert({ where: { id: 1 }, update: CLUB_SETTING, create: { id: 1, ...CLUB_SETTING } });
    console.log("ℹ️  سهم پیش‌فرض باشگاه تنظیم شد: کلاس ۳۰٪ و برنامه‌ها ۲۰٪");
  }
  const clubSetting = existingSetting?.classShareType || existingSetting?.planShareType
    ? { classShareType: existingSetting.classShareType, classShareValue: existingSetting.classShareValue, planShareType: existingSetting.planShareType, planShareValue: existingSetting.planShareValue }
    : CLUB_SETTING;

  // --- مربی‌ها + حساب کاربری ---
  const coaches = [];
  for (let i = 0; i < COACHES.length; i++) {
    const c = COACHES[i];
    const created = await prisma.coach.create({
      data: {
        firstname: c.firstname,
        lastname: c.lastname,
        nationalCode: `${COACH_PREFIX}${String(i + 1).padStart(7, "0")}`,
        phone: `0912${String(3000000 + i * 111)}`,
        education: c.education,
        fieldOfStudy: c.fieldOfStudy,
        specialization: c.specialization,
        teachingYears: c.teachingYears,
        bio: c.isGeneral
          ? "مربی عمومی: شاگردانی که بدون انتخاب مربی ثبت‌نام می‌کنند در کلاس‌های این مربی قرار می‌گیرند."
          : `مربی رسمی آکادمی با تخصص در ${c.specialization}`,
        address: "تهران",
        classShareType: c.classShare ? c.classShare[0] : null,
        classShareValue: c.classShare ? c.classShare[1] : null,
        planShareType: c.planShare ? c.planShare[0] : null,
        planShareValue: c.planShare ? c.planShare[1] : null,
        workoutPlanPrice: c.workoutPrice,
        nutritionPlanPrice: c.nutritionPrice,
      },
    });
    await prisma.user.create({
      data: {
        username: c.isGeneral ? "demo.general" : `demo.coach${i + 1}`,
        passwordHash,
        role: "COACH",
        isActive: true,
        coachId: created.id,
      },
    });
    coaches.push({ ...c, id: created.id, index: i, classes: [] });
  }
  const generalCoach = coaches.find((c) => c.isGeneral);

  // --- کدهای تخفیف ---
  const discountDefs = [
    { code: "DEMO10", type: "PERCENT", value: 10, bearer: "CLUB", coachId: null },
    { code: "DEMOFIX", type: "FIXED", value: 300000, bearer: "SHARED", coachSharePercent: 50, coachId: null, maxUses: 20 },
    { code: "DEMOALI15", type: "PERCENT", value: 15, bearer: "COACH", coachId: coaches[1].id },
    { code: "DEMOSARA", type: "PERCENT", value: 20, bearer: "SHARED", coachSharePercent: 50, coachId: coaches[0].id },
    { code: "DEMOOLD", type: "PERCENT", value: 25, bearer: "CLUB", coachId: null, expiresAt: new Date(NOW.getTime() - 20 * DAY) },
    { code: "DEMOOFF", type: "PERCENT", value: 5, bearer: "CLUB", coachId: null, isActive: false },
  ];
  const discountCodes = [];
  for (const d of discountDefs) {
    const row = await prisma.discountCode.create({ data: { coachSharePercent: 0, isActive: true, ...d } });
    discountCodes.push(row);
  }
  const discountUsage = {};

  // --- کلاس‌ها ---
  async function createClass(coach, { title, type, total, amount, slot, memberSlot = null }) {
    const data = {
      title,
      coachId: coach.id,
      type,
      totalSessions: total,
      tuitionAmount: amount,
      isActive: true,
      startDate: new Date(NOW.getTime() - 120 * DAY),
    };
    if (type === "GROUP") {
      const [days, start, end] = slot;
      data.schedules = { create: days.map((d) => ({ dayOfWeek: d, startTime: start, endTime: end })) };
    }
    const cls = await prisma.class.create({ data, include: { schedules: true } });
    const entry = { ...cls, tuitionAmount: amount, coach, privateCursor: 0, memberSlot };
    coach.classes.push(entry);
    return entry;
  }

  const groupAmounts = [1800000, 2200000, 2500000, 2800000, 3200000];
  const classLists = []; // [{cls, count}]
  for (const coach of coaches) {
    if (coach.isGeneral) {
      for (const st of coach.selfTraining) {
        const cls = await createClass(coach, { title: st.title, type: "SEMI_PRIVATE", total: 12, amount: st.amount, slot: null, memberSlot: st.slot });
        classLists.push({ cls, count: coach.members / coach.selfTraining.length });
      }
      continue;
    }
    const groupCls = await createClass(coach, { title: coach.group, type: "GROUP", total: 8, amount: pick(groupAmounts), slot: GROUP_SLOTS[coach.index % GROUP_SLOTS.length] });
    const [secondType, secondTitle] = coach.second;
    const secondCls = await createClass(coach, {
      title: secondTitle,
      type: secondType,
      total: 8,
      amount: secondType === "PRIVATE" ? pick([4800000, 5600000, 6400000, 7200000]) : pick([3200000, 3600000, 4000000]),
      slot: null,
    });
    classLists.push({ cls: groupCls, count: coach.members - 2 }, { cls: secondCls, count: 2 });
  }

  // --- کتابخانه‌ی تمرین و غذا (اگر خالی بود نمونه ساخته می‌شود) ---
  let exercises = await prisma.exercise.findMany({ orderBy: { id: "asc" } });
  if (exercises.length < 20) {
    await prisma.exercise.createMany({ data: EXERCISE_SEED, skipDuplicates: true });
    exercises = await prisma.exercise.findMany({ orderBy: { id: "asc" } });
    console.log("ℹ️  کتابخانه‌ی تمرین‌ها کم بود؛ تمرین‌های نمونه اضافه شد.");
  }
  const byGroup = {};
  for (const ex of exercises) (byGroup[ex.muscleGroup] ||= []).push(ex);

  let foods = await prisma.nutritionFood.findMany({ where: { isActive: true }, orderBy: { id: "asc" } });
  if (foods.length < 20) {
    await prisma.nutritionFood.createMany({ data: FOOD_SEED, skipDuplicates: true });
    foods = await prisma.nutritionFood.findMany({ where: { isActive: true }, orderBy: { id: "asc" } });
    console.log("ℹ️  کتابخانه‌ی غذاها کم بود؛ غذاهای نمونه اضافه شد.");
  }
  const foodsOf = (cats) => {
    const list = foods.filter((f) => cats.includes(f.category));
    return list.length ? list : foods;
  };

  // --- قالب برنامه‌ی تمرینی و غذایی برای «همه‌ی» مربی‌ها ---
  for (const coach of coaches) {
    coach.workoutTemplates = {};
    coach.nutritionTemplates = {};

    for (let ti = 0; ti < WORKOUT_TEMPLATES.length; ti++) {
      const def = WORKOUT_TEMPLATES[ti];
      const days = [];
      def.days.forEach((groups, di) => {
        let order = 1;
        const rows = [];
        for (const g of groups) {
          const list = byGroup[g] || [];
          for (let k = 0; k < 2 && list.length; k++) {
            const ex = list[(coach.index * 2 + k + ti * 3 + di) % list.length];
            rows.push({ order: order++, name: ex.name, muscleGroup: g, exerciseId: ex.id, sets: pick([3, 4]), reps: def.key === "gain" ? pick([8, 10]) : pick([10, 12, 15]), restSeconds: pick([60, 90]) });
          }
        }
        if (rows.length) days.push({ dayNumber: days.length + 1, exercises: { create: rows } });
      });
      if (!days.length) continue;
      const tpl = await prisma.workoutPlanTemplate.create({
        data: {
          coachId: coach.id,
          title: `${def.title} - ${coach.lastname}`,
          description: "برنامه‌ی نمونه برای دمو",
          goal: def.goal,
          daysPerWeek: days.length,
          visibility: def.key === "base" ? "PUBLIC" : "PRIVATE",
        },
      });
      for (const d of days) {
        await prisma.workoutPlanDay.create({ data: { templateId: tpl.id, dayNumber: d.dayNumber, exercises: d.exercises } });
      }
      coach.workoutTemplates[def.key] = await prisma.workoutPlanTemplate.findUnique({
        where: { id: tpl.id },
        include: { days: { include: { exercises: { orderBy: { order: "asc" } } }, orderBy: { dayNumber: "asc" } } },
      });
    }

    for (let ti = 0; ti < NUTRITION_TEMPLATES.length; ti++) {
      const def = NUTRITION_TEMPLATES[ti];
      const tpl = await prisma.nutritionPlanTemplate.create({
        data: {
          coachId: coach.id,
          title: `${def.title} - ${coach.lastname}`,
          description: "برنامه‌ی غذایی نمونه برای دمو",
          duration: "WEEKLY",
          visibility: "PUBLIC",
          targetCalories: def.calories,
          targetProtein: def.protein,
          targetCarbs: def.carbs,
          targetFat: def.fat,
        },
      });
      for (let dn = 1; dn <= 7; dn++) {
        const day = await prisma.nutritionPlanDay.create({ data: { templateId: tpl.id, dayNumber: dn } });
        for (let mi = 0; mi < MEAL_PLAN.length; mi++) {
          const [type, cats, itemCount] = MEAL_PLAN[mi];
          const pool = foodsOf(cats);
          const items = [];
          for (let k = 0; k < itemCount; k++) {
            const food = pool[(dn * 3 + k * 5 + mi * 7 + coach.index + ti) % pool.length];
            if (items.some((it) => it.foodId === food.id)) continue;
            items.push({ order: items.length + 1, foodId: food.id, name: food.name, quantity: int(def.qty[0], def.qty[1]), unit: food.servingUnit || "GRAM" });
          }
          await prisma.nutritionMeal.create({ data: { dayId: day.id, type, order: mi + 1, items: { create: items } } });
        }
      }
      coach.nutritionTemplates[def.key] = await prisma.nutritionPlanTemplate.findUnique({
        where: { id: tpl.id },
        include: { days: { orderBy: { dayNumber: "asc" }, include: { meals: { orderBy: { order: "asc" }, include: { items: { orderBy: { order: "asc" } } } } } } },
      });
    }
  }

  async function assignWorkoutPlan(template, { memberId, coachId, classId, tuitionPeriodId, tuitionItemId, isActive }) {
    await prisma.memberWorkoutPlan.create({
      data: {
        templateId: template.id,
        memberId,
        coachId,
        classId: classId ?? null,
        title: template.title,
        description: template.description,
        goal: template.goal,
        isActive,
        tuitionPeriodId: tuitionPeriodId ?? null,
        tuitionItemId: tuitionItemId ?? null,
        days: {
          create: template.days.map((d) => ({
            dayNumber: d.dayNumber,
            exercises: {
              create: d.exercises.map((e) => ({
                order: e.order,
                exerciseId: e.id,
                libraryExerciseId: e.exerciseId,
                name: e.name,
                muscleGroup: e.muscleGroup,
                sets: e.sets,
                reps: e.reps,
                load: e.load,
                restSeconds: e.restSeconds,
                notes: e.notes,
              })),
            },
          })),
        },
      },
    });
    stats.workoutPlans++;
  }

  async function assignNutritionPlan(template, { memberId, coachId, tuitionPeriodId, tuitionItemId, isActive }) {
    await prisma.memberNutritionPlan.create({
      data: {
        templateId: template.id,
        memberId,
        coachId,
        title: template.title,
        description: template.description,
        isActive,
        tuitionPeriodId: tuitionPeriodId ?? null,
        tuitionItemId: tuitionItemId ?? null,
        targetCalories: template.targetCalories ? Math.round(template.targetCalories) : null,
        targetProtein: template.targetProtein ? Math.round(template.targetProtein) : null,
        targetCarbs: template.targetCarbs ? Math.round(template.targetCarbs) : null,
        targetFat: template.targetFat ? Math.round(template.targetFat) : null,
        days: {
          create: template.days.map((d) => ({
            dayNumber: d.dayNumber,
            meals: {
              create: d.meals.map((m) => ({
                type: m.type,
                order: m.order,
                note: m.note,
                items: {
                  create: m.items
                    .filter((it) => it.foodId)
                    .map((it) => ({ order: it.order, foodId: it.foodId, name: it.name, quantity: it.quantity, unit: it.unit || "GRAM" })),
                },
              })),
            },
          })),
        },
      },
    });
    stats.nutritionPlans++;
  }

  // --- شاگردها ---
  const members = [];
  for (let i = 0; i < 50; i++) {
    const female = i < 24;
    const firstname = female ? FEMALE_NAMES[i % FEMALE_NAMES.length] : MALE_NAMES[(i - 24) % MALE_NAMES.length];
    const lastname = LASTNAMES[(i * 7 + 3) % LASTNAMES.length];
    const age = int(17, 46);
    const height = female ? int(155, 175) : int(166, 192);
    const bmi = Math.round((int(195, 320) / 10) * 10) / 10;
    const weight = Math.round(bmi * (height / 100) ** 2 * 10) / 10;
    const goal = pick(GOALS);
    const city = weighted(CITIES);
    const loseG = ["WEIGHT_LOSS", "FAT_LOSS"].includes(goal);
    const gainG = goal === "MUSCLE_GAIN";
    // روند ماهانه‌ی وزن (کاهش برای چربی‌سوزی، افزایش برای حجم)
    const rate = loseG ? -(1.2 + rnd() * 1.2) : gainG ? 0.6 + rnd() * 0.8 : (rnd() - 0.5) * 0.6;
    const body = {
      bodyFat: female ? int(220, 340) / 10 : int(120, 270) / 10,
      chest: female ? int(86, 102) : int(94, 114),
      waist: female ? int(66, 86) : int(78, 100),
      hip: female ? int(92, 110) : int(92, 106),
      neck: int(31, 40),
      abdomen: int(74, 102),
      shoulder: female ? int(98, 112) : int(110, 130),
      arm: int(26, 36),
      forearm: int(23, 30),
      thigh: int(48, 62),
      calf: int(32, 40),
      wrist: female ? int(14, 16) : int(16, 19),
      ankle: int(21, 25),
    };
    const m = await prisma.member.create({
      data: {
        firstname,
        lastname,
        fathername: pick(MALE_NAMES),
        nationalCode: `${MEMBER_PREFIX}${String(i + 1).padStart(7, "0")}`,
        phone: `0935${String(4000000 + i * 137)}`,
        emergencyPhone: `0912${String(5000000 + i * 91)}`,
        educationLevel: pick(EDU),
        educationField: pick(FIELDS),
        level: pick(LEVELS),
        address: `${city}، ${pick(STREETS)}، پلاک ${int(1, 120)}`,
        traits: pick(TRAITS),
        notes: "ثبت‌نام برای دمو",
        coachOpinion: chance(0.4) ? pick(OPINIONS) : null,
        birthDay: new Date(Date.UTC(NOW.getFullYear() - age, int(0, 11), int(1, 28))),
        gender: female ? "FEMALE" : "MALE",
        height,
        initialWeight: weight,
        bmi,
        bodyFat: body.bodyFat,
        fitnessGoal: goal,
        insuranceCode: chance(0.5) ? `INS${String(100000 + i * 37)}` : null,
        insuranceExpiryDate: chance(0.5) ? new Date(NOW.getTime() + int(-30, 300) * DAY) : null,
        medicalConditions: chance(0.12) ? pick(MEDICAL) : null,
        physicalLimitations: chance(0.12) ? pick(LIMITS) : null,
      },
    });
    members.push({ ...m, goal, age, female, weight, height, city, rate, body });
  }

  // --- تخصیص شاگرد به کلاس‌ها ---
  const shuffled = shuffle(members);
  const generalMemberIds = new Set();
  const assignments = []; // {member, cls}
  let cursor = 0;
  for (const { cls, count } of classLists) {
    for (let k = 0; k < count; k++) {
      const member = shuffled[cursor++];
      if (!member) break;
      assignments.push({ member, cls });
      if (cls.coach.isGeneral) generalMemberIds.add(member.id);
    }
  }
  // چند شاگرد در کلاس دوم هم ثبت‌نام می‌کنند (کلاس گروهیِ مربی دیگر)
  const groupClasses = classLists.map((c) => c.cls).filter((c) => c.type === "GROUP");
  for (const member of shuffle(members).slice(0, 6)) {
    const own = assignments.find((a) => a.member.id === member.id)?.cls;
    const other = pick(groupClasses.filter((c) => c.coachId !== own?.coachId));
    assignments.push({ member, cls: other, extra: true });
  }

  // یادداشت شاگردهای بدون مربی
  for (const id of generalMemberIds) {
    await prisma.member.update({ where: { id }, data: { notes: "بدون مربی اختصاصی؛ عضو کلاس‌های مربی عمومی" } });
  }

  // --- ثبت‌نام + شهریه + حضور و غیاب ---
  const coachShareTotals = {};
  const paidTuitionIds = [];
  const primaryTuitionByMember = {};

  async function recordDiscount(cls, amount) {
    if (!chance(0.15)) return { code: null, discountAmount: 0, coachDiscountAmount: 0, final: amount };
    const valid = discountCodes.filter(
      (d) => d.isActive && (!d.expiresAt || d.expiresAt > NOW) && (d.coachId === null || d.coachId === cls.coachId) && (d.maxUses == null || (discountUsage[d.code] || 0) < d.maxUses)
    );
    if (!valid.length) return { code: null, discountAmount: 0, coachDiscountAmount: 0, final: amount };
    const d = pick(valid);
    let discountAmount = d.type === "PERCENT" ? Math.round((amount * Number(d.value)) / 100) : Math.round(Number(d.value));
    discountAmount = Math.min(Math.max(discountAmount, 0), amount);
    const coachPercent = d.bearer === "COACH" ? 100 : d.bearer === "SHARED" ? Number(d.coachSharePercent || 0) : 0;
    discountUsage[d.code] = (discountUsage[d.code] || 0) + 1;
    return { code: d, discountAmount, coachDiscountAmount: Math.round((discountAmount * coachPercent) / 100), final: amount - discountAmount };
  }

  // بیشتر شاگردها «کامل» هستند: ۲ تا ۳ ماه سابقه‌ی شهریه، حضور، اندازه‌گیری و برنامه.
  // چند نفر عمداً ناقص‌اند (D=شهریه نداده، C=دوره‌ی تمام‌شده و تمدید نکرده) برای تست هشدارها.
  const EDGE_SCENARIOS = ["D", "D", "C", "C", "A"];
  const edgeMap = new Map();
  shuffle(assignments.filter((a) => !a.extra))
    .slice(0, Math.min(EDGE_CASE_COUNT, EDGE_SCENARIOS.length))
    .forEach((a, i) => edgeMap.set(a.member.id, EDGE_SCENARIOS[i]));

  for (const { member, cls, extra } of assignments) {
    const coach = cls.coach;
    const scenario = extra ? "A" : edgeMap.get(member.id) || weighted([["F", 60], ["B", 40]]);
    const wTpl = coach.workoutTemplates?.[wKeyOf(member.goal)];
    const nTpl = coach.nutritionTemplates?.[nKeyOf(member.goal)];
    const specs = { A: () => [int(2, 26)], B: () => { const p = int(38, 62); return [p, int(1, Math.min(22, p - 32))]; }, F: () => { const p3 = int(72, 95); const p2 = p3 - int(33, 38); return [p3, p2, int(1, Math.min(20, p2 - 32))]; }, C: () => [int(36, 70)], D: () => [] }[scenario]();
    const firstPaid = specs.length ? paidAtDaysAgo(specs[0]) : null;
    const enrolledAt = firstPaid ? new Date(firstPaid.getTime() - 2 * DAY) : new Date(NOW.getTime() - int(1, 5) * DAY);

    const enrollment = await prisma.enrollment.create({ data: { memberId: member.id, classId: cls.id, createdAt: enrolledAt, isActive: true } });

    // برنامه‌ی زمانی شاگرد: گروهی از خود کلاس، خصوصی/نیمه‌خصوصی از MemberSchedule
    let slots;
    if (cls.type === "GROUP") {
      slots = cls.schedules.map((s) => ({ ...s, kind: "CLASS" }));
    } else {
      const [days, start, end] = cls.type === "PRIVATE" ? PRIVATE_PAIRS[cls.privateCursor++ % PRIVATE_PAIRS.length] : cls.memberSlot || SEMI_PAIR;
      slots = [];
      for (const d of days) {
        const ms = await prisma.memberSchedule.create({ data: { enrollmentId: enrollment.id, memberId: member.id, classId: cls.id, dayOfWeek: d, startTime: start, endTime: end } });
        slots.push({ ...ms, kind: "MEMBER" });
      }
    }

    // دوره‌ی معلق (ثبت‌نام‌شده ولی هنوز شهریه نداده)
    if (scenario === "D") {
      await prisma.tuitionPeriod.create({
        data: { memberId: member.id, classId: cls.id, tuitionId: null, startDate: enrolledAt, endDate: addMonthsClamped(enrolledAt, 1), totalSessions: cls.totalSessions, usedSessions: 0, isActive: false },
      });
      stats.periods++;
      continue;
    }

    for (let pi = 0; pi < specs.length; pi++) {
      const paidAt = paidAtDaysAgo(specs[pi]);
      const isLast = pi === specs.length - 1;
      const gross = Number(cls.tuitionAmount);
      const disc = await recordDiscount(cls, gross);

      const classRule = resolveRule(coach.classShare?.[0], coach.classShare?.[1], clubSetting.classShareType, clubSetting.classShareValue);
      const planRule = resolveRule(coach.planShare?.[0], coach.planShare?.[1], clubSetting.planShareType, clubSetting.planShareValue);

      const items = [];
      const classShare = computeShare({ rule: classRule, gross, final: disc.final, coachDiscount: disc.coachDiscountAmount });
      items.push({ type: "CLASS", amount: disc.final, sharePercent: classShare.sharePercent, coachShareAmount: classShare.coachShareAmount });

      // دوره‌ی اول و آخر همیشه برنامه‌ی تمرینی و غذایی دارند؛ دوره‌های میانی گاهی
      const full = !extra && scenario !== "C";
      const wantsWorkout = full && Boolean(wTpl) && (pi === 0 || isLast || chance(0.5));
      const wantsNutrition = full && Boolean(nTpl) && (pi === 0 || isLast || chance(0.5));
      for (const [wants, type, price] of [[wantsWorkout, "WORKOUT_PLAN", coach.workoutPrice], [wantsNutrition, "NUTRITION_PLAN", coach.nutritionPrice]]) {
        if (!wants) continue;
        const sh = computeShare({ rule: planRule, gross: price, final: price });
        items.push({ type, amount: price, sharePercent: sh.sharePercent, coachShareAmount: sh.coachShareAmount });
      }
      const total = items.reduce((s, it) => s + it.amount, 0);
      const coachShare = items.reduce((s, it) => s + it.coachShareAmount, 0);
      coachShareTotals[coach.id] = (coachShareTotals[coach.id] || 0) + coachShare;

      const tuition = await prisma.tuition.create({
        data: {
          memberId: member.id,
          coachId: coach.id,
          classId: cls.id,
          amount: total,
          discountCodeId: disc.code ? disc.code.id : null,
          discountAmount: disc.discountAmount,
          discountCoachAmount: disc.coachDiscountAmount,
          paidAt,
          paymentMethod: weighted(PAYMENT_METHODS),
          note: disc.code ? `کد تخفیف ${disc.code.code}` : null,
          items: { create: items },
        },
      });
      stats.tuitions++;
      paidTuitionIds.push(tuition.id);
      (primaryTuitionByMember[member.id] ||= []).push({ tuition, cls });

      // دوره‌ی شهریه + جلسات
      const endDate = addMonthsClamped(paidAt, 1);
      const { rows, used } = planSessions({ slots, start: paidAt, end: endDate, totalSessions: cls.totalSessions });
      const isActive = isLast && scenario !== "C" && endDate > NOW && used < cls.totalSessions;
      const period = await prisma.tuitionPeriod.create({
        data: { memberId: member.id, tuitionId: tuition.id, classId: cls.id, startDate: paidAt, endDate, totalSessions: cls.totalSessions, usedSessions: used, isActive },
      });
      stats.periods++;

      // حضور و غیاب (+ گاهی ارزیابی جلسه)
      const plain = [];
      for (const r of rows) {
        const base = {
          memberId: member.id,
          classId: cls.id,
          classScheduleId: r.slot.kind === "CLASS" ? r.slot.id : null,
          memberScheduleId: r.slot.kind === "MEMBER" ? r.slot.id : null,
          tuitionPeriodId: period.id,
          date: r.date,
          status: r.status,
          note: r.status === "EXCUSED" ? "موجه (بیماری)" : r.status === "CANCELLED" ? "کلاس لغو شد" : null,
        };
        if (r.status === "PRESENT" && chance(0.25)) {
          await prisma.attendance.create({
            data: { ...base, evaluation: { create: { memberId: member.id, classId: cls.id, tuitionPeriodId: period.id, grade: weighted(GRADES), note: pick(EVAL_NOTES) } } },
          });
          stats.evaluations++;
        } else {
          plain.push(base);
        }
        stats.attendances++;
      }
      if (plain.length) await prisma.attendance.createMany({ data: plain, skipDuplicates: true });

      // اندازه‌گیری بدن: برای هر دوره‌ی شهریه (روند پیشرفت در ماه‌ها)
      if (!extra) {
        const b = member.body;
        const k = pi;
        const lose = ["WEIGHT_LOSS", "FAT_LOSS"].includes(member.goal);
        const gain = member.goal === "MUSCLE_GAIN";
        const noise = () => (rnd() - 0.5) * 0.6;
        const w = r1(member.weight + member.rate * k + noise());
        const bmiNow = r1(w / (member.height / 100) ** 2);
        const bodyFat = r1(Math.max(6, b.bodyFat + (lose ? -1.4 : gain ? -0.3 : -0.5) * k + noise() / 2));
        const fatMass = r1((w * bodyFat) / 100);
        const muscleMass = r1((w - fatMass) * 0.55 + (gain ? 0.7 : 0.2) * k);
        const bodyWater = r1((w - fatMass) * 0.73);
        const bmr = Math.round(10 * w + 6.25 * member.height - 5 * member.age + (member.female ? -161 : 5));
        const tdee = Math.round(bmr * 1.55);
        await prisma.memberBodyMeasurement.create({
          data: {
            memberId: member.id,
            tuitionPeriodId: period.id,
            weight: w,
            bmi: bmiNow,
            bodyFat,
            fatMass,
            muscleMass,
            bodyWater,
            neck: r1(b.neck + noise() / 3),
            shoulder: r1(b.shoulder + (gain ? 0.5 : 0) * k),
            chest: r1(b.chest + (gain ? 0.8 : lose ? -0.4 : 0.1) * k + noise()),
            waist: r1(b.waist + (lose ? -1.8 : gain ? 0.4 : -0.5) * k + noise()),
            abdomen: r1(b.abdomen + (lose ? -2 : gain ? 0.3 : -0.5) * k + noise()),
            hip: r1(b.hip + (lose ? -1.2 : gain ? 0.3 : 0) * k + noise()),
            armLeft: r1(b.arm + (gain ? 0.6 : 0.1) * k + noise()),
            armRight: r1(b.arm + 0.4 + (gain ? 0.6 : 0.1) * k + noise()),
            forearmLeft: r1(b.forearm + noise() / 2),
            forearmRight: r1(b.forearm + 0.3 + noise() / 2),
            thighLeft: r1(b.thigh + (gain ? 0.7 : lose ? -0.6 : 0.1) * k + noise()),
            thighRight: r1(b.thigh + 0.3 + (gain ? 0.7 : lose ? -0.6 : 0.1) * k + noise()),
            calfLeft: r1(b.calf + (gain ? 0.3 : 0) * k + noise() / 2),
            calfRight: r1(b.calf + 0.2 + (gain ? 0.3 : 0) * k + noise() / 2),
            wristLeft: r1(b.wrist),
            wristRight: r1(b.wrist + 0.2),
            ankleLeft: r1(b.ankle),
            ankleRight: r1(b.ankle + 0.1),
            bmr,
            tdee,
            targetCalories: Math.round(lose ? tdee * 0.85 : gain ? tdee * 1.1 : tdee),
            goalType: lose ? "loss" : gain ? "gain" : "maintain",
            activityLevel: "MODERATE",
            calculatedAt: paidAt,
            note: `اندازه‌گیری ماه ${pi + 1} — هدف: ${GOAL_LABEL[member.goal]}`,
            createdAt: new Date(Math.min(paidAt.getTime() + 2 * DAY, NOW.getTime())),
          },
        });
        stats.measurements++;
      }

      // برنامه‌های خریداری‌شده همراه شهریه
      if (wantsWorkout) {
        await assignWorkoutPlan(wTpl, { memberId: member.id, coachId: coach.id, classId: cls.id, tuitionPeriodId: period.id, isActive });
      }
      if (wantsNutrition) {
        await assignNutritionPlan(nTpl, { memberId: member.id, coachId: coach.id, tuitionPeriodId: period.id, isActive });
      }
    }
  }

  // --- خرید مستقل برنامه (بدون کلاس) ---
  const saleCandidates = shuffle(assignments.filter((a) => !a.extra && a.cls.coach.workoutTemplates?.base)).slice(0, 8);
  for (let i = 0; i < saleCandidates.length; i++) {
    const { member, cls } = saleCandidates[i];
    const coach = cls.coach;
    const type = i % 3 === 2 ? "NUTRITION_PLAN" : "WORKOUT_PLAN";
    const price = type === "WORKOUT_PLAN" ? coach.workoutPrice : coach.nutritionPrice;
    const planRule = resolveRule(coach.planShare?.[0], coach.planShare?.[1], clubSetting.planShareType, clubSetting.planShareValue);
    const sh = computeShare({ rule: planRule, gross: price, final: price });
    const tuition = await prisma.tuition.create({
      data: {
        memberId: member.id,
        coachId: coach.id,
        classId: null,
        amount: price,
        paidAt: paidAtDaysAgo(int(1, 40)),
        paymentMethod: weighted(PAYMENT_METHODS),
        note: "خرید مستقل برنامه",
        items: { create: [{ type, amount: price, sharePercent: sh.sharePercent, coachShareAmount: sh.coachShareAmount }] },
      },
      include: { items: true },
    });
    stats.tuitions++;
    stats.planSales++;
    coachShareTotals[coach.id] = (coachShareTotals[coach.id] || 0) + sh.coachShareAmount;
    paidTuitionIds.push(tuition.id);
    const itemId = tuition.items[0].id;
    if (type === "WORKOUT_PLAN") {
      await assignWorkoutPlan(coach.workoutTemplates[wKeyOf(member.goal)] || coach.workoutTemplates.base, { memberId: member.id, coachId: coach.id, classId: null, tuitionItemId: itemId, isActive: true });
    } else {
      await assignNutritionPlan(coach.nutritionTemplates[nKeyOf(member.goal)], { memberId: member.id, coachId: coach.id, tuitionItemId: itemId, isActive: true });
    }
  }

  // --- ردپای مالی: دو پرداخت اشتباه (حذف‌شده) + چند ویرایش روش پرداخت ---
  const withPayments = Object.keys(primaryTuitionByMember);
  for (let i = 0; i < 2 && withPayments.length; i++) {
    const memberId = Number(withPayments[i * 3 % withPayments.length]);
    const { cls } = primaryTuitionByMember[memberId][0];
    const amount = Number(cls.tuitionAmount);
    const paidAt = paidAtDaysAgo(int(3, 6));
    const mistaken = await prisma.tuition.create({
      data: {
        memberId,
        coachId: cls.coachId,
        classId: cls.id,
        amount,
        paidAt,
        paymentMethod: "CASH",
        note: "ثبت اشتباه (پرداخت تکراری)",
        deletedAt: new Date(NOW.getTime() - 2 * DAY),
        items: { create: [{ type: "CLASS", amount, sharePercent: null, coachShareAmount: 0 }] },
      },
    });
    await prisma.tuitionAuditLog.create({
      data: { tuitionId: mistaken.id, action: "DELETE", fromPaymentMethod: "CASH", fromNote: mistaken.note, amount, createdAt: new Date(NOW.getTime() - 2 * DAY) },
    });
    stats.deletedTuitions++;
  }
  for (const id of paidTuitionIds.slice(0, 3)) {
    const t = await prisma.tuition.findUnique({ where: { id } });
    if (!t) continue;
    const to = t.paymentMethod === "POS" ? "ONLINE" : "POS";
    await prisma.tuition.update({ where: { id }, data: { paymentMethod: to, editedAt: new Date(NOW.getTime() - DAY) } });
    await prisma.tuitionAuditLog.create({
      data: { tuitionId: id, action: "EDIT", fromPaymentMethod: t.paymentMethod, toPaymentMethod: to, fromNote: t.note, toNote: t.note, amount: t.amount, createdAt: new Date(NOW.getTime() - DAY) },
    });
  }

  // --- مصرف کد تخفیف ---
  for (const [code, count] of Object.entries(discountUsage)) {
    await prisma.discountCode.updateMany({ where: { code }, data: { usedCount: count } });
  }

  // --- تسویه با مربی‌ها (بخشی از سهم پرداخت شده، بقیه مانده) ---
  let payouts = 0;
  for (const coach of coaches) {
    const share = coachShareTotals[coach.id] || 0;
    if (share <= 0) continue;
    const paidPart = share * (coach.isGeneral ? 0.5 : (55 + int(0, 20)) / 100);
    const parts = chance(0.5) ? 2 : 1;
    for (let k = 0; k < parts; k++) {
      await prisma.coachPayout.create({
        data: {
          coachId: coach.id,
          amount: round(paidPart / parts, 1000),
          paidAt: new Date(NOW.getTime() - (k === 0 ? int(5, 14) : int(25, 40)) * DAY),
          paymentMethod: pick(["BANK_TRANSFER", "CARD_TO_CARD", "CASH"]),
          referenceCode: chance(0.7) ? String(int(100000, 999999)) : null,
          note: "تسویه دمو",
        },
      });
      payouts++;
    }
  }

  // --- هزینه‌های باشگاه ---
  const expenseDefs = [
    ["اجاره ماهانه سالن", "RENT", 85000000, "BANK_TRANSFER", [5, 35, 65]],
    ["قبض برق", "UTILITIES", 6200000, "CARD_TO_CARD", [12, 42]],
    ["قبض آب و گاز", "UTILITIES", 2100000, "CARD_TO_CARD", [15]],
    ["اینترنت و تلفن", "UTILITIES", 900000, "CARD_TO_CARD", [8, 38]],
    ["تعمیر تردمیل", "MAINTENANCE", 7500000, "CASH", [20]],
    ["خرید دمبل و وزنه", "EQUIPMENT", 24000000, "BANK_TRANSFER", [50]],
    ["حقوق منشی", "SALARY", 18000000, "BANK_TRANSFER", [3, 33, 63]],
    ["حقوق خدمات", "SALARY", 9000000, "BANK_TRANSFER", [3, 33]],
    ["مواد شوینده", "SUPPLIES", 1600000, "CASH", [10, 45]],
    ["خرید اقلام بوفه", "SUPPLIES", 3200000, "POS", [18]],
    ["تبلیغات اینستاگرام", "MARKETING", 5500000, "CARD_TO_CARD", [25]],
    ["چاپ بنر و تراکت", "MARKETING", 2400000, "CASH", [30]],
    ["بیمه و عوارض", "TAX_AND_LEGAL", 4800000, "BANK_TRANSFER", [28]],
  ];
  let expenseCount = 0;
  for (const [title, category, amount, method, daysList] of expenseDefs) {
    for (const d of daysList) {
      await prisma.expense.create({
        data: { title, category, amount, expenseDate: new Date(NOW.getTime() - d * DAY), paymentMethod: method, note: `${DEMO_NOTE} ${title}` },
      });
      expenseCount++;
    }
  }

  // --- گزارش نهایی ---
  const totalIncome = await prisma.tuition.aggregate({ where: { OR: [{ memberId: { in: members.map((m) => m.id) } }], deletedAt: null }, _sum: { amount: true } });
  console.log("\n✅ داده‌ی دمو ساخته شد:");
  console.log(`   مربی‌ها: ${coaches.length} (شامل «مربی عمومی»)`);
  console.log(`   شاگردها: ${members.length}  — بدون مربی (مربی عمومی): ${generalMemberIds.size}`);
  console.log(`   کلاس‌ها: ${coaches.reduce((s, c) => s + c.classes.length, 0)}`);
  console.log(`   شهریه‌ها: ${stats.tuitions} (+${stats.deletedTuitions} حذف‌شده)، خرید مستقل برنامه: ${stats.planSales}`);
  console.log(`   جمع دریافتی: ${Number(totalIncome._sum.amount || 0).toLocaleString("en-US")} تومان`);
  console.log(`   دوره‌ها: ${stats.periods}، حضور و غیاب: ${stats.attendances}، ارزیابی: ${stats.evaluations}، اندازه‌گیری: ${stats.measurements}`);
  console.log(`   برنامه تمرینی: ${stats.workoutPlans}، برنامه غذایی: ${stats.nutritionPlans}`);
  console.log(`   تسویه با مربی: ${payouts}، هزینه‌ها: ${expenseCount}، کد تخفیف: ${discountCodes.length}`);
  console.log(`\n🔑 ورود مربی‌ها (نمونه): demo.coach1 تا demo.coach9 و demo.general — رمز: ${DEMO_PASSWORD}`);
}

async function main() {
  console.log("🧹 پاک‌سازی داده‌ی دموی قبلی...");
  await resetDemo();
  if (process.argv.includes("--reset")) {
    console.log("✅ داده‌ی دمو پاک شد.");
    return;
  }
  console.log("⏳ در حال ساخت داده‌ی دمو (چند ثانیه صبر کنید)...");
  await seedDemo();
}

if (require.main === module) {
  main()
    .then(async () => await prisma.$disconnect())
    .catch(async (e) => {
      console.error("❌ خطا در ساخت داده‌ی دمو:", e);
      await prisma.$disconnect();
      process.exit(1);
    });
}

module.exports = { seedDemo, resetDemo };
