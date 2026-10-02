"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
ArrowRight,
CalendarDays,
ChevronLeft,
ChevronRight,
Eye,
Plus,
Scale,
Ruler,
Activity,
Droplets,
Percent,
} from "lucide-react";

import {
Alert,
Button,
Card,
SectionHeader,
} from "@/components/ui";

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];

function formatDate(value) {
if (!value) return "—";

try {
return new Intl.DateTimeFormat("fa-IR", {
year: "numeric",
month: "long",
day: "numeric",
}).format(new Date(value));
} catch {
return "—";
}
}

function formatNumber(value, suffix = "") {
if (value === null || value === undefined || value === "") {
return "—";
}

const number = Number(value);

if (!Number.isFinite(number)) {
return "—";
}

return `${number.toLocaleString("fa-IR", {
    maximumFractionDigits: 2,
  })}${suffix}`;
}

function calculateAverage(data, key) {
const values = data
.map((item) => Number(item?.[key]))
.filter((value) => Number.isFinite(value));

if (!values.length) {
return null;
}

return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function getPeriodTitle(measurement) {
const period = measurement?.tuitionPeriod;

if (!period) {
return "دوره بدون عنوان";
}

if (period.startDate) {
try {
return new Intl.DateTimeFormat("fa-IR", {
year: "numeric",
month: "long",
}).format(new Date(period.startDate));
} catch {
return `دوره ${period.id}`;
}
}

return `دوره ${period.id}`;
}

function getMeasurementDate(measurement) {
return measurement?.createdAt || measurement?.tuitionPeriod?.startDate;
}

function StatCard({ icon: Icon, label, value, description }) {
return ( <Card className="p-5"> <div className="flex items-start justify-between gap-4"> <div> <div className="text-sm text-slate-500">{label}</div>


      <div className="mt-2 text-2xl font-bold text-slate-900">
        {value}
      </div>

      {description ? (
        <div className="mt-1 text-xs text-slate-500">
          {description}
        </div>
      ) : null}
    </div>

    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
      <Icon size={20} />
    </div>
  </div>
</Card>


);
}

function MiniStat({ label, value }) {
return ( <div className="rounded-xl border border-slate-200 bg-slate-50 p-4"> <div className="text-xs text-slate-500">{label}</div>


  <div className="mt-1 text-base font-bold text-slate-900">
    {value}
  </div>
</div>


);
}

export default function MemberBodyMeasurementsPage() {
const params = useParams();

const memberId = params?.id;

const [member, setMember] = useState(null);
const [measurements, setMeasurements] = useState([]);
const [loading, setLoading] = useState(true);
const [error, setError] = useState("");

const [page, setPage] = useState(1);
const [pageSize, setPageSize] = useState(5);

useEffect(() => {
if (!memberId) return;


let active = true;

async function loadMeasurements() {
  try {
    setLoading(true);
    setError("");

    const response = await fetch(
      `/api/body-measurements?memberId=${encodeURIComponent(
        memberId
      )}`,
      {
        cache: "no-store",
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data?.error ||
          "خطا در دریافت اندازه‌گیری‌های شاگرد."
      );
    }

    if (!active) return;

    const list = Array.isArray(data)
      ? data
      : Array.isArray(data?.measurements)
        ? data.measurements
        : [];

    setMeasurements(list);

    if (list.length > 0 && list[0]?.member) {
      setMember(list[0].member);
    }
  } catch (err) {
    if (!active) return;

    setError(
      err?.message ||
        "خطا در دریافت اندازه‌گیری‌های شاگرد."
    );

    setMeasurements([]);
  } finally {
    if (active) {
      setLoading(false);
    }
  }
}

loadMeasurements();

return () => {
  active = false;
};


}, [memberId]);

useEffect(() => {
if (!memberId || member) return;


let active = true;

async function loadMember() {
  try {
    const response = await fetch(
      `/api/members/${memberId}`,
      {
        cache: "no-store",
      }
    );

    if (!response.ok) return;

    const data = await response.json();

    if (!active) return;

    const loadedMember = data?.member || data;

    if (loadedMember?.id) {
      setMember(loadedMember);
    }
  } catch {
    // در صورت خطا، اطلاعات شاگرد از رکورد اندازه‌گیری استفاده می‌شود.
  }
}

loadMember();

return () => {
  active = false;
};


}, [memberId, member]);

const sortedMeasurements = useMemo(() => {
return [...measurements].sort((a, b) => {
const dateA = new Date(
getMeasurementDate(a) || 0
).getTime();


  const dateB = new Date(
    getMeasurementDate(b) || 0
  ).getTime();

  return dateB - dateA;
});


}, [measurements]);

const latestMeasurement = useMemo(() => {
return sortedMeasurements.find(
(item) => Number.isFinite(Number(item?.weight))
) || sortedMeasurements[0] || null;
}, [sortedMeasurements]);

const initialWeightMeasurement = useMemo(() => {
const reversed = [...sortedMeasurements].reverse();


return (
  reversed.find(
    (item) => Number.isFinite(Number(item?.weight))
  ) || null
);


}, [sortedMeasurements]);

const currentWeight = Number.isFinite(
Number(latestMeasurement?.weight)
)
? Number(latestMeasurement.weight)
: null;

const initialWeight = Number.isFinite(
Number(initialWeightMeasurement?.weight)
)
? Number(initialWeightMeasurement.weight)
: null;

const averageWeight = useMemo(
() => calculateAverage(sortedMeasurements, "weight"),
[sortedMeasurements]
);

const averageBodyFat = useMemo(
() => calculateAverage(sortedMeasurements, "bodyFat"),
[sortedMeasurements]
);

const averageBmi = useMemo(
() => calculateAverage(sortedMeasurements, "bmi"),
[sortedMeasurements]
);

const totalPages = Math.max(
1,
Math.ceil(sortedMeasurements.length / pageSize)
);

const currentPage = Math.min(page, totalPages);

const paginatedMeasurements = useMemo(() => {
const start = (currentPage - 1) * pageSize;


return sortedMeasurements.slice(
  start,
  start + pageSize
);


}, [sortedMeasurements, currentPage, pageSize]);

const memberName =
member?.firstname || member?.lastname
? `${member?.firstname || ""} ${
          member?.lastname || ""
        }`.trim()
: "شاگرد";

const memberHeight = member?.height
? formatNumber(member.height, " cm")
: "—";

if (loading) {
return ( <div className="space-y-6"> <SectionHeader
       title="اندازه‌گیری بدنی"
       description="در حال دریافت سوابق اندازه‌گیری شاگرد..."
     />


    <Card className="p-8">
      <div className="text-center text-sm text-slate-500">
        در حال بارگذاری...
      </div>
    </Card>
  </div>
);


}

return ( <div className="space-y-6">
{/* Header */} <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between"> <div className="flex items-start gap-3">
<Link
href={`/members/${memberId}?tab=body`}
className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
title="بازگشت به صفحه شاگرد"
> <ArrowRight size={18} /> </Link>


      <div>
        <div className="text-sm text-slate-500">
          {memberName}
        </div>

        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          اندازه‌گیری بدنی
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          بررسی روند تغییرات بدنی شاگرد در دوره‌های مختلف
        </p>
      </div>
    </div>

    <Button
      href={`/body-measurements/new?memberId=${memberId}`}
      icon={<Plus size={18} />}
    >
      ثبت اندازه‌گیری جدید
    </Button>
  </div>

  {error ? (
    <Alert variant="danger">
      {error}
    </Alert>
  ) : null}

  {/* Empty State */}
  {!latestMeasurement ? (
    <Card className="p-10">
      <div className="mx-auto max-w-md text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
          <Ruler size={26} />
        </div>

        <h2 className="mt-4 text-lg font-bold text-slate-900">
          هنوز اندازه‌گیری بدنی ثبت نشده است
        </h2>

        <p className="mt-2 text-sm leading-6 text-slate-500">
          برای این شاگرد هنوز هیچ رکوردی ثبت نشده است.
          اولین اندازه‌گیری را ثبت کنید تا روند تغییرات
          بدنی او در این صفحه قابل مشاهده باشد.
        </p>

        <div className="mt-5">
          <Button
            href={`/body-measurements/new?memberId=${memberId}`}
            icon={<Plus size={18} />}
          >
            ثبت اولین اندازه‌گیری
          </Button>
        </div>
      </div>
    </Card>
  ) : (
    <>
      {/* Latest Measurement */}
      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-bold text-slate-900">
                آخرین اندازه‌گیری
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                {getPeriodTitle(latestMeasurement)}
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500">
              <CalendarDays size={15} />

              {formatDate(
                getMeasurementDate(latestMeasurement)
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 p-5 md:grid-cols-5">
          <MiniStat
            label="وزن اولیه"
            value={formatNumber(
              initialWeight,
              " kg"
            )}
          />

          <MiniStat
            label="وزن فعلی"
            value={formatNumber(
              currentWeight,
              " kg"
            )}
          />

          <MiniStat
            label="چربی بدن"
            value={formatNumber(
              latestMeasurement.bodyFat,
              " %"
            )}
          />

          <MiniStat
            label="BMI"
            value={formatNumber(
              latestMeasurement.bmi
            )}
          />

          <MiniStat
            label="قد"
            value={memberHeight}
          />
        </div>
      </Card>

      {/* Average Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Scale}
          label="میانگین وزن"
          value={formatNumber(
            averageWeight,
            " kg"
          )}
          description="بر اساس رکوردهای دارای وزن"
        />

        <StatCard
          icon={Percent}
          label="میانگین چربی بدن"
          value={formatNumber(
            averageBodyFat,
            " %"
          )}
          description="بر اساس رکوردهای دارای چربی بدن"
        />

        <StatCard
          icon={Activity}
          label="میانگین BMI"
          value={formatNumber(averageBmi)}
          description="بر اساس رکوردهای دارای BMI"
        />

        <StatCard
          icon={Droplets}
          label="تعداد رکوردها"
          value={sortedMeasurements.length.toLocaleString(
            "fa-IR"
          )}
          description="کل دوره‌های ثبت‌شده"
        />
      </div>

      {/* Weight Chart */}
      <Card className="p-5">
        <div className="mb-5">
          <h2 className="font-bold text-slate-900">
            روند وزن
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            تغییرات وزن در دوره‌های ثبت‌شده
          </p>
        </div>

        <SimpleLineChart
          data={sortedMeasurements}
          valueKey="weight"
          suffix=" kg"
        />
      </Card>

      {/* Body Fat Chart */}
      <Card className="p-5">
        <div className="mb-5">
          <h2 className="font-bold text-slate-900">
            روند چربی بدن
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            تغییرات درصد چربی بدن در دوره‌های ثبت‌شده
          </p>
        </div>

        <SimpleLineChart
          data={sortedMeasurements}
          valueKey="bodyFat"
          suffix=" %"
        />
      </Card>

      {/* BMI Chart */}
      <Card className="p-5">
        <div className="mb-5">
          <h2 className="font-bold text-slate-900">
            روند BMI
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            تغییرات BMI در دوره‌های ثبت‌شده
          </p>
        </div>

        <SimpleLineChart
          data={sortedMeasurements}
          valueKey="bmi"
          suffix=""
        />
      </Card>

      {/* History */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bold text-slate-900">
              دوره‌های اندازه‌گیری
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              {sortedMeasurements.length.toLocaleString(
                "fa-IR"
              )}{" "}
              رکورد ثبت شده است.
            </p>
          </div>

          <div className="flex items-center gap-2 text-sm">
            <span className="text-slate-500">
              نمایش در هر صفحه:
            </span>

            <select
              value={pageSize}
              onChange={(event) => {
                setPage(1);
                setPageSize(Number(event.target.value));
              }}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-slate-400"
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-right text-xs text-slate-500">
                <th className="px-5 py-3 font-medium">
                  دوره
                </th>

                <th className="px-5 py-3 font-medium">
                  تاریخ
                </th>

                <th className="px-5 py-3 font-medium">
                  وزن
                </th>

                <th className="px-5 py-3 font-medium">
                  چربی بدن
                </th>

                <th className="px-5 py-3 font-medium">
                  BMI
                </th>

                <th className="px-5 py-3 font-medium">
                  عملیات
                </th>
              </tr>
            </thead>

            <tbody>
              {paginatedMeasurements.map(
                (measurement) => (
                  <tr
                    key={measurement.id}
                    className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70"
                  >
                    <td className="px-5 py-4 font-medium text-slate-900">
                      {getPeriodTitle(measurement)}
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {formatDate(
                        getMeasurementDate(
                          measurement
                        )
                      )}
                    </td>

                    <td className="px-5 py-4 text-slate-700">
                      {formatNumber(
                        measurement.weight,
                        " kg"
                      )}
                    </td>

                    <td className="px-5 py-4 text-slate-700">
                      {formatNumber(
                        measurement.bodyFat,
                        " %"
                      )}
                    </td>

                    <td className="px-5 py-4 text-slate-700">
                      {formatNumber(
                        measurement.bmi
                      )}
                    </td>

                    <td className="px-5 py-4">


<Link
  href={`/body-measurements/${measurement.id}`}
  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
>
  <Eye size={15} />
  مشاهده
</Link>




                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 ? (
          <div className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-slate-500">
              صفحه{" "}
              {currentPage.toLocaleString("fa-IR")} از{" "}
              {totalPages.toLocaleString("fa-IR")}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() =>
                  setPage((value) =>
                    Math.max(1, value - 1)
                  )
                }
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                title="صفحه قبل"
              >
                <ChevronRight size={17} />
              </button>

              {Array.from(
                { length: totalPages },
                (_, index) => index + 1
              )
                .filter((pageNumber) => {
                  if (totalPages <= 7) {
                    return true;
                  }

                  return (
                    pageNumber === 1 ||
                    pageNumber === totalPages ||
                    Math.abs(
                      pageNumber - currentPage
                    ) <= 1
                  );
                })
                .map(
                  (
                    pageNumber,
                    index,
                    pages
                  ) => {
                    const previousPage =
                      pages[index - 1];

                    const showDots =
                      previousPage &&
                      pageNumber - previousPage > 1;

                    return (
                      <span
                        key={pageNumber}
                        className="flex items-center gap-1"
                      >
                        {showDots ? (
                          <span className="px-1 text-slate-400">
                            ...
                          </span>
                        ) : null}

                        <button
                          type="button"
                          onClick={() =>
                            setPage(pageNumber)
                          }
                          className={`flex h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-xs transition ${
                            pageNumber ===
                            currentPage
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          {pageNumber.toLocaleString(
                            "fa-IR"
                          )}
                        </button>
                      </span>
                    );
                  }
                )}

              <button
                type="button"
                disabled={
                  currentPage === totalPages
                }
                onClick={() =>
                  setPage((value) =>
                    Math.min(
                      totalPages,
                      value + 1
                    )
                  )
                }
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                title="صفحه بعد"
              >
                <ChevronLeft size={17} />
              </button>
            </div>
          </div>
        ) : null}
      </Card>
    </>
  )}
</div>


);
}

function SimpleLineChart({ data, valueKey, suffix }) {
const validData = data
.filter((item) => {
const value = Number(item?.[valueKey]);


  return Number.isFinite(value);
})
.slice()
.reverse();


if (validData.length === 0) {
return ( <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-sm text-slate-500">
برای نمایش نمودار، حداقل یک مقدار معتبر ثبت شده لازم است. </div>
);
}

if (validData.length === 1) {
const value = Number(validData[0][valueKey]);


return (
  <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50">
    <div className="text-3xl font-bold text-slate-900">
      {formatNumber(value, suffix)}
    </div>

    <div className="mt-2 text-xs text-slate-500">
      فقط یک رکورد برای رسم روند وجود دارد.
    </div>
  </div>
);


}

const width = 900;
const height = 280;
const paddingX = 45;
const paddingY = 30;

const values = validData.map((item) =>
Number(item[valueKey])
);

const minValue = Math.min(...values);
const maxValue = Math.max(...values);
const range = maxValue - minValue || 1;

const points = validData.map((item, index) => {
const x =
paddingX +
(index / Math.max(validData.length - 1, 1)) *
(width - paddingX * 2);


const y =
  height -
  paddingY -
  ((Number(item[valueKey]) - minValue) / range) *
    (height - paddingY * 2);

return {
  x,
  y,
  value: Number(item[valueKey]),
  date: getMeasurementDate(item),
};


});

const path = points
.map((point, index) => {
return `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`;
})
.join(" ");

return ( <div className="overflow-x-auto"> <div className="min-w-[700px]">
<svg
viewBox={`0 0 ${width} ${height}`}
className="h-64 w-full"
preserveAspectRatio="none"
role="img"
aria-label={`نمودار ${valueKey}`}
>
{[0, 0.25, 0.5, 0.75, 1].map(
(ratio) => {
const y =
paddingY +
ratio *
(height - paddingY * 2);


          return (
            <line
              key={ratio}
              x1={paddingX}
              x2={width - paddingX}
              y1={y}
              y2={y}
              stroke="currentColor"
              className="text-slate-200"
              strokeWidth="1"
            />
          );
        }
      )}

      <path
        d={path}
        fill="none"
        stroke="currentColor"
        className="text-slate-900"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {points.map((point, index) => (
        <g key={`${point.date}-${index}`}>
          <circle
            cx={point.x}
            cy={point.y}
            r="5"
            fill="currentColor"
            className="text-slate-900"
          />

          <text
            x={point.x}
            y={point.y - 12}
            textAnchor="middle"
            className="fill-slate-700 text-[11px]"
          >
            {formatNumber(
              point.value,
              suffix
            )}
          </text>

          <text
            x={point.x}
            y={height - 8}
            textAnchor="middle"
            className="fill-slate-400 text-[11px]"
          >
            {formatDate(point.date)}
          </text>
        </g>
      ))}
    </svg>
  </div>
</div>


);
}
