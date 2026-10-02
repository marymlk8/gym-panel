// src/lib/nutrition/bodyAnalysis.js
// تحلیل ترکیب بدن از روی اندازه‌گیری‌های ثبت‌شده.
// تابع‌های این فایل «خالص» هستند (بدون دیتابیس و بدون React) و خروجی ساده و قابل‌ارسال به کلاینت می‌دهند.
//
// ⚠️ همه‌ی اعداد برآورد هستند، نه تشخیص پزشکی. در رابط کاربری هم باید همین‌طور نوشته شوند.

const num = (v) => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const round = (v, d = 1) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);
const DAY = 86400000;

/* ============================================================
   فرمول‌های پایه
============================================================ */

/** چربی بدن به روش دور اندام (U.S. Navy). همه‌ی ورودی‌ها سانتی‌متر. */
export function navyBodyFat({ gender, height, neck, waist, hip }) {
  if (!height || !neck || !waist) return null;

  let bf = null;

  if (gender === "MALE") {
    const d = waist - neck;
    if (d <= 0) return null;
    bf = 495 / (1.0324 - 0.19077 * Math.log10(d) + 0.15456 * Math.log10(height)) - 450;
  } else if (gender === "FEMALE") {
    if (!hip) return null;
    const d = waist + hip - neck;
    if (d <= 0) return null;
    bf = 495 / (1.29579 - 0.35004 * Math.log10(d) + 0.221 * Math.log10(height)) - 450;
  } else {
    return null;
  }

  if (!Number.isFinite(bf)) return null;
  return Math.min(60, Math.max(2, bf));
}

/** دسته‌بندی چربی بدن (ACE) */
export function bodyFatCategory(bf, gender) {
  if (bf == null || !gender) return null;
  const m = gender === "MALE";
  const bands = m
    ? [[6, "ضروری", "danger"], [14, "ورزشکار", "success"], [18, "تناسب‌اندام", "success"], [25, "متوسط", "warning"], [Infinity, "بالا", "danger"]]
    : [[14, "ضروری", "danger"], [21, "ورزشکار", "success"], [25, "تناسب‌اندام", "success"], [32, "متوسط", "warning"], [Infinity, "بالا", "danger"]];

  const hit = bands.find(([max]) => bf < max);
  return { label: hit[1], tone: hit[2] };
}

/* ============================================================
   آماده‌سازی نقطه‌های زمانی
============================================================ */

const SITES = [
  { key: "neck", label: "گردن", group: "بالاتنه", kind: "muscle" },
  { key: "shoulder", label: "سرشانه", group: "بالاتنه", kind: "muscle" },
  { key: "chest", label: "سینه", group: "بالاتنه", kind: "muscle" },
  { key: "waist", label: "کمر", group: "میان‌تنه", kind: "fat" },
  { key: "abdomen", label: "شکم", group: "میان‌تنه", kind: "fat" },
  { key: "hip", label: "باسن", group: "میان‌تنه", kind: "fat" },
  { key: "armRight", label: "بازو راست", group: "دست‌ها", kind: "muscle" },
  { key: "armLeft", label: "بازو چپ", group: "دست‌ها", kind: "muscle" },
  { key: "forearmRight", label: "ساعد راست", group: "دست‌ها", kind: "muscle" },
  { key: "forearmLeft", label: "ساعد چپ", group: "دست‌ها", kind: "muscle" },
  { key: "thighRight", label: "ران راست", group: "پاها", kind: "muscle" },
  { key: "thighLeft", label: "ران چپ", group: "پاها", kind: "muscle" },
  { key: "calfRight", label: "ساق راست", group: "پاها", kind: "muscle" },
  { key: "calfLeft", label: "ساق چپ", group: "پاها", kind: "muscle" },
];

const PAIRS = [
  { label: "بازو", right: "armRight", left: "armLeft" },
  { label: "ساعد", right: "forearmRight", left: "forearmLeft" },
  { label: "ران", right: "thighRight", left: "thighLeft" },
  { label: "ساق", right: "calfRight", left: "calfLeft" },
];

function toPoints(measurements = []) {
  return measurements
    .map((m) => {
      const raw = m.createdAt || m.tuitionPeriod?.startDate;
      const t = raw ? new Date(raw).getTime() : NaN;
      if (!Number.isFinite(t)) return null;

      const p = { id: m.id, t, date: new Date(t).toISOString() };
      p.weight = num(m.weight);
      p.bodyFat = num(m.bodyFat);
      p.fatMass = num(m.fatMass);
      p.muscleMass = num(m.muscleMass);
      p.bodyWater = num(m.bodyWater);
      for (const s of SITES) p[s.key] = num(m[s.key]);
      return p;
    })
    .filter(Boolean)
    .sort((a, b) => a.t - b.t); // قدیمی → جدید
}

/** چربی مؤثر برای هر نقطه: اندازه‌گیری‌شده، وگرنه برآورد دور اندام */
function effectiveBodyFat(p, gender, height) {
  if (p.bodyFat != null) return { value: p.bodyFat, source: "measured" };

  const est = navyBodyFat({
    gender,
    height,
    neck: p.neck,
    waist: gender === "MALE" ? p.abdomen ?? p.waist : p.waist,
    hip: p.hip,
  });

  return est != null ? { value: est, source: "estimated" } : { value: null, source: null };
}

function fatMassOf(p, bf) {
  if (p.fatMass != null) return p.fatMass;
  if (p.weight != null && bf != null) return (p.weight * bf) / 100;
  return null;
}

/** آخرین مقدار ثبت‌شده‌ی یک فیلد در میان نقطه‌ها */
function latestValue(points, key) {
  for (let i = points.length - 1; i >= 0; i--) {
    if (points[i][key] != null) return { value: points[i][key], point: points[i] };
  }
  return null;
}

/* ============================================================
   تحلیل اصلی
============================================================ */

/**
 * @param member        { gender, height, initialWeight }
 * @param measurements  رکوردهای اندازه‌گیری (هر ترتیبی)
 * @param savedEnergy   خروجی pickSavedEnergy (یا null)
 * @param hasMedical    آیا بیماری/دارو ثبت شده؟
 */
export function buildBodyAnalysis({ member, measurements = [], savedEnergy = null, hasMedical = false }) {
  const gender = member?.gender === "MALE" || member?.gender === "FEMALE" ? member.gender : null;
  const height = num(member?.height);
  const heightM = height ? height / 100 : null;

  const points = toPoints(measurements);
  const latest = points[points.length - 1] || null;

  const missing = [];
  if (!height) missing.push("قد شاگرد");
  if (!gender) missing.push("جنسیت شاگرد");
  if (!latest) missing.push("حداقل یک اندازه‌گیری بدنی");

  const result = {
    hasData: Boolean(latest),
    missing,
    pointsCount: points.length,
    weeklyRate: null,
    latestDate: latest?.date ?? null,
    gender,
    composition: null,
    ratios: null,
    healthyWeight: null,
    projection: null,
    recomposition: null,
    circumferences: [],
    symmetry: [],
    alerts: [],
  };

  if (!latest) return result;

  const alerts = result.alerts;

  /* ---------- وزن فعلی ---------- */
  const w = latestValue(points, "weight");
  const weight = w?.value ?? num(member?.initialWeight);

  /* ---------- ترکیب بدن ---------- */
  const bfNow = effectiveBodyFat(latest, gender, height);
  // اگر آخرین اندازه‌گیری چربی نداشت، آخرین نقطه‌ی دارای چربی را بگیر
  let bfRef = bfNow;
  let bfPoint = latest;
  if (bfNow.value == null) {
    for (let i = points.length - 2; i >= 0; i--) {
      const e = effectiveBodyFat(points[i], gender, height);
      if (e.value != null) {
        bfRef = e;
        bfPoint = points[i];
        break;
      }
    }
  }

  if (weight != null && bfRef.value != null) {
    const fatMass = fatMassOf({ ...bfPoint, weight: bfPoint.weight ?? weight }, bfRef.value);
    const baseWeight = bfPoint.weight ?? weight;
    const leanMass = fatMass != null ? baseWeight - fatMass : null;

    result.composition = {
      bodyFat: round(bfRef.value, 1),
      bodyFatSource: bfRef.source, // measured | estimated
      category: bodyFatCategory(bfRef.value, gender),
      fatMass: round(fatMass, 1),
      leanMass: round(leanMass, 1),
      ffmi: leanMass != null && heightM ? round(leanMass / heightM ** 2, 1) : null,
      ffmiNormalized: leanMass != null && heightM ? round(leanMass / heightM ** 2 + 6.1 * (1.8 - heightM), 1) : null,
      fmi: fatMass != null && heightM ? round(fatMass / heightM ** 2, 1) : null,
      muscleMass: latestValue(points, "muscleMass")?.value ?? null,
      bodyWater: latestValue(points, "bodyWater")?.value ?? null,
      basedOnDate: bfPoint.date,
    };
  } else if (weight != null && bfRef.value == null) {
    missing.push("چربی بدن یا (دور گردن + دور کمر" + (gender === "FEMALE" ? " + دور باسن" : "") + ")");
  }

  /* ---------- نسبت‌ها و ریسک ---------- */
  const waist = latestValue(points, "waist")?.value ?? null;
  const hip = latestValue(points, "hip")?.value ?? null;
  const shoulder = latestValue(points, "shoulder")?.value ?? null;
  const chest = latestValue(points, "chest")?.value ?? null;

  const whtr = waist && height ? waist / height : null;
  const whr = waist && hip ? waist / hip : null;
  const whrLimit = gender === "MALE" ? 0.9 : gender === "FEMALE" ? 0.85 : null;

  result.ratios = {
    whtr: whtr != null ? { value: round(whtr, 2), high: whtr > 0.5 } : null,
    whr: whr != null ? { value: round(whr, 2), limit: whrLimit, high: whrLimit ? whr > whrLimit : null } : null,
    vTaper: shoulder && waist ? { value: round(shoulder / waist, 2), ideal: 1.618 } : null,
    chestWaist: chest && waist ? { value: round(chest / waist, 2) } : null,
  };

  if (!result.ratios.whtr && !result.ratios.whr && !result.ratios.vTaper && !result.ratios.chestWaist) {
    result.ratios = null;
  }

  /* ---------- وزن سالم (بر اساس BMI ۱۸٫۵ تا ۲۴٫۹) ---------- */
  if (heightM && weight != null) {
    const min = 18.5 * heightM ** 2;
    const max = 24.9 * heightM ** 2;
    const status = weight < min ? "below" : weight > max ? "above" : "within";

    result.healthyWeight = {
      min: round(min, 1),
      max: round(max, 1),
      current: round(weight, 1),
      status,
      toTarget: status === "above" ? round(weight - max, 1) : status === "below" ? round(min - weight, 1) : 0,
    };

    // BMI بالا ولی چربی سالم → احتمالاً عضله
    const bmi = weight / heightM ** 2;
    if (bmi >= 25 && result.composition?.bodyFat != null && gender) {
      const limit = gender === "MALE" ? 20 : 28;
      if (result.composition.bodyFat < limit) {
        alerts.push({
          level: "info",
          text: "BMI بالاتر از محدوده‌ی عادی است، اما چربی بدن در محدوده‌ی سالم است؛ احتمالاً توده‌ی عضلانی بالاست و BMI به‌تنهایی گمراه‌کننده است.",
        });
      }
    }
  }

  /* ---------- روند وزن و پیش‌بینی ---------- */
  const wPoints = points.filter((p) => p.weight != null);
  let weeklyRate = null; // kg / week (رگرسیون خطی روی ۴ نقطه‌ی آخر)
  if (wPoints.length >= 2) {
    const recent = wPoints.slice(-4);
    const spanDays = (recent[recent.length - 1].t - recent[0].t) / DAY;
    if (spanDays >= 7) {
      const xs = recent.map((p) => (p.t - recent[0].t) / DAY);
      const ys = recent.map((p) => p.weight);
      const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
      const my = ys.reduce((a, b) => a + b, 0) / ys.length;
      const den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
      if (den > 0) {
        const slopePerDay = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / den;
        weeklyRate = slopePerDay * 7;
      }
    }
  }

  result.weeklyRate = round(weeklyRate, 2);

  if (result.healthyWeight && weight != null) {
    const hw = result.healthyWeight;
    const projection = { weeklyRate: round(weeklyRate, 2), direction: null, remaining: 0, plannedWeeks: null, actualWeeks: null };

    if (hw.status !== "within") {
      const loss = hw.status === "above";
      projection.direction = loss ? "loss" : "gain";
      projection.remaining = hw.toTarget;
      // سرعت امن: کاهش ۰٫۵ تا ۱٪ وزن در هفته، افزایش ۰٫۲۵ تا ۰٫۵٪
      const [slow, fast] = loss ? [0.005, 0.01] : [0.0025, 0.005];
      projection.plannedWeeks = {
        min: Math.max(1, Math.ceil(hw.toTarget / (weight * fast))),
        max: Math.max(1, Math.ceil(hw.toTarget / (weight * slow))),
      };

      if (weeklyRate != null && (loss ? weeklyRate < -0.05 : weeklyRate > 0.05)) {
        projection.actualWeeks = Math.max(1, Math.ceil(hw.toTarget / Math.abs(weeklyRate)));
      }
    }
    result.projection = projection;
  }

  /* ---------- بازترکیب بدن (اولین ← آخرین) ---------- */
  const comp = points
    .map((p) => {
      const bf = effectiveBodyFat(p, gender, height);
      const fm = fatMassOf(p, bf.value);
      return p.weight != null && fm != null ? { p, bf, fm, lean: p.weight - fm } : null;
    })
    .filter(Boolean);

  if (comp.length >= 2) {
    const a = comp[0];
    const b = comp[comp.length - 1];
    const days = Math.round((b.p.t - a.p.t) / DAY);

    if (days >= 7) {
      result.recomposition = {
        fromDate: a.p.date,
        toDate: b.p.date,
        days,
        dWeight: round(b.p.weight - a.p.weight, 1),
        dFat: round(b.fm - a.fm, 1),
        dLean: round(b.lean - a.lean, 1),
        estimated: a.bf.source === "estimated" || b.bf.source === "estimated",
      };
    }
  }

  /* ---------- تغییر دور اندام‌ها ---------- */
  for (const s of SITES) {
    const withVal = points.filter((p) => p[s.key] != null);
    if (withVal.length === 0) continue;

    const first = withVal[0][s.key];
    const last = withVal[withVal.length - 1][s.key];
    const delta = withVal.length >= 2 ? round(last - first, 1) : null;

    let tone = "neutral";
    if (delta != null && delta !== 0) {
      if (s.kind === "fat") tone = delta < 0 ? "good" : "watch";
      else tone = delta > 0 ? "good" : "neutral";
    }

    result.circumferences.push({
      key: s.key,
      label: s.label,
      group: s.group,
      first: round(first, 1),
      latest: round(last, 1),
      delta,
      tone,
    });
  }

  /* ---------- تقارن چپ و راست ---------- */
  for (const pair of PAIRS) {
    const r = latestValue(points, pair.right);
    const l = latestValue(points, pair.left);
    if (!r || !l) continue;

    const diff = Math.abs(r.value - l.value);
    const pct = (diff / Math.max(r.value, l.value)) * 100;

    result.symmetry.push({
      label: pair.label,
      right: round(r.value, 1),
      left: round(l.value, 1),
      diff: round(diff, 1),
      pct: round(pct, 1),
      weaker: diff === 0 ? null : r.value < l.value ? "راست" : "چپ",
      flag: diff >= 2 || pct >= 5,
    });
  }

  /* ---------- هشدارها ---------- */
  const comp2 = result.composition;

  // سرعت تغییر وزن بین دو اندازه‌گیری آخر
  if (wPoints.length >= 2) {
    const a = wPoints[wPoints.length - 2];
    const b = wPoints[wPoints.length - 1];
    const weeks = (b.t - a.t) / DAY / 7;
    if (weeks >= 0.7) {
      const pctPerWeek = ((b.weight - a.weight) / weeks / a.weight) * 100;
      if (pctPerWeek <= -1.5) {
        alerts.push({
          level: "warning",
          text: `کاهش وزن سریع بوده است (حدود ${round(Math.abs(pctPerWeek), 1)}٪ وزن در هفته). سرعت امن معمولاً ۰٫۵ تا ۱٪ در هفته است؛ خطر از دست رفتن عضله وجود دارد.`,
        });
      } else if (pctPerWeek >= 1.5) {
        alerts.push({
          level: "warning",
          text: `افزایش وزن سریع بوده است (حدود ${round(pctPerWeek, 1)}٪ وزن در هفته). بخشی از آن احتمالاً چربی یا آب است.`,
        });
      }
    }
  }

  if (comp2?.bodyFat != null && gender) {
    const low = gender === "MALE" ? 8 : 15;
    if (comp2.bodyFat < low) {
      alerts.push({
        level: "warning",
        text: `درصد چربی (${comp2.bodyFat}٪) به محدوده‌ی چربی ضروری نزدیک است؛ کاهش بیشتر توصیه نمی‌شود.`,
      });
    }
  }

  if (savedEnergy?.targetCalories != null && savedEnergy?.bmr != null && savedEnergy.targetCalories < savedEnergy.bmr) {
    alerts.push({
      level: "danger",
      text: "کالری هدفِ ذخیره‌شده کمتر از متابولیسم پایه (BMR) است. هدف را بازبینی کنید.",
    });
  } else if (
    savedEnergy?.targetCalories != null &&
    savedEnergy?.tdee != null &&
    (savedEnergy.tdee - savedEnergy.targetCalories) / savedEnergy.tdee > 0.3
  ) {
    alerts.push({
      level: "warning",
      text: "کسری کالری هدف بیش از ۳۰٪ نگه‌دارنده است؛ برای بیشتر افراد خیلی تهاجمی است.",
    });
  }

  if (result.ratios?.whtr?.high) {
    alerts.push({
      level: "warning",
      text: `نسبت دور کمر به قد (${result.ratios.whtr.value}) از ۰٫۵ بیشتر است؛ نشانه‌ی افزایش چربی ناحیه‌ی شکم.`,
    });
  }

  const ageDays = Math.floor((Date.now() - latest.t) / DAY);
  if (ageDays > 45) {
    alerts.push({
      level: "info",
      text: `آخرین اندازه‌گیری ${ageDays} روز پیش ثبت شده است؛ تحلیل‌ها ممکن است قدیمی باشند.`,
    });
  }

  if (hasMedical && alerts.some((a) => a.level !== "info")) {
    alerts.push({
      level: "info",
      text: "برای این شاگرد بیماری یا داروی ثبت‌شده وجود دارد؛ پیش از تغییر برنامه، پرونده را مرور کنید.",
    });
  }

  result.missing = [...new Set(result.missing)];
  return result;
}
