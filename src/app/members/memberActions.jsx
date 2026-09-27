"use client";

import { toast } from "@/components/ui/ToastProvider";
import { useCallback, useEffect, useState } from "react";
import moment from "moment-jalaali";
import { toEnglishDigits } from "@/lib/formatters";


const inputClass =
  "w-full rounded-2xl border border-border bg-surface-muted px-4 py-3 text-sm text-foreground outline-none transition-all duration-200 placeholder:text-neutral-400 hover:border-primary-200 focus:border-primary-600 focus:bg-white focus:ring-4 focus:ring-primary-100";

const ltrInputClass = `${inputClass} text-left font-mono`;

const selectClass =
  "w-full appearance-none rounded-2xl border border-border bg-surface-muted px-4 py-3 text-sm text-foreground outline-none transition-all duration-200 hover:border-primary-200 focus:border-primary-600 focus:bg-white focus:ring-4 focus:ring-primary-100";

const actionButtonClass =
  "rounded-2xl px-4 py-2.5 text-xs font-bold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50";

export default function MemberActions({ member, refreshMembers }) {
  const [isEditing, setIsEditing] = useState(false);

  const [firstname, setFirstname] = useState(member.firstname || "");
  const [lastname, setLastname] = useState(member.lastname || "");
  const [phone, setPhone] = useState(
    toEnglishDigits(member.phone) || ""
  );
  const [nationalCode, setNationalCode] = useState(
    toEnglishDigits(member.nationalCode) || ""
  );
  const [birthDay, setbirthDay] = useState("");
  const [level, setLevel] = useState(member.level || "BEGINNER");
  const [loading, setLoading] = useState(false);

  const resetForm = useCallback(() => {
    setFirstname(member.firstname || "");
    setLastname(member.lastname || "");
    setPhone(toEnglishDigits(member.phone) || "");
    setNationalCode(toEnglishDigits(member.nationalCode) || "");
    setLevel(member.level || "PUBLIC");

    if (member.birthDay) {
      setbirthDay(moment(member.birthDay).format("jYYYY/jMM/jDD"));
    } else {
      setbirthDay("");
    }
  }, [member]);

  // سینک کردن فرم با اطلاعات شاگرد
  useEffect(() => {
    const timer = setTimeout(resetForm, 0);
    return () => clearTimeout(timer);
  }, [resetForm]);

  const handleCancel = () => {
    resetForm();
    setIsEditing(false);
  };

  async function handleUpdate(e) {
    e.preventDefault();

    if (!firstname.trim() || !lastname.trim()) {
      toast.error("لطفاً نام و نام خانوادگی را وارد کنید.");
      return;
    }

    const ok = window.confirm(
      "آیا از ویرایش اطلاعات این شاگرد اطمینان دارید؟"
    );

    if (!ok) return;

    setLoading(true);

    try {
      let gregorianDate = null;

      if (birthDay) {
        const cleanbirthDay = toEnglishDigits(birthDay);
        const m = moment(cleanbirthDay, "jYYYY/jMM/jDD");

        if (m.isValid()) {
          gregorianDate = m.toDate();
        } else {
          toast.error(
            "تاریخ واردشده معتبر نیست (الگو: 1380/05/20)"
          );
          setLoading(false);
          return;
        }
      }

      const res = await fetch(`/api/members/${member.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          firstname: firstname.trim(),
          lastname: lastname.trim(),
          phone: toEnglishDigits(phone).trim(),
          nationalCode: toEnglishDigits(nationalCode).trim(),
          birthDay: gregorianDate,
          level,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || "ویرایش انجام نشد");
      }

      toast.success("ویرایش با موفقیت انجام شد");

      setIsEditing(false);

      if (typeof refreshMembers === "function") {
        refreshMembers();
      }
    } catch (err) {
      toast.error(err.message || "خطایی در ویرایش اطلاعات رخ داد");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  // =========================
  // فرم ویرایش
  // =========================
  if (isEditing) {
    return (
      <form
        onSubmit={handleUpdate}
        className="space-y-5 rounded-[28px] border border-border bg-surface p-5 shadow-sm"
        dir="rtl"
      >
        {/* عنوان */}
        <div className="flex items-center gap-3 border-b border-border pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
            <span className="text-sm font-bold">۰۱</span>
          </div>

          <div>
            <div className="text-sm font-bold text-foreground">
              ویرایش مشخصات شاگرد
            </div>

            <div className="mt-1 text-[11px] text-muted-foreground">
              اطلاعات پایه شاگرد را ویرایش کنید.
            </div>
          </div>
        </div>

        {/* نام */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-xs font-bold text-muted-foreground">
              نام
            </label>

            <input
              className={inputClass}
              value={firstname}
              onChange={(e) => setFirstname(e.target.value)}
              placeholder="نام شاگرد"
              required
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-bold text-muted-foreground">
              نام خانوادگی
            </label>

            <input
              className={inputClass}
              value={lastname}
              onChange={(e) => setLastname(e.target.value)}
              placeholder="نام خانوادگی شاگرد"
              required
            />
          </div>
        </div>

        {/* تماس و کد ملی */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-xs font-bold text-muted-foreground">
              شماره تماس
            </label>

            <input
              className={ltrInputClass}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="09123456789"
              dir="ltr"
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-bold text-muted-foreground">
              کد ملی
            </label>

            <input
              className={ltrInputClass}
              value={nationalCode}
              onChange={(e) => setNationalCode(e.target.value)}
              placeholder="کد ملی"
              dir="ltr"
            />
          </div>
        </div>

        {/* تاریخ و سطح */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-xs font-bold text-muted-foreground">
              تاریخ تولد
            </label>

            <input
              className={ltrInputClass}
              value={birthDay}
              onChange={(e) => setbirthDay(e.target.value)}
              placeholder="1380/01/15"
              dir="ltr"
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-bold text-muted-foreground">
              سطح شاگرد
            </label>

            <select
  className={selectClass}
  value={level}
  onChange={(e) => setLevel(e.target.value)}
>
  <option value="BEGINNER">مبتدی</option>
  <option value="ELEMENTARY">ابتدایی</option>
  <option value="INTERMEDIATE">متوسط</option>
  <option value="UPPER_INTERMEDIATE">متوسط رو به بالا</option>
  <option value="ADVANCED">پیشرفته</option>
  <option value="PROFESSIONAL">حرفه‌ای</option>
            </select>
          </div>
        </div>

        {/* دکمه‌ها */}
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
          <button
            type="submit"
            disabled={loading}
            className={`${actionButtonClass} bg-primary-800 text-white shadow-sm hover:bg-primary-900 hover:shadow-md`}
          >
            {loading ? "در حال ذخیره..." : "ذخیره تغییرات"}
          </button>

          <button
            type="button"
            onClick={handleCancel}
            disabled={loading}
            className={`${actionButtonClass} border border-border bg-surface-muted text-muted-foreground hover:border-primary-200 hover:bg-primary-50 hover:text-primary-800`}
          >
            انصراف
          </button>
        </div>
      </form>
    );
  }

  // =========================
  // دکمه اکشن
  // =========================
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => setIsEditing(true)}
        className="rounded-xl border border-border bg-surface-muted px-3.5 py-2 text-xs font-bold text-muted-foreground transition-all duration-200 hover:border-primary-200 hover:bg-primary-50 hover:text-primary-800"
      >
        ویرایش
      </button>
    </div>
  );
}
