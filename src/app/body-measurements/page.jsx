"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
Activity,
CalendarDays,
Eye,
Plus,
Ruler,
Search,
Scale,
UserRound,
} from "lucide-react";

import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  Input,
  SectionHeader,
  Table,
} from "@/components/ui";
import Pagination from "@/components/ui/Pagination";

const PAGE_SIZE = 10;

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

function numberValue(value, suffix = "") {
if (value === null || value === undefined || value === "") {
return "—";
}

return `${value}${suffix}`;
}

function getMemberName(measurement) {
const member = measurement?.member;

if (!member) return "—";

return (
`${member.firstname || ""} ${member.lastname || ""}`.trim() ||
"—"
);
}

export default function BodyMeasurementsPage() {
const [members, setMembers] = useState([]);
const [measurements, setMeasurements] = useState([]);

const [memberId, setMemberId] = useState("");
const [search, setSearch] = useState("");

const [loadingMembers, setLoadingMembers] = useState(true);
const [loadingMeasurements, setLoadingMeasurements] = useState(false);

const [error, setError] = useState("");

const [page, setPage] = useState(1);

useEffect(() => {
let active = true;


async function loadMembers() {
  try {
    setLoadingMembers(true);
    setError("");

    const response = await fetch("/api/members?mode=options", {
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data?.error || "خطا در دریافت فهرست شاگردها."
      );
    }

    if (!active) return;

    const list = Array.isArray(data)
      ? data
      : Array.isArray(data?.members)
        ? data.members
        : [];

    setMembers(list);
  } catch (err) {
    if (active) {
      setError(err.message || "خطا در دریافت شاگردها.");
    }
  } finally {
    if (active) {
      setLoadingMembers(false);
    }
  }
}

loadMembers();

return () => {
  active = false;
};


}, []);

useEffect(() => {
let active = true;



async function loadMeasurements() {
  if (!memberId) {
    setMeasurements([]);
    setError("");
    setLoadingMeasurements(false);
    return;
  }

  try {
    setLoadingMeasurements(true);
    setError("");

    const params = new URLSearchParams();
    params.set("memberId", String(memberId));

    const response = await fetch(
      `/api/body-measurements?${params.toString()}`,
      {
        cache: "no-store",
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data?.error || "خطا در دریافت اندازه‌گیری‌ها."
      );
    }

    if (!active) return;

    setMeasurements(
      Array.isArray(data)
        ? data
        : Array.isArray(data?.measurements)
          ? data.measurements
          : []
    );

    setPage(1);
  } catch (err) {
    if (active) {
      setError(
        err.message || "خطا در دریافت اندازه‌گیری‌ها."
      );
      setMeasurements([]);
    }
  } finally {
    if (active) {
      setLoadingMeasurements(false);
    }
  }
}

loadMeasurements();

return () => {
  active = false;
};




}, [memberId]);

const filteredMeasurements = useMemo(() => {
const query = search.trim().toLowerCase();


if (!query) return measurements;

return measurements.filter((item) => {
  const memberName = getMemberName(item).toLowerCase();

  return (
    memberName.includes(query) ||
    String(item?.member?.nationalCode || "")
      .toLowerCase()
      .includes(query)
  );
});


}, [measurements, search]);

const totalPages = Math.max(
1,
Math.ceil(filteredMeasurements.length / PAGE_SIZE)
);

const currentPage = Math.min(page, totalPages);

const paginatedMeasurements = filteredMeasurements.slice(
(currentPage - 1) * PAGE_SIZE,
currentPage * PAGE_SIZE
);

const selectedMember = members.find(
(member) => String(member.id) === String(memberId)
);

return ( <div
   dir="rtl"
   className="mx-auto max-w-7xl space-y-6"
 >
<SectionHeader
eyebrow="BODY MEASUREMENTS"
title="اندازه‌گیری بدن"
description="ثبت و پیگیری روند تغییرات وزن و اندازه‌های بدنی شاگردها."
action={
<Button
href="/body-measurements/new"
icon={<Plus size={17} />}
>
ثبت اندازه‌گیری جدید </Button>
}
/>


  {error && (
    <Alert variant="danger">
      {error}
    </Alert>
  )}

  <Card>
    <div className="grid gap-4 md:grid-cols-2">
      <Field label="شاگرد">
        <select
          value={memberId}
          onChange={(event) => {
            setMemberId(event.target.value);
            setSearch("");
          }}
          disabled={loadingMembers}
          className="w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-800 outline-none transition focus:border-accent-400 focus:ring-4 focus:ring-accent-50 disabled:cursor-not-allowed disabled:bg-neutral-50"
        >
          <option value="">
            {loadingMembers
              ? "در حال دریافت شاگردها..."
              : "همه شاگردها"}
          </option>

          {members.map((member) => (
            <option
              key={member.id}
              value={member.id}
            >
              {`${member.firstname || ""} ${
                member.lastname || ""
              }`.trim() || `شاگرد ${member.id}`}
            </option>
          ))}
        </select>
      </Field>

      <Field label="جستجو">
        <div className="relative">
          <Search
            size={17}
            className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400"
          />

          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="نام یا کد ملی شاگرد..."
            className="pr-11"
          />
        </div>
      </Field>
    </div>
  </Card>

  {selectedMember && (
    <Card>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-50 text-accent-600">
            <UserRound size={20} />
          </div>

          <div>
            <div className="text-sm font-extrabold text-neutral-800">
              {`${selectedMember.firstname || ""} ${
                selectedMember.lastname || ""
              }`.trim()}
            </div>

            <div className="mt-1 text-xs text-neutral-400">
              {selectedMember.nationalCode
                ? `کد ملی: ${selectedMember.nationalCode}`
                : "اطلاعات پایه شاگرد"}
            </div>
          </div>
        </div>

        <Button
          href={`/members/${selectedMember.id}`}
          variant="secondary"
          icon={<Eye size={16} />}
        >
          مشاهده شاگرد
        </Button>
      </div>
    </Card>
  )}

  <Card>
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-sm font-extrabold text-neutral-800">
          سوابق اندازه‌گیری
        </h2>

        <p className="mt-1 text-xs text-neutral-400">
          {filteredMeasurements.length} رکورد
        </p>
      </div>

      {loadingMeasurements && (
        <Badge variant="info">
          در حال دریافت...
        </Badge>
      )}
    </div>

    {paginatedMeasurements.length === 0 &&
    !loadingMeasurements ? (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 px-6 py-14 text-center">
  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-500">
    <Ruler size={24} />
  </div>

  <h3 className="text-sm font-extrabold text-neutral-800">
    هنوز اندازه‌گیری ثبت نشده است
  </h3>

  <p className="mt-2 max-w-md text-xs leading-6 text-neutral-400">
    {memberId
      ? "برای این شاگرد هنوز رکورد اندازه‌گیری ثبت نشده است."
      : "برای شروع، یک اندازه‌گیری جدید ثبت کنید."}
  </p>

  <div className="mt-5">
    <Button
      href="/body-measurements/new"
      icon={<Plus size={16} />}
    >
      ثبت اندازه‌گیری
    </Button>
  </div>
</div>

    ) : (
      <>
        <div className="overflow-x-auto">
          <Table>
            <thead>
              <tr>
                <th>شاگرد</th>
                <th>تاریخ</th>
                <th>وزن</th>
                <th>درصد چربی</th>
                <th>BMI</th>
                <th>دور کمر</th>
                <th>دور شکم</th>
                <th>دور باسن</th>
                <th>عملیات</th>
              </tr>
            </thead>

            <tbody>
              {paginatedMeasurements.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500">
                        <UserRound size={16} />
                      </div>

                      <div>
                        <div className="font-bold text-neutral-800">
                          {getMemberName(item)}
                        </div>

                        {item?.member?.nationalCode && (
                          <div className="mt-0.5 text-[11px] text-neutral-400">
                            {item.member.nationalCode}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>

                  <td>
                    <div className="flex items-center gap-1.5 text-neutral-600">
                      <CalendarDays size={14} />
                      {formatDate(item.createdAt)}
                    </div>
                  </td>

                  <td>
                    <div className="flex items-center gap-1.5 font-bold">
                      <Scale size={14} />
                      {numberValue(item.weight, " kg")}
                    </div>
                  </td>

                  <td>
                    {numberValue(item.bodyFat, " %")}
                  </td>

                  <td>
                    {numberValue(item.bmi)}
                  </td>

                  <td>
                    {numberValue(item.waist, " cm")}
                  </td>

                  <td>
                    {numberValue(item.abdomen, " cm")}
                  </td>

                  <td>
                    {numberValue(item.hip, " cm")}
                  </td>

                  <td>
                    <Link
                      href={`/body-measurements/${item.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-bold text-neutral-600 transition hover:bg-neutral-50"
                    >
                      <Eye size={15} />
                      مشاهده
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>

        {totalPages > 1 && (
          <div className="mt-5 border-t border-neutral-100 pt-5">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          </div>
        )}
      </>
    )}
  </Card>

  <div className="grid gap-4 sm:grid-cols-3">
    <Card>
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600">
          <Scale size={18} />
        </div>

        <div>
          <div className="text-xs text-neutral-400">
            آخرین وزن
          </div>

          <div className="mt-1 text-lg font-extrabold text-neutral-800">
            {filteredMeasurements[0]?.weight
              ? `${filteredMeasurements[0].weight} kg`
              : "—"}
          </div>
        </div>
      </div>
    </Card>

    <Card>
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600">
          <Activity size={18} />
        </div>

        <div>
          <div className="text-xs text-neutral-400">
            آخرین درصد چربی
          </div>

          <div className="mt-1 text-lg font-extrabold text-neutral-800">
            {filteredMeasurements[0]?.bodyFat
              ? `${filteredMeasurements[0].bodyFat} %`
              : "—"}
          </div>
        </div>
      </div>
    </Card>

    <Card>
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600">
          <Ruler size={18} />
        </div>

        <div>
          <div className="text-xs text-neutral-400">
            تعداد سوابق
          </div>

          <div className="mt-1 text-lg font-extrabold text-neutral-800">
            {filteredMeasurements.length}
          </div>
        </div>
      </div>
    </Card>
  </div>
</div>


);
}
