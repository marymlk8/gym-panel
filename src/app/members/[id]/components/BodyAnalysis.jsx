import {
  Activity,
  AlertTriangle,
  Info,
  Layers,
  Ruler,
  Scale,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

import { Card, Empty, Metric, SmallLink } from "./BodyUi";
import { formatPersianDate, formatPersianNumber } from "@/lib/formatters";

const n = formatPersianNumber;
const f1 = (v) => n(v, { maximumFractionDigits: 1 });
const f2 = (v) => n(v, { maximumFractionDigits: 2 });

const TONE_CLASS = {
  success: "bg-success-50 text-success-800",
  warning: "bg-warning-50 text-warning-800",
  danger: "bg-danger-50 text-danger-800",
  info: "bg-info-50 text-info-800",
  neutral: "bg-neutral-100 text-neutral-600",
};

const ALERT_STYLE = {
  danger: { box: "border-danger-100 bg-danger-50 text-danger-800", icon: ShieldAlert },
  warning: { box: "border-warning-100 bg-warning-50 text-warning-800", icon: AlertTriangle },
  info: { box: "border-info-100 bg-info-50 text-info-800", icon: Info },
};

function Chip({ tone = "neutral", children }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${TONE_CLASS[tone] || TONE_CLASS.neutral}`}>
      {children}
    </span>
  );
}

function Signed({ value, digits = 1 }) {
  if (value == null) return <span className="text-neutral-300">—</span>;
  if (value === 0) return <span>{n(0)}</span>;
  return (
    <span dir="ltr">
      {value > 0 ? "+" : "−"}
      {n(Math.abs(value), { maximumFractionDigits: digits })}
    </span>
  );
}

/* ---------- ترکیب بدن ---------- */

function CompositionCard({ c }) {
  const fatPct = Math.min(100, Math.max(0, c.bodyFat));

  return (
    <Card icon={Layers} title="ترکیب بدن" subtitle="چربی در برابر توده‌ی بدون چربی">
      <div className="mb-4">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm font-extrabold text-neutral-900">
            چربی بدن <span className="t-num">{f1(c.bodyFat)}٪</span>
            {c.category && <Chip tone={c.category.tone}>{c.category.label}</Chip>}
          </span>
          <Chip tone={c.bodyFatSource === "measured" ? "success" : "info"}>
            {c.bodyFatSource === "measured" ? "اندازه‌گیری‌شده" : "برآورد از دور اندام"}
          </Chip>
        </div>

        <div className="flex h-3 overflow-hidden rounded-full bg-neutral-100" dir="rtl">
          <div className="h-full bg-primary-600" style={{ width: `${100 - fatPct}%` }} title="توده‌ی بدون چربی" />
          <div className="h-full bg-warning-600" style={{ width: `${fatPct}%` }} title="چربی" />
        </div>
        <div className="mt-1.5 flex justify-between text-[10px] font-bold text-neutral-400">
          <span>بدون چربی</span>
          <span>چربی</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Metric label="توده‌ی چربی" value={c.fatMass != null ? f1(c.fatMass) : null} unit="کیلوگرم" />
        <Metric label="توده‌ی بدون چربی" value={c.leanMass != null ? f1(c.leanMass) : null} unit="کیلوگرم" />
        <Metric label="FFMI" value={c.ffmi != null ? f1(c.ffmi) : null} hint={c.ffmiNormalized != null ? `نرمال‌شده با قد: ${f1(c.ffmiNormalized)}` : undefined} />
        <Metric label="FMI" value={c.fmi != null ? f1(c.fmi) : null} hint="چربی نسبت به قد" />
        {c.muscleMass != null && <Metric label="توده‌ی عضلانی" value={f1(c.muscleMass)} unit="کیلوگرم" />}
        {c.bodyWater != null && <Metric label="آب بدن" value={f1(c.bodyWater)} unit="٪" />}
      </div>

      {c.bodyFatSource === "estimated" && (
        <p className="mt-3 text-[10px] font-medium leading-5 text-neutral-400">
          این عدد با فرمول دور اندام (U.S. Navy) برآورد شده و خطای حدود ۳ تا ۴ درصد دارد. با ثبت چربی از دستگاه بدن‌سنج یا کالیپر، دقیق‌تر می‌شود.
        </p>
      )}
    </Card>
  );
}

/* ---------- بازترکیب بدن ---------- */

function recompositionText(r) {
  const fatDown = r.dFat < -0.2;
  const fatUp = r.dFat > 0.2;
  const leanDown = r.dLean < -0.5;
  const leanUp = r.dLean > 0.2;

  if (fatDown && !leanDown) return { tone: "success", text: "بازترکیب مطلوب: چربی کم شده و توده‌ی بدون چربی حفظ یا بیشتر شده است." };
  if (fatDown && leanDown) return { tone: "warning", text: "بخشی از کاهش وزن از توده‌ی بدون چربی بوده است. دریافت پروتئین و تمرین مقاومتی را بازبینی کنید." };
  if (fatUp && leanUp) return { tone: "info", text: "هم چربی و هم توده‌ی بدون چربی زیاد شده است. اگر هدف حجم‌دهی است، نسبت این دو را زیر نظر بگیرید." };
  if (fatUp) return { tone: "warning", text: "چربی زیاد شده و توده‌ی بدون چربی همراهش رشد نکرده است." };
  if (leanUp) return { tone: "success", text: "توده‌ی بدون چربی بیشتر شده و چربی تقریباً ثابت مانده است." };
  return { tone: "neutral", text: "ترکیب بدن تقریباً ثابت مانده است." };
}

function RecompositionCard({ r }) {
  const verdict = recompositionText(r);

  const rows = [
    { label: "وزن", value: r.dWeight, good: null },
    { label: "توده‌ی چربی", value: r.dFat, good: r.dFat < 0 },
    { label: "توده‌ی بدون چربی", value: r.dLean, good: r.dLean >= 0 },
  ];

  return (
    <Card
      icon={r.dWeight <= 0 ? TrendingDown : TrendingUp}
      title="تغییر ترکیب بدن"
      subtitle={`از ${formatPersianDate(r.fromDate)} تا ${formatPersianDate(r.toDate)} (${n(r.days)} روز)`}
    >
      <div className="grid grid-cols-3 gap-3">
        {rows.map((row) => (
          <div key={row.label} className="rounded-2xl border border-neutral-100 bg-neutral-50/60 px-3 py-3 text-center">
            <div className="text-[11px] font-semibold text-neutral-400">{row.label}</div>
            <div
              className={`t-num mt-1 text-lg font-extrabold ${
                row.good == null ? "text-neutral-900" : row.good ? "text-success-700" : "text-warning-700"
              }`}
            >
              <Signed value={row.value} />
            </div>
            <div className="text-[10px] font-bold text-neutral-400">کیلوگرم</div>
          </div>
        ))}
      </div>

      <div className={`mt-3 rounded-2xl px-4 py-3 text-xs font-bold leading-6 ${TONE_CLASS[verdict.tone]}`}>{verdict.text}</div>

      {r.estimated && (
        <p className="mt-2 text-[10px] font-medium leading-5 text-neutral-400">
          دست‌کم یکی از دو نقطه، چربی برآوردی (از دور اندام) دارد؛ تفکیک چربی و عضله تقریبی است.
        </p>
      )}
    </Card>
  );
}

/* ---------- نسبت‌ها و ریسک ---------- */

function RatioRow({ label, value, hint, chip }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-100 bg-neutral-50/60 px-4 py-3">
      <div>
        <div className="text-xs font-extrabold text-neutral-800">{label}</div>
        {hint && <div className="mt-0.5 text-[10px] font-medium text-neutral-400">{hint}</div>}
      </div>
      <div className="flex items-center gap-2">
        <span className="t-num text-lg font-extrabold text-neutral-900">{value}</span>
        {chip}
      </div>
    </div>
  );
}

function RatiosCard({ ratios }) {
  const { whtr, whr, vTaper, chestWaist } = ratios;

  return (
    <Card icon={Activity} title="نسبت‌های بدنی و ریسک" subtitle="از دور اندام‌ها">
      <div className="space-y-2.5">
        {whtr && (
          <RatioRow
            label="دور کمر به قد (WHtR)"
            value={f2(whtr.value)}
            hint="زیر ۰٫۵ مطلوب است"
            chip={<Chip tone={whtr.high ? "warning" : "success"}>{whtr.high ? "بالا" : "مطلوب"}</Chip>}
          />
        )}

        {whr && (
          <RatioRow
            label="دور کمر به باسن (WHR)"
            value={f2(whr.value)}
            hint={whr.limit ? `حد توصیه‌شده: زیر ${f2(whr.limit)}` : "برای ارزیابی ریسک، جنسیت لازم است"}
            chip={whr.high == null ? null : <Chip tone={whr.high ? "warning" : "success"}>{whr.high ? "بالا" : "مطلوب"}</Chip>}
          />
        )}

        {vTaper && (
          <div className="rounded-2xl border border-neutral-100 bg-neutral-50/60 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold text-neutral-800">نسبت V (سرشانه به کمر)</div>
                <div className="mt-0.5 text-[10px] font-medium text-neutral-400">مرجع زیبایی‌شناسی ورزشی: ۱٫۶۱۸</div>
              </div>
              <span className="t-num text-lg font-extrabold text-neutral-900">{f2(vTaper.value)}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-100">
              <div
                className="h-full rounded-full bg-primary-600"
                style={{ width: `${Math.min(100, Math.round((vTaper.value / vTaper.ideal) * 100))}%` }}
              />
            </div>
            <div className="mt-1 text-[10px] font-bold text-neutral-400">
              {n(Math.min(100, Math.round((vTaper.value / vTaper.ideal) * 100)))}٪ تا مرجع
            </div>
          </div>
        )}

        {chestWaist && <RatioRow label="دور سینه به کمر" value={f2(chestWaist.value)} />}
      </div>
    </Card>
  );
}

/* ---------- وزن سالم و پیش‌بینی ---------- */

function HealthyWeightCard({ hw, projection }) {
  // مقیاس نوار: از ۸۰٪ حداقل تا ۱۲۵٪ حداکثر. در RTL مقدار کم سمت راست است.
  const lo = hw.min * 0.8;
  const hi = hw.max * 1.25;
  const pos = (v) => Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100));

  const statusChip =
    hw.status === "within" ? (
      <Chip tone="success">در محدوده‌ی سالم</Chip>
    ) : hw.status === "above" ? (
      <Chip tone="warning">بالای محدوده</Chip>
    ) : (
      <Chip tone="warning">پایین محدوده</Chip>
    );

  return (
    <Card icon={Scale} title="وزن سالم و پیش‌بینی" subtitle="بر پایه‌ی BMI بین ۱۸٫۵ و ۲۴٫۹">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-extrabold text-neutral-900">
          <span className="t-num">{f1(hw.min)}</span> تا <span className="t-num">{f1(hw.max)}</span> کیلوگرم
        </span>
        {statusChip}
      </div>

      <div className="relative h-3 rounded-full bg-neutral-100" dir="rtl">
        <div
          className="absolute top-0 h-full rounded-full bg-success-100"
          style={{ right: `${pos(hw.min)}%`, width: `${pos(hw.max) - pos(hw.min)}%` }}
        />
        <div
          className="absolute -top-1 h-5 w-1.5 rounded-full bg-primary-800"
          style={{ right: `calc(${pos(hw.current)}% - 3px)` }}
          title={`وزن فعلی: ${f1(hw.current)}`}
        />
      </div>
      <div className="mt-1.5 text-[10px] font-bold text-neutral-400">
        وزن فعلی: <span className="t-num">{f1(hw.current)}</span> کیلوگرم
      </div>

      {projection?.direction ? (
        <div className="mt-4 space-y-2 rounded-2xl bg-neutral-50 px-4 py-3 text-xs font-medium leading-6 text-neutral-600">
          <p>
            <span className="t-num font-extrabold text-neutral-900">{f1(projection.remaining)}</span> کیلوگرم تا{" "}
            {projection.direction === "loss" ? "سقف" : "کف"} محدوده‌ی سالم باقی مانده است.
          </p>
          {projection.plannedWeeks && (
            <p>
              با سرعت امن {projection.direction === "loss" ? "(۰٫۵ تا ۱٪ وزن در هفته)" : "(۰٫۲۵ تا ۰٫۵٪ وزن در هفته)"}: حدود{" "}
              <span className="t-num font-extrabold text-neutral-900">{n(projection.plannedWeeks.min)}</span> تا{" "}
              <span className="t-num font-extrabold text-neutral-900">{n(projection.plannedWeeks.max)}</span> هفته.
            </p>
          )}
          {projection.weeklyRate != null && (
            <p>
              روند واقعی: <Signed value={projection.weeklyRate} digits={2} /> کیلوگرم در هفته
              {projection.actualWeeks ? (
                <>
                  {" "}
                  — با همین روند حدود <span className="t-num font-extrabold text-neutral-900">{n(projection.actualWeeks)}</span> هفته.
                </>
              ) : (
                " — روند فعلی به سمت محدوده نیست."
              )}
            </p>
          )}
        </div>
      ) : (
        <p className="mt-4 rounded-2xl bg-neutral-50 px-4 py-3 text-xs font-medium leading-6 text-neutral-500">
          وزن در محدوده‌ی سالم است. برای هدف عضله‌سازی یا چربی‌سوزی دقیق‌تر، به‌جای BMI به چربی و توده‌ی بدون چربی نگاه کنید.
        </p>
      )}
    </Card>
  );
}

/* ---------- تغییر دور اندام‌ها ---------- */

function CircumferenceCard({ items, symmetry }) {
  const groups = [...new Set(items.map((i) => i.group))];
  const deltaTone = { good: "success", watch: "warning", neutral: "neutral" };

  return (
    <Card icon={Ruler} title="تغییر دور اندام‌ها" subtitle="از اولین اندازه‌گیری تا آخرین (سانتی‌متر)">
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-4">
          {groups.map((g) => (
            <div key={g}>
              <h3 className="mb-1.5 text-[11px] font-extrabold text-neutral-400">{g}</h3>
              <div className="divide-y divide-neutral-100 rounded-2xl border border-neutral-100">
                {items
                  .filter((i) => i.group === g)
                  .map((i) => (
                    <div key={i.key} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                      <span className="font-bold text-neutral-700">{i.label}</span>
                      <span className="flex items-center gap-2">
                        {i.delta != null && (
                          <span className="t-num text-[11px] font-medium text-neutral-400">{f1(i.first)} ←</span>
                        )}
                        <span className="t-num font-extrabold text-neutral-900">{f1(i.latest)}</span>
                        {i.delta != null ? (
                          <Chip tone={deltaTone[i.tone]}>
                            <Signed value={i.delta} />
                          </Chip>
                        ) : (
                          <span className="w-8 text-center text-neutral-300">—</span>
                        )}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>

        <div>
          <h3 className="mb-1.5 text-[11px] font-extrabold text-neutral-400">تقارن چپ و راست</h3>
          {symmetry.length === 0 ? (
            <Empty>برای بررسی تقارن، دور هر دو طرف بدن را ثبت کنید.</Empty>
          ) : (
            <div className="space-y-2.5">
              {symmetry.map((s) => (
                <div
                  key={s.label}
                  className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
                    s.flag ? "border-warning-100 bg-warning-50" : "border-neutral-100 bg-neutral-50/60"
                  }`}
                >
                  <div>
                    <div className="font-extrabold text-neutral-800">{s.label}</div>
                    <div className="mt-0.5 text-[10px] font-medium text-neutral-500">
                      راست <span className="t-num">{f1(s.right)}</span> · چپ <span className="t-num">{f1(s.left)}</span>
                    </div>
                  </div>
                  <div className="text-left">
                    <div className="t-num font-extrabold text-neutral-900">
                      {f1(s.diff)} <span className="text-[10px] font-bold text-neutral-500">سانتی‌متر</span>
                    </div>
                    {s.flag && s.weaker && (
                      <div className="text-[10px] font-bold text-warning-800">سمت {s.weaker} ضعیف‌تر است</div>
                    )}
                  </div>
                </div>
              ))}
              <p className="text-[10px] font-medium leading-5 text-neutral-400">
                اختلاف بیش از ۲ سانتی‌متر یا ۵٪ علامت‌گذاری می‌شود. می‌تواند به حرکات اصلاحی یا تمرین یک‌طرفه منجر شود.
              </p>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

/* ============================================================
   بخش «تحلیل ترکیب بدن»
============================================================ */

export default function BodyAnalysis({ analysis, memberId }) {
  if (!analysis) return null;

  const a = analysis;

  return (
    <section className="space-y-6" aria-label="تحلیل ترکیب بدن">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="t-section-title">تحلیل ترکیب بدن</h2>
          <p className="text-[11px] font-medium text-neutral-400">
            برآوردهای آموزشی بر پایه‌ی اندازه‌گیری‌ها؛ جایگزین ارزیابی پزشکی نیست
            {a.latestDate ? ` · آخرین اندازه‌گیری ${formatPersianDate(a.latestDate)}` : ""}
          </p>
        </div>
      </div>

      {!a.hasData ? (
        <Empty>
          برای دیدن تحلیل، ابتدا یک اندازه‌گیری بدنی ثبت کنید.{" "}
          <SmallLink href={`/body-measurements/new?memberId=${memberId}`} primary>
            ثبت اندازه‌گیری
          </SmallLink>
        </Empty>
      ) : (
        <>
          {a.alerts.length > 0 && (
            <div className="space-y-2">
              {a.alerts.map((alert, i) => {
                const style = ALERT_STYLE[alert.level] || ALERT_STYLE.info;
                const Icon = style.icon;
                return (
                  <div key={i} className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs font-bold leading-6 ${style.box}`}>
                    <Icon size={16} className="mt-1 shrink-0" />
                    <span>{alert.text}</span>
                  </div>
                );
              })}
            </div>
          )}

          {a.missing.length > 0 && (
            <p className="rounded-2xl bg-neutral-50 px-4 py-3 text-[11px] font-medium leading-6 text-neutral-500">
              برای تحلیل کامل‌تر، این موارد را ثبت کنید: {a.missing.join("، ")}.
            </p>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            {a.composition && <CompositionCard c={a.composition} />}
            {a.recomposition && <RecompositionCard r={a.recomposition} />}
            {a.ratios && <RatiosCard ratios={a.ratios} />}
            {a.healthyWeight && <HealthyWeightCard hw={a.healthyWeight} projection={a.projection} />}
          </div>

          {a.circumferences.length > 0 && <CircumferenceCard items={a.circumferences} symmetry={a.symmetry} />}
        </>
      )}
    </section>
  );
}
