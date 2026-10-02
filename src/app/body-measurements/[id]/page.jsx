"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
Activity,
ArrowRight,
CalendarDays,
Ruler,
Save,
Scale,
Trash2,
UserRound,
} from "lucide-react";

import {
Alert,
Button,
Card,
Field,
Input,
SectionHeader,
} from "@/components/ui";

const measurementFields = [
{ key: "neck", label: "گردن" },
{ key: "shoulder", label: "سرشانه" },
{ key: "chest", label: "سینه" },
{ key: "waist", label: "کمر" },
{ key: "abdomen", label: "شکم" },
{ key: "hip", label: "باسن" },
{ key: "armRight", label: "بازو راست" },
{ key: "armLeft", label: "بازو چپ" },
{ key: "forearmRight", label: "ساعد راست" },
{ key: "forearmLeft", label: "ساعد چپ" },
{ key: "wristRight", label: "مچ دست راست" },
{ key: "wristLeft", label: "مچ دست چپ" },
{ key: "thighRight", label: "ران راست" },
{ key: "thighLeft", label: "ران چپ" },
{ key: "calfRight", label: "ساق راست" },
{ key: "calfLeft", label: "ساق چپ" },
{ key: "ankleRight", label: "مچ پا راست" },
{ key: "ankleLeft", label: "مچ پا چپ" },
];

const compositionFields = [
{ key: "bodyFat", label: "درصد چربی", suffix: "%" },
{ key: "bmi", label: "BMI", suffix: "" },
{ key: "muscleMass", label: "توده عضلانی", suffix: "kg" },
{ key: "fatMass", label: "توده چربی", suffix: "kg" },
{ key: "bodyWater", label: "آب بدن", suffix: "%" },
];

const numericKeys = [
"weight",
"bodyFat",
"bmi",
"neck",
"shoulder",
"chest",
"armRight",
"armLeft",
"forearmRight",
"forearmLeft",
"wristRight",
"wristLeft",
"waist",
"abdomen",
"hip",
"thighRight",
"thighLeft",
"calfRight",
"calfLeft",
"ankleRight",
"ankleLeft",
"muscleMass",
"fatMass",
"bodyWater",
];

function formatDate(value) {
if (!value) return "—";

try {
return new Intl.DateTimeFormat("fa-IR", {
year: "numeric",
month: "2-digit",
day: "2-digit",
}).format(new Date(value));
} catch {
return "—";
}
}

function memberName(member) {
if (!member) return "—";

return (
`${member.firstname || ""} ${member.lastname || ""}`.trim() ||
`شاگرد ${member.id || ""}`
);
}

function createInitialForm() {
const form = {
weight: "",
bodyFat: "",
bmi: "",


neck: "",
shoulder: "",
chest: "",

armRight: "",
armLeft: "",
forearmRight: "",
forearmLeft: "",
wristRight: "",
wristLeft: "",

waist: "",
abdomen: "",
hip: "",

thighRight: "",
thighLeft: "",
calfRight: "",
calfLeft: "",
ankleRight: "",
ankleLeft: "",

muscleMass: "",
fatMass: "",
bodyWater: "",

note: "",


};

return form;
}

function nullableNumber(value) {
if (value === "" || value === null || value === undefined) {
return null;
}

const number = Number(value);

return Number.isFinite(number) ? number : null;
}

export default function BodyMeasurementDetailPage() {
const params = useParams();
const router = useRouter();

const id = params?.id;

const [measurement, setMeasurement] = useState(null);
const backHref = measurement?.member?.id
  ? `/members/${measurement.member.id}/body-measurements`
  : "/body-measurements";
const [form, setForm] = useState(createInitialForm());

const [loading, setLoading] = useState(true);
const [saving, setSaving] = useState(false);
const [deleting, setDeleting] = useState(false);

const [error, setError] = useState("");
const [success, setSuccess] = useState("");

useEffect(() => {
if (!id) return;


let active = true;

async function loadMeasurement() {
  try {
    setLoading(true);
    setError("");

    const response = await fetch(
      `/api/body-measurements/${id}`,
      {
        cache: "no-store",
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data?.error || "خطا در دریافت اندازه‌گیری."
      );
    }

    if (!active) return;

    const item = data?.measurement || data;

    setMeasurement(item);

    const nextForm = createInitialForm();

    numericKeys.forEach((key) => {
      nextForm[key] =
        item?.[key] === null ||
        item?.[key] === undefined
          ? ""
          : String(item[key]);
    });

    nextForm.note = item?.note || "";

    setForm(nextForm);
  } catch (err) {
    if (active) {
      setError(
        err.message || "خطا در دریافت اندازه‌گیری."
      );
    }
  } finally {
    if (active) {
      setLoading(false);
    }
  }
}

loadMeasurement();

return () => {
  active = false;
};


}, [id]);

function updateField(key, value) {
setForm((current) => ({
...current,
[key]: value,
}));
}

function calculateBmi() {
const weight = Number(form.weight);
const height = Number(measurement?.member?.height);


if (
  !Number.isFinite(weight) ||
  weight <= 0 ||
  !Number.isFinite(height) ||
  height <= 0
) {
  setError(
    "برای محاسبه BMI، وزن و قد شاگرد باید معتبر باشد."
  );
  return;
}

const heightInMeters = height / 100;
const bmi = weight / (heightInMeters * heightInMeters);

updateField("bmi", bmi.toFixed(1));
setError("");


}

async function handleSave(event) {
event.preventDefault();


setError("");
setSuccess("");

try {
  setSaving(true);

  const payload = {};

  numericKeys.forEach((key) => {
    payload[key] = nullableNumber(form[key]);
  });

  payload.note = form.note.trim() || null;

  const response = await fetch(
    `/api/body-measurements/${id}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.error || "ذخیره تغییرات انجام نشد."
    );
  }

  const updated =
    data?.measurement || data;

  setMeasurement(updated);

  setSuccess("تغییرات با موفقیت ذخیره شد.");

  setTimeout(() => {
    setSuccess("");
  }, 3000);
} catch (err) {
  setError(
    err.message || "خطا در ذخیره تغییرات."
  );
} finally {
  setSaving(false);
}


}

async function handleDelete() {
const confirmed = window.confirm(
"آیا از حذف این رکورد اندازه‌گیری اطمینان دارید؟ این عملیات قابل بازگشت نیست."
);


if (!confirmed) return;

try {
  setDeleting(true);
  setError("");


const response = await fetch(`/api/body-measurements/${id}`, {
  method: "DELETE",
});

const text = await response.text();

let data = {};

if (text) {
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(
      `پاسخ نامعتبر از سرور دریافت شد. HTTP ${response.status}`
    );
  }
}

if (!response.ok) {
  throw new Error(
    data?.error ||
      data?.message ||
      `خطا در حذف اندازه‌گیری. HTTP ${response.status}`
  );
}



  if (!response.ok) {
    throw new Error(
      data?.error || "حذف اندازه‌گیری انجام نشد."
    );
  }

  router.push(backHref);
  router.refresh();
} catch (err) {
  setError(
    err.message || "خطا در حذف اندازه‌گیری."
  );
  setDeleting(false);
}


}

if (loading) {
return ( <div
     dir="rtl"
     className="mx-auto max-w-6xl space-y-6"
   > <SectionHeader
       eyebrow="BODY MEASUREMENTS"
       title="جزئیات اندازه‌گیری"
       description="در حال دریافت اطلاعات..."
     />


    <Card>
      <div className="flex items-center justify-center py-16 text-sm text-neutral-400">
        در حال دریافت اطلاعات اندازه‌گیری...
      </div>
    </Card>
  </div>
);


}

if (!measurement) {
return ( <div
     dir="rtl"
     className="mx-auto max-w-6xl space-y-6"
   >
<SectionHeader
eyebrow="BODY MEASUREMENTS"
title="اندازه‌گیری پیدا نشد"
action={
<Button
href="/body-measurements"
variant="secondary"
icon={<ArrowRight size={17} />}
>
بازگشت </Button>
}
/>


    {error && (
      <Alert variant="danger">
        {error}
      </Alert>
    )}
  </div>
);


}

return ( <div
   dir="rtl"
   className="mx-auto max-w-6xl space-y-6"
 >
<SectionHeader
eyebrow="BODY MEASUREMENTS"
title="جزئیات اندازه‌گیری"
description="مشاهده و ویرایش اطلاعات ثبت‌شده."
action={
<Button
href={backHref}
variant="secondary"
icon={<ArrowRight size={17} />}
>
بازگشت </Button>
}
/>


  {error && (
    <Alert variant="danger">
      {error}
    </Alert>
  )}

  {success && (
    <Alert>
      {success}
    </Alert>
  )}

  <Card>
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-600">
          <UserRound size={21} />
        </div>

        <div>
          <h2 className="text-base font-extrabold text-neutral-800">
            {memberName(measurement.member)}
          </h2>

          <div className="mt-2 flex flex-wrap gap-4 text-xs text-neutral-400">
            {measurement.member?.nationalCode && (
              <span>
                کد ملی:{" "}
                {measurement.member.nationalCode}
              </span>
            )}

            {measurement.member?.height && (
              <span>
                قد: {measurement.member.height} cm
              </span>
            )}

            <span className="flex items-center gap-1">
              <CalendarDays size={13} />
              {formatDate(measurement.createdAt)}
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-neutral-50 px-4 py-3 text-xs text-neutral-500">
        شناسه رکورد:{" "}
        <span className="font-extrabold text-neutral-700">
          {measurement.id}
        </span>
      </div>
    </div>
  </Card>

  <form
    onSubmit={handleSave}
    className="space-y-6"
  >
    <Card>
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600">
          <Scale size={18} />
        </div>

        <div>
          <h2 className="text-sm font-extrabold text-neutral-800">
            وزن و ترکیب بدنی
          </h2>

          <p className="mt-1 text-xs text-neutral-400">
            اطلاعات وضعیت فعلی بدن.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="وزن (kg)">
          <Input
            type="number"
            step="0.1"
            min="0"
            value={form.weight}
            onChange={(event) =>
              updateField(
                "weight",
                event.target.value
              )
            }
          />
        </Field>

        {compositionFields.map((field) => (
          <Field
            key={field.key}
            label={`${field.label}${
              field.suffix
                ? ` (${field.suffix})`
                : ""
            }`}
          >
            <Input
              type="number"
              step="0.1"
              min="0"
              value={form[field.key]}
              onChange={(event) =>
                updateField(
                  field.key,
                  event.target.value
                )
              }
            />
          </Field>
        ))}
      </div>

      <div className="mt-5">
        <Button
          type="button"
          variant="secondary"
          onClick={calculateBmi}
        >
          محاسبه BMI
        </Button>
      </div>
    </Card>

    <Card>
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600">
          <Ruler size={18} />
        </div>

        <div>
          <h2 className="text-sm font-extrabold text-neutral-800">
            اندازه‌های بدن
          </h2>

          <p className="mt-1 text-xs text-neutral-400">
            اندازه‌ها بر حسب سانتی‌متر هستند.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {measurementFields.map((field) => (
          <Field
            key={field.key}
            label={field.label}
          >
            <Input
              type="number"
              step="0.1"
              min="0"
              value={form[field.key]}
              onChange={(event) =>
                updateField(
                  field.key,
                  event.target.value
                )
              }
              placeholder="cm"
            />
          </Field>
        ))}
      </div>
    </Card>

    <Card>
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600">
          <Activity size={18} />
        </div>

        <div>
          <h2 className="text-sm font-extrabold text-neutral-800">
            یادداشت
          </h2>

          <p className="mt-1 text-xs text-neutral-400">
            توضیحات مربوط به این رکورد.
          </p>
        </div>
      </div>

      <Field label="یادداشت">
        <textarea
          value={form.note}
          onChange={(event) =>
            updateField(
              "note",
              event.target.value
            )
          }
          rows={5}
          placeholder="توضیحات..."
          className="w-full resize-y rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-800 outline-none transition placeholder:text-neutral-400 focus:border-accent-400 focus:ring-4 focus:ring-accent-50"
        />
      </Field>
    </Card>

    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
      <Button
        type="button"
        variant="danger"
        loading={deleting}
        icon={<Trash2 size={16} />}
        onClick={handleDelete}
      >
        حذف اندازه‌گیری
      </Button>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          href={backHref}
          type="button"
          variant="secondary"
        >
          انصراف
        </Button>

        <Button
          type="submit"
          loading={saving}
          icon={<Save size={17} />}
        >
          ذخیره تغییرات
        </Button>
      </div>
    </div>
  </form>
</div>


);
}
