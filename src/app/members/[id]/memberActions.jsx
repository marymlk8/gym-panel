"use client";
import Image from "next/image";
import { toast } from "@/components/ui/ToastProvider";

import { useState, useEffect } from "react";
import moment from "moment-jalaali";
import {
  Edit,
    X,
  User,
  Phone,
  CreditCard,
  Calendar,
  GraduationCap,
  MapPin,
  FileText,
  Heart,
  Camera,
} from "lucide-react";

export default function MemberActions({ member, refreshMembers }) {
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [profileImage, setProfileImage] = useState(member.profileImage || "");
const [imageUploading, setImageUploading] = useState(false);

  // =========================
  // اطلاعات شخصی
  // =========================
  const [firstname, setFirstname] = useState(member.firstname || "");
  const [lastname, setLastname] = useState(member.lastname || "");
  const [fathername, setFathername] = useState(member.fathername || "");

  // =========================
  // اطلاعات تماس
  // =========================
  const [phone, setPhone] = useState(member.phone || "");
  const [emergencyPhone, setEmergencyPhone] = useState(
    member.emergencyPhone || ""
  );

  // =========================
  // اطلاعات هویتی
  // =========================
  const [nationalCode, setNationalCode] = useState(
    member.nationalCode || ""
  );

  const [birthDay, setbirthDay] = useState("");

  // =========================
  // اطلاعات تحصیلی
  // =========================
  const [educationLevel, setEducationLevel] = useState(
    member.educationLevel || "STUDENT"
  );

  const [educationField, setEducationField] = useState(
    member.educationField || ""
  );

  // =========================
  // سطح آموزشی
  // =========================
  const [level, setLevel] = useState(member.level || "BEGINNER");

  // =========================
  // اطلاعات تکمیلی
  // =========================
  const [address, setAddress] = useState(member.address || "");
  const [traits, setTraits] = useState(member.traits || "");
  const [notes, setNotes] = useState(member.notes || "");
  const [coachOpinion, setCoachOpinion] = useState(
    member.coachOpinion || ""
  );

  // =========================
  // تبدیل تاریخ میلادی → شمسی
  // =========================
  useEffect(() => {
    const timer = setTimeout(() => {
      if (member.birthDay) {
        const jDate = moment(member.birthDay).format("jYYYY/jMM/jDD");
        setbirthDay(jDate);
      } else {
        setbirthDay("");
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [member.birthDay]);

  // =========================
  // وقتی member تغییر کرد
  // =========================
  useEffect(() => {
    const timer = setTimeout(() => {
      setFirstname(member.firstname || "");
      setLastname(member.lastname || "");
      setFathername(member.fathername || "");
      setProfileImage(member.profileImage || "");
      setPhone(member.phone || "");
      setEmergencyPhone(member.emergencyPhone || "");
      setNationalCode(member.nationalCode || "");
      setEducationLevel(member.educationLevel || "STUDENT");
      setEducationField(member.educationField || "");
      setLevel(member.level || "BEGINNER");
      setAddress(member.address || "");
      setTraits(member.traits || "");
      setNotes(member.notes || "");
      setCoachOpinion(member.coachOpinion || "");
    }, 0);

    return () => clearTimeout(timer);
  }, [member]);

  // =========================
  // ویرایش شاگرد
  // =========================
async function handleImageUpload(e) {
  const file = e.target.files?.[0];

  if (!file) return;

  if (file.size > 5 * 1024 * 1024) {
    toast.error("حجم عکس نباید بیشتر از ۵ مگابایت باشد");
    e.target.value = "";
    return;
  }

  setImageUploading(true);

  try {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("type", "member");

    const res = await fetch("/api/upload", {
      method: "POST",
      body: formData,

    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.error || "آپلود عکس انجام نشد");
    }

    if (!data?.pathname) {
     throw new Error("مسیر تصویر از سرور دریافت نشد.");
     }

setProfileImage(`/api/images/${data.pathname}`);

    toast.success("عکس با موفقیت آپلود شد");
  } catch (err) {
    console.error("خطا در آپلود عکس:", err);
    toast.error(`❌ ${err.message || "آپلود عکس انجام نشد"}`);
  } finally {
    setImageUploading(false);
    e.target.value = "";
  }
}
  async function handleUpdate() {
    const ok = window.confirm(
      "آیا از ویرایش اطلاعات این شاگرد مطمئن هستید؟"
    );

    if (!ok) return;

    setLoading(true);

    try {
      // -------------------------
      // تبدیل تاریخ شمسی به میلادی
      // -------------------------
      let gregorianDate = null;

      if (birthDay.trim()) {
        const m = moment(birthDay.trim(), "jYYYY/jMM/jDD", true);

        if (m.isValid()) {
          gregorianDate = m.toDate();
        } else {
          toast.error(
            "⚠️ تاریخ واردشده معتبر نیست.\nمثال صحیح: 1403/08/14"
          );
          setLoading(false);
          return;
        }
      }

      // -------------------------
      // ارسال اطلاعات به API
      // -------------------------
      const res = await fetch(`/api/members/${member.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          firstname,
          lastname,
          fathername: fathername || null,

          nationalCode,
          phone,
          emergencyPhone: emergencyPhone || null,

          educationLevel,
          educationField: educationField || null,

          level,

          address: address || null,
          traits: traits || null,
          notes: notes || null,
          coachOpinion: coachOpinion || null,

          birthDay: gregorianDate,
          profileImage: profileImage || null,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);

        throw new Error(
          data?.error || "ویرایش اطلاعات شاگرد انجام نشد"
        );
      }

      toast.success(" اطلاعات شاگرد با موفقیت ویرایش شد");

      setIsEditing(false);

      if (refreshMembers) {
        refreshMembers();
      }
    } catch (err) {
      console.error("خطا در ویرایش شاگرد:", err);

      toast.error(
        `❌ خطا در ویرایش شاگرد\n${
          err.message || "خطای نامشخص"
        }`
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {/* =========================
          دکمه‌های اصلی
      ========================= */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setIsEditing(true)}
          type="button"
          disabled={loading}
          className="flex h-10 w-10 items-center justify-center rounded-2xl border border-primary-100 bg-primary-50/70 text-primary-600 transition-all duration-150 hover:bg-primary-600 hover:text-white hover:shadow-md active:scale-95 disabled:opacity-50"
          title="ویرایش مشخصات"
        >
          <Edit size={18} />
        </button>

      </div>

      {/* =========================
          Modal ویرایش
      ========================= */}
      {isEditing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 p-4 backdrop-blur-sm"
          dir="rtl"
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-neutral-100 bg-white shadow-xl animate-in fade-in zoom-in-95 duration-200">
            {/* =========================
                Header
            ========================= */}
            <div className="flex shrink-0 items-center justify-between border-b border-neutral-100 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                  <Edit size={18} />
                </span>

                <div>
                  <h3 className="text-base font-bold text-neutral-800">
                    ویرایش اطلاعات شاگرد
                  </h3>

                  <p className="mt-0.5 text-[11px] text-neutral-400">
                    اطلاعات شخصی و آموزشی شاگرد
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsEditing(false)}
                type="button"
                disabled={loading}
                className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-600"
              >
                <X size={18} />
              </button>
            </div>

            {/* =========================
                Form
            ========================= */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <div className="space-y-5 text-right">
                {/* =========================
                    اطلاعات شخصی
                ========================= */}
                <section>
  <div className="mb-3 flex items-center gap-2">
    <Camera size={16} className="text-primary-500" />

    <h4 className="text-xs font-bold text-neutral-700">
      تصویر شاگرد
    </h4>
  </div>

  <div className="flex items-center gap-4 rounded-2xl border border-neutral-200 bg-neutral-50/50 p-4">
    <div className="relative shrink-0">
      <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-neutral-200 bg-white">
        {profileImage ? (
          <Image
            src={profileImage}
            alt="تصویر شاگرد"
            width={80}
            height={80}
            unoptimized
            className="h-full w-full object-cover"
          />
        ) : (
          <User size={30} className="text-neutral-300" />
        )}
      </div>
    </div>

    <div className="min-w-0 flex-1">
      <p className="text-xs font-bold text-neutral-700">
        عکس پروفایل
      </p>

      <p className="mt-1 text-[11px] leading-5 text-neutral-400">
        فرمت‌های JPG، PNG و WebP — حداکثر ۵ مگابایت
      </p>

      <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-primary-100 bg-white px-3.5 py-2 text-xs font-bold text-primary-600 shadow-sm transition hover:border-primary-200 hover:bg-primary-50">
        <Camera size={15} />

        {imageUploading ? "در حال آپلود..." : "تغییر عکس"}

        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleImageUpload}
          disabled={imageUploading || loading}
          className="hidden"
        />
      </label>
    </div>
  </div>
</section>
                <section>
                  <div className="mb-3 flex items-center gap-2">
                    <User size={16} className="text-primary-500" />

                    <h4 className="text-xs font-bold text-neutral-700">
                      اطلاعات شخصی
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <Field
                      label="نام"
                      value={firstname}
                      onChange={setFirstname}
                      placeholder="نام"
                    />

                    <Field
                      label="نام خانوادگی"
                      value={lastname}
                      onChange={setLastname}
                      placeholder="نام خانوادگی"
                    />

                    <Field
                      label="نام پدر"
                      value={fathername}
                      onChange={setFathername}
                      placeholder="نام پدر"
                    />
                  </div>
                </section>

                {/* =========================
                    اطلاعات تماس و هویتی
                ========================= */}
                <section>
                  <div className="mb-3 flex items-center gap-2">
                    <Phone size={16} className="text-primary-500" />

                    <h4 className="text-xs font-bold text-neutral-700">
                      اطلاعات تماس و هویتی
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field
                      label="شماره همراه"
                      value={phone}
                      onChange={setPhone}
                      placeholder="09123456789"
                    />

                    <Field
                      label="شماره اضطراری"
                      value={emergencyPhone}
                      onChange={setEmergencyPhone}
                      placeholder="شماره تماس اضطراری"
                    />

                    <Field
                      label="کد ملی"
                      value={nationalCode}
                      onChange={setNationalCode}
                      placeholder="0012345678"
                    />

                    <Field
                      label="تاریخ تولد (شمسی)"
                      value={birthDay}
                      onChange={setbirthDay}
                      placeholder="1403/08/14"
                    />
                  </div>
                </section>

                {/* =========================
                    تحصیلات
                ========================= */}
                <section>
                  <div className="mb-3 flex items-center gap-2">
                    <GraduationCap
                      size={16}
                      className="text-primary-500"
                    />

                    <h4 className="text-xs font-bold text-neutral-700">
                      اطلاعات تحصیلی
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <SelectField
                      label="مقطع تحصیلی"
                      value={educationLevel}
                      onChange={setEducationLevel}
                    >
                      <option value="MEMBER">شاگرد</option>
                      <option value="CURRENTLY_STUDYING">
                        در حال تحصیل
                      </option>
                      <option value="DIPLOMA">دیپلم</option>
                      <option value="ASSOCIATE">کاردانی</option>
                      <option value="BACHELOR">کارشناسی</option>
                      <option value="MASTER">کارشناسی ارشد</option>
                      <option value="PHD">دکتری</option>
                    </SelectField>

                    <Field
                      label="رشته تحصیلی"
                      value={educationField}
                      onChange={setEducationField}
                      placeholder="مثلاً مهندسی کامپیوتر"
                    />
                  </div>
                </section>

                {/* =========================
                    سطح آموزشی
                ========================= */}
                <section>
                  <div className="mb-3 flex items-center gap-2">
                    <GraduationCap
                      size={16}
                      className="text-primary-500"
                    />

                    <h4 className="text-xs font-bold text-neutral-700">
                      سطح آموزشی
                    </h4>
                  </div>

                  <SelectField
                    label="سطح شاگرد"
                    value={level}
                    onChange={setLevel}
                  >
                    <option value="BEGINNER">مبتدی</option>
                    <option value="ELEMENTARY">مقدماتی</option>
                    <option value="INTERMEDIATE">متوسط</option>
                    <option value="UPPER_INTERMEDIATE">
                      متوسط رو به بالا
                    </option>
                    <option value="ADVANCED">پیشرفته</option>
                    <option value="PROFESSIONAL">حرفه‌ای</option>
                  </SelectField>
                </section>

                {/* =========================
                    آدرس
                ========================= */}
                <section>
                  <div className="mb-3 flex items-center gap-2">
                    <MapPin size={16} className="text-primary-500" />

                    <h4 className="text-xs font-bold text-neutral-700">
                      اطلاعات تکمیلی
                    </h4>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-neutral-500">
                      آدرس
                    </label>

                    <textarea
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      rows={2}
                      placeholder="آدرس شاگرد"
                      className="w-full resize-none rounded-xl border border-neutral-200 bg-neutral-50/50 px-3 py-2 text-xs font-medium text-neutral-800 outline-none transition focus:border-primary-500 focus:bg-white focus:ring-1 focus:ring-primary-500"
                    />
                  </div>
                </section>

                {/* =========================
                    ویژگی‌ها
                ========================= */}
                <section>
                  <div className="mb-3 flex items-center gap-2">
                    <Heart size={16} className="text-primary-500" />

                    <h4 className="text-xs font-bold text-neutral-700">
                      ویژگی‌های شاگرد
                    </h4>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-neutral-500">
                      ویژگی‌ها / برچسب‌ها
                    </label>

                    <textarea
                      value={traits}
                      onChange={(e) => setTraits(e.target.value)}
                      rows={2}
                      placeholder="مثلاً منظم، فعال، علاقه‌مند به مکالمه"
                      className="w-full resize-none rounded-xl border border-neutral-200 bg-neutral-50/50 px-3 py-2 text-xs font-medium text-neutral-800 outline-none transition focus:border-primary-500 focus:bg-white focus:ring-1 focus:ring-primary-500"
                    />
                  </div>
                </section>

                {/* =========================
                    یادداشت مدیریت
                ========================= */}
                <section>
                  <div className="mb-3 flex items-center gap-2">
                    <FileText size={16} className="text-primary-500" />

                    <h4 className="text-xs font-bold text-neutral-700">
                      یادداشت‌های مدیریتی
                    </h4>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-neutral-500">
                        یادداشت مدیریت
                      </label>

                      <textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        rows={3}
                        placeholder="یادداشت‌های مربوط به شاگرد..."
                        className="w-full resize-none rounded-xl border border-neutral-200 bg-neutral-50/50 px-3 py-2 text-xs font-medium text-neutral-800 outline-none transition focus:border-primary-500 focus:bg-white focus:ring-1 focus:ring-primary-500"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-neutral-500">
                        نظر / ارزیابی مربی
                      </label>

                      <textarea
                        value={coachOpinion}
                        onChange={(e) =>
                          setCoachOpinion(e.target.value)
                        }
                        rows={3}
                        placeholder="نظر یا ارزیابی مربی..."
                        className="w-full resize-none rounded-xl border border-neutral-200 bg-neutral-50/50 px-3 py-2 text-xs font-medium text-neutral-800 outline-none transition focus:border-primary-500 focus:bg-white focus:ring-1 focus:ring-primary-500"
                      />
                    </div>
                  </div>
                </section>
              </div>
            </div>

            {/* =========================
                Footer
            ========================= */}
            <div className="flex shrink-0 items-center justify-end gap-2 border-t border-neutral-100 bg-white px-6 py-4">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                disabled={loading}
                className="h-10 rounded-xl border border-neutral-200 bg-white px-4 text-xs font-bold text-neutral-600 transition hover:bg-neutral-50 active:scale-95 disabled:opacity-50"
              >
                لغو
              </button>

              <button
                type="button"
                onClick={handleUpdate}
                disabled={loading}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-primary-600 bg-primary-600 px-5 text-xs font-bold text-white shadow-sm transition hover:bg-primary-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "در حال ذخیره..." : "ذخیره تغییرات"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* =========================================================
   Input Component
========================================================= */

function Field({
  label,
  value,
  onChange,
  placeholder = "",
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-semibold text-neutral-500">
        {label}
      </label>

      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 px-3 py-2 text-xs font-medium text-neutral-800 outline-none transition focus:border-primary-500 focus:bg-white focus:ring-1 focus:ring-primary-500"
      />
    </div>
  );
}

/* =========================================================
   Select Component
========================================================= */

function SelectField({
  label,
  value,
  onChange,
  children,
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-semibold text-neutral-500">
        {label}
      </label>

      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-neutral-200 bg-neutral-50/50 px-3 py-2 text-xs font-medium text-neutral-800 outline-none transition focus:border-primary-500 focus:bg-white focus:ring-1 focus:ring-primary-500"
      >
        {children}
      </select>
    </div>
  );
}
