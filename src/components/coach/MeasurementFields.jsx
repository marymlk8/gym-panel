"use client";

import { Field, Input } from "@/components/ui";

export const measurementFields = [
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

export const compositionFields = [
  { key: "weight", label: "وزن (kg)" },
  { key: "bodyFat", label: "درصد چربی (%)" },
  { key: "bmi", label: "BMI" },
  { key: "muscleMass", label: "توده عضلانی (kg)" },
  { key: "fatMass", label: "توده چربی (kg)" },
  { key: "bodyWater", label: "آب بدن (%)" },
];

const ALL_KEYS = [...compositionFields, ...measurementFields].map((f) => f.key);

export function emptyMeasurementForm() {
  return Object.fromEntries([...ALL_KEYS.map((k) => [k, ""]), ["note", ""]]);
}

export function formFromMeasurement(m) {
  const form = emptyMeasurementForm();
  for (const key of ALL_KEYS) form[key] = m?.[key] ?? "";
  form.note = m?.note ?? "";
  return form;
}

// فقط فیلدهای اندازه‌گیری را به payload تبدیل می‌کند (خالی → null)
export function measurementPayload(form) {
  const payload = { note: form.note?.trim() || null };
  for (const key of ALL_KEYS) {
    const v = form[key];
    payload[key] = v === "" || v === null || v === undefined ? null : Number(v);
  }
  return payload;
}

function NumberGrid({ fields, form, onChange }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {fields.map((f) => (
        <Field key={f.key} label={f.label}>
          <Input
            type="number"
            step="0.1"
            min="0"
            inputMode="decimal"
            value={form[f.key]}
            onChange={(e) => onChange(f.key, e.target.value)}
          />
        </Field>
      ))}
    </div>
  );
}

export default function MeasurementFields({ form, onChange }) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-3 text-sm font-extrabold">ترکیب بدنی</h3>
        <NumberGrid fields={compositionFields} form={form} onChange={onChange} />
      </div>
      <div>
        <h3 className="mb-3 text-sm font-extrabold">دور اندام‌ها (cm)</h3>
        <NumberGrid fields={measurementFields} form={form} onChange={onChange} />
      </div>
      <Field label="یادداشت">
        <textarea
          rows={3}
          value={form.note}
          onChange={(e) => onChange("note", e.target.value)}
          className="w-full rounded-xl border border-border bg-white px-3 py-2 text-sm outline-none focus:border-primary-400"
        />
      </Field>
    </div>
  );
}
