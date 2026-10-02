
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
  GraduationCap,
  MapPin,
  FileText,
  Heart,
  Camera,
  Pencil,
  Activity,
  Upload,
  Trash2,
  Check,
  Stethoscope,
  Dumbbell,
} from "lucide-react";

import {
  toEnglishDigits,
  toPersianDigits,
} from "@/lib/formatters";

moment.loadPersian({
  dialect: "persian-modern",
  usePersianDigits: false,
});

/* =========================================================
   سطوح شاگرد
========================================================= */

const LEVELS = [
  ["BEGINNER", "مبتدی"],
  ["ELEMENTARY", "مقدماتی"],
  ["INTERMEDIATE", "متوسط"],
  ["UPPER_INTERMEDIATE", "متوسط رو به بالا"],
  ["ADVANCED", "پیشرفته"],
  ["PROFESSIONAL", "حرفه‌ای"],
];

/* =========================================================
   تبدیل تاریخ شمسی به میلادی
========================================================= */

function convertJalaliToGregorian(value) {
  if (!value) return null;

  const normalized = toEnglishDigits(value.trim())
    .replace(/-/g, "/")
    .replace(/\s+/g, "");

  const match = normalized.match(
    /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/
  );

  if (!match) return null;

  const [, year, month, day] = match;

  const jalaliDate = moment(
    `${year}/${month.padStart(2, "0")}/${day.padStart(2, "0")}`,
    "jYYYY/jMM/jDD"
  );

  if (!jalaliDate.isValid()) return null;

  if (
    jalaliDate.jYear() !== Number(year) ||
    jalaliDate.jMonth() !== Number(month) - 1 ||
    jalaliDate.jDate() !== Number(day)
  ) {
    return null;
  }

  return jalaliDate.toDate();
}

/* =========================================================
   نمایش تصویر
========================================================= */

function getProfileImageUrl(value) {
  if (!value) return "";

  if (
    value.startsWith("/api/images/") ||
    value.startsWith("http://") ||
    value.startsWith("https://")
  ) {
    return value;
  }

  return `/api/images/${value.replace(/^\/+/, "")}`;
}

/* =========================================================
   تبدیل مقدار به رشته برای فرم
========================================================= */

function stringValue(value) {
  if (value === null || value === undefined) return "";
  return String(value);
}

/* =========================================================
   تبدیل traits
========================================================= */

function traitsToString(value) {
  if (Array.isArray(value)) {
    return value.join("، ");
  }

  return stringValue(value);
}

/* =========================================================
   فیلدها
========================================================= */

function Field({
  label,
  children,
  className = "",
}) {
  return (
    <div className={className}>
      <label className="mb-2 block text-xs font-bold text-[var(--foreground)]">
        {label}
      </label>

      {children}
    </div>
  );
}

function Input({
  className = "",
  ...props
}) {
  return (
    <input
      {...props}
      className={`h-11 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/50 px-3 text-sm text-[var(--foreground)] outline-none transition placeholder:text-[var(--text-muted)]/50 focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:ring-2 focus:ring-[var(--primary)]/20 ${className}`}
    />
  );
}

function Textarea({
  className = "",
  ...props
}) {
  return (
    <textarea
      {...props}
      className={`min-h-24 w-full resize-y rounded-xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/50 px-3 py-3 text-sm leading-7 text-[var(--foreground)] outline-none transition placeholder:text-[var(--text-muted)]/50 focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:ring-2 focus:ring-[var(--primary)]/20 ${className}`}
    />
  );
}

function SelectField({
  label,
  value,
  onChange,
  children,
}) {
  return (
    <Field label={label}>
      <select
        value={value}
        onChange={onChange}
        className="h-11 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/50 px-3 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:ring-2 focus:ring-[var(--primary)]/20"
      >
        {children}
      </select>
    </Field>
  );
}

/* =========================================================
   MemberActions
========================================================= */

export default function MemberActions({ member }) {
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);

  /* -------------------------------------------------------
     اطلاعات هویتی
  ------------------------------------------------------- */

  const [firstname, setFirstname] = useState("");
  const [lastname, setLastname] = useState("");
  const [fathername, setFathername] = useState("");
  const [nationalCode, setNationalCode] = useState("");
  const [birthDay, setBirthDay] = useState("");
  const [gender, setGender] = useState("");

  /* -------------------------------------------------------
     تصویر
  ------------------------------------------------------- */

  const [profileImage, setProfileImage] = useState("");
  const [imageUploading, setImageUploading] = useState(false);

  /* -------------------------------------------------------
     تماس
  ------------------------------------------------------- */

  const [phone, setPhone] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [address, setAddress] = useState("");

  /* -------------------------------------------------------
     تحصیلات
  ------------------------------------------------------- */

  const [educationLevel, setEducationLevel] =
    useState("STUDENT");

  const [educationField, setEducationField] =
    useState("");

  /* -------------------------------------------------------
     سطح
  ------------------------------------------------------- */

  const [level, setLevel] = useState("");

  /* -------------------------------------------------------
     اطلاعات جسمانی
  ------------------------------------------------------- */

  const [initialWeight, setInitialWeight] = useState("");
  const [height, setHeight] = useState("");
  const [bodyFat, setBodyFat] = useState("");
  const [bmi, setBmi] = useState("");

  /* -------------------------------------------------------
     هدف ورزشی
  ------------------------------------------------------- */

  const [fitnessGoal, setFitnessGoal] = useState("");
  const [fitnessGoalOther, setFitnessGoalOther] =
    useState("");

  /* -------------------------------------------------------
     بیمه
  ------------------------------------------------------- */

  const [insuranceCode, setInsuranceCode] = useState("");

  const [insuranceExpiryDate, setInsuranceExpiryDate] =
    useState("");

  /* -------------------------------------------------------
     پزشکی و ورزشی
  ------------------------------------------------------- */

  const [medicalConditions, setMedicalConditions] =
    useState("");

  const [medications, setMedications] =
    useState("");

  const [physicalLimitations, setPhysicalLimitations] =
    useState("");

  const [
    correctiveExerciseNotes,
    setCorrectiveExerciseNotes,
  ] = useState("");

  /* -------------------------------------------------------
     یادداشت‌ها
  ------------------------------------------------------- */

  const [traits, setTraits] = useState("");
  const [notes, setNotes] = useState("");
  const [coachOpinion, setCoachOpinion] =
    useState("");

  /* =========================================================
     بارگذاری اطلاعات شاگرد داخل فرم
  ========================================================= */

  useEffect(() => {
    if (!member) return;

    Promise.resolve().then(() => {
      setFirstname(stringValue(member.firstname));
      setLastname(stringValue(member.lastname));
      setFathername(stringValue(member.fathername));
      setNationalCode(
        stringValue(member.nationalCode)
      );

      setPhone(stringValue(member.phone));

      setEmergencyPhone(
        stringValue(member.emergencyPhone)
      );

      setAddress(stringValue(member.address));

      setEducationLevel(
        stringValue(member.educationLevel) ||
          "STUDENT"
      );

      setEducationField(
        stringValue(member.educationField)
      );

      setLevel(stringValue(member.level));

      setInitialWeight(
        stringValue(member.initialWeight)
      );

      setHeight(stringValue(member.height));

      setBodyFat(stringValue(member.bodyFat));

      setBmi(stringValue(member.bmi));

      setGender(stringValue(member.gender));

      setFitnessGoal(
        stringValue(member.fitnessGoal)
      );

      setFitnessGoalOther(
        stringValue(member.fitnessGoalOther)
      );

      setInsuranceCode(
        stringValue(member.insuranceCode)
      );

      setMedicalConditions(
        stringValue(member.medicalConditions)
      );

      setMedications(
        stringValue(member.medications)
      );

      setPhysicalLimitations(
        stringValue(member.physicalLimitations)
      );

      setCorrectiveExerciseNotes(
        stringValue(
          member.correctiveExerciseNotes
        )
      );

      setTraits(traitsToString(member.traits));

      setNotes(stringValue(member.notes));

      setCoachOpinion(
        stringValue(member.coachOpinion)
      );

      setProfileImage(
        stringValue(member.profileImage)
      );

      /* -----------------------------------------------------
         تاریخ تولد
      ----------------------------------------------------- */

      if (member.birthDay) {
        const birth = moment(member.birthDay);

        if (birth.isValid()) {
          setBirthDay(
            toPersianDigits(
              birth.format("jYYYY/jMM/jDD")
            )
          );
        } else {
          setBirthDay("");
        }
      } else {
        setBirthDay("");
      }

      /* -----------------------------------------------------
         تاریخ انقضای بیمه
      ----------------------------------------------------- */

      if (member.insuranceExpiryDate) {
        const insuranceDate = moment(
          member.insuranceExpiryDate
        );

        if (insuranceDate.isValid()) {
          setInsuranceExpiryDate(
            toPersianDigits(
              insuranceDate.format("jYYYY/jMM/jDD")
            )
          );
        } else {
          setInsuranceExpiryDate("");
        }
      } else {
        setInsuranceExpiryDate("");
      }
    });
  }, [member]);

  /* =========================================================
     باز کردن ویرایش
  ========================================================= */

  function openEdit() {
    setIsEditing(true);
  }

  /* =========================================================
     آپلود تصویر
  ========================================================= */

  async function handleImageUpload(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
    ];

    if (!allowedTypes.includes(file.type)) {
      toast.error(
        "فرمت تصویر باید JPG، PNG، WEBP یا GIF باشد."
      );

      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error(
        "حجم تصویر نباید بیشتر از ۵ مگابایت باشد."
      );

      event.target.value = "";
      return;
    }

    try {
      setImageUploading(true);

      const formData = new FormData();

      formData.append("file", file);
      formData.append("type", "member");

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error ||
            "خطا در آپلود تصویر."
        );
      }

      if (!data?.pathname) {
        throw new Error(
          "مسیر تصویر از سرور دریافت نشد."
        );
      }

      setProfileImage(data.pathname);

      toast.success(
        "تصویر با موفقیت بارگذاری شد."
      );
    } catch (error) {
      console.error(error);

      toast.error(
        error?.message ||
          "خطا در آپلود تصویر."
      );
    } finally {
      setImageUploading(false);
      event.target.value = "";
    }
  }

  /* =========================================================
     حذف تصویر
  ========================================================= */

  function handleRemoveImage() {
    setProfileImage("");
  }

  /* =========================================================
     اعتبارسنجی و ذخیره
  ========================================================= */

  async function handleUpdate(event) {
    event.preventDefault();

    if (!firstname.trim()) {
      toast.error("نام را وارد کنید.");
      return;
    }

    if (!lastname.trim()) {
      toast.error(
        "نام خانوادگی را وارد کنید."
      );
      return;
    }

    if (!nationalCode.trim()) {
      toast.error(
        "کد ملی را وارد کنید."
      );
      return;
    }

    if (!phone.trim()) {
      toast.error(
        "شماره تماس را وارد کنید."
      );
      return;
    }

    /* -------------------------------------------------------
       تاریخ تولد
    ------------------------------------------------------- */

    let birthDayGregorian = null;

    if (birthDay.trim()) {
      birthDayGregorian =
        convertJalaliToGregorian(
          birthDay
        );

      if (!birthDayGregorian) {
        toast.error(
          "تاریخ تولد واردشده معتبر نیست."
        );
        return;
      }
    }

    /* -------------------------------------------------------
       تاریخ بیمه
    ------------------------------------------------------- */

    let insuranceExpiryGregorian = null;

    if (insuranceExpiryDate.trim()) {
      insuranceExpiryGregorian =
        convertJalaliToGregorian(
          insuranceExpiryDate
        );

      if (!insuranceExpiryGregorian) {
        toast.error(
          "تاریخ انقضای بیمه واردشده معتبر نیست."
        );
        return;
      }
    }

    /* -------------------------------------------------------
       هدف OTHER
    ------------------------------------------------------- */

    if (
      fitnessGoal === "OTHER" &&
      !fitnessGoalOther.trim()
    ) {
      toast.error(
        "لطفاً هدف ورزشی دیگر را وارد کنید."
      );
      return;
    }

    try {
      setLoading(true);

      const body = {
        firstname: firstname.trim(),

        lastname: lastname.trim(),

        fathername:
          fathername.trim() || null,

        nationalCode:
          nationalCode.trim(),

        phone: phone.trim(),

        emergencyPhone:
          emergencyPhone.trim() || null,

        address:
          address.trim() || null,

        birthDay:
          birthDayGregorian,

        gender:
          gender || null,

        educationLevel:
          educationLevel || "STUDENT",

        educationField:
          educationField.trim() || null,

        /*
         * مقدار level مستقیماً از SELECT
         * ارسال می‌شود.
         */
        level:
          level || null,

        initialWeight:
          initialWeight.trim() === ""
            ? null
            : Number(initialWeight),

        height:
          height.trim() === ""
            ? null
            : Number(height),

        bodyFat:
          bodyFat.trim() === ""
            ? null
            : Number(bodyFat),

        bmi:
          bmi.trim() === ""
            ? null
            : Number(bmi),

        fitnessGoal:
          fitnessGoal || null,

        fitnessGoalOther:
          fitnessGoal === "OTHER"
            ? fitnessGoalOther.trim() ||
              null
            : null,

        insuranceCode:
          insuranceCode.trim() || null,

        insuranceExpiryDate:
          insuranceExpiryGregorian,

        medicalConditions:
          medicalConditions.trim() ||
          null,

        medications:
          medications.trim() || null,

        physicalLimitations:
          physicalLimitations.trim() ||
          null,

        correctiveExerciseNotes:
          correctiveExerciseNotes.trim() ||
          null,

        traits: traits
          .split(/[،,]/)
          .map((item) => item.trim())
          .filter(Boolean),

        notes:
          notes.trim() || null,

        coachOpinion:
          coachOpinion.trim() || null,

        profileImage:
          profileImage || null,
      };

      const response = await fetch(
        `/api/members/${member.id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type":
              "application/json",
          },
          body: JSON.stringify(body),
        }
      );

      const data =
        await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error ||
            "خطا در ذخیره اطلاعات شاگرد."
        );
      }

      toast.success(
        "اطلاعات شاگرد با موفقیت ویرایش شد."
      );

      setIsEditing(false);

      window.location.reload();
    } catch (error) {
      console.error(
        "Member update error:",
        error
      );

      toast.error(
        error?.message ||
          "خطا در ذخیره اطلاعات شاگرد."
      );
    } finally {
      setLoading(false);
    }
  }

  /* =========================================================
     نمایش
  ========================================================= */

  return (
    <>
      <button
        type="button"
        onClick={openEdit}
        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-xs font-bold text-white shadow-sm transition hover:opacity-90 active:scale-95"
      >
        <Pencil size={15} />

        ویرایش اطلاعات
      </button>

      {isEditing && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs p-4"
          dir="rtl"
        >
          <div className="mx-auto my-6 max-w-5xl">
            <div className="overflow-hidden rounded-[28px] border border-[var(--border-soft)] bg-[var(--surface)] shadow-2xl">

              {/* =================================================
                  Header
              ================================================= */}

              <div className="flex items-center justify-between border-b border-[var(--border-soft)] px-5 py-4 sm:px-6">
                <div>
                  <h2 className="text-lg font-black text-[var(--foreground)]">
                    ویرایش اطلاعات شاگرد
                  </h2>

                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    تمام اطلاعات پرونده شاگرد را می‌توانید از این بخش ویرایش کنید.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    !loading &&
                    setIsEditing(false)
                  }
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-soft)] bg-[var(--surface-muted)] text-[var(--text-muted)] transition hover:text-[var(--foreground)] hover:bg-[var(--border-soft)]/50"
                >
                  <X size={18} />
                </button>
              </div>

              <form
                onSubmit={handleUpdate}
                className="space-y-6 p-5 sm:p-6"
              >

                {/* =================================================
                    تصویر
                ================================================= */}

                <section className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/40 p-4">
                  <div className="mb-4">
                    <h3 className="text-sm font-black text-[var(--foreground)]">
                      تصویر پروفایل
                    </h3>

                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      JPG، PNG، WEBP یا GIF — حداکثر ۵ مگابایت
                    </p>
                  </div>

                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)] shadow-xs">
                      {profileImage ? (
                        <Image
                          src={getProfileImageUrl(
                            profileImage
                          )}
                          alt={`${firstname} ${lastname}`}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      ) : (
                        <Camera
                          size={30}
                          className="text-[var(--text-muted)] opacity-40"
                        />
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[var(--primary)] px-4 text-xs font-bold text-white transition hover:opacity-90 active:scale-95">
                        <Upload size={15} />

                        {imageUploading
                          ? "در حال بارگذاری..."
                          : "تغییر تصویر"}

                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          onChange={
                            handleImageUpload
                          }
                          disabled={
                            imageUploading
                          }
                          className="hidden"
                        />
                      </label>

                      {profileImage && (
                        <button
                          type="button"
                          onClick={
                            handleRemoveImage
                          }
                          disabled={
                            imageUploading
                          }
                          className="inline-flex h-10 items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 text-xs font-bold text-rose-500 transition hover:bg-rose-500/20 active:scale-95"
                        >
                          <Trash2 size={15} />

                          حذف تصویر
                        </button>
                      )}
                    </div>
                  </div>
                </section>

                {/* =================================================
                    اطلاعات هویتی
                ================================================= */}

                <section className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)]">
                  <div className="border-b border-[var(--border-soft)] px-4 py-3">
                    <h3 className="text-sm font-black text-[var(--foreground)]">
                      اطلاعات هویتی
                    </h3>
                  </div>

                  <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">

                    <Field label="نام">
                      <Input
                        value={firstname}
                        onChange={(e) =>
                          setFirstname(
                            e.target.value
                          )
                        }
                      />
                    </Field>

                    <Field label="نام خانوادگی">
                      <Input
                        value={lastname}
                        onChange={(e) =>
                          setLastname(
                            e.target.value
                          )
                        }
                      />
                    </Field>

                    <Field label="نام پدر">
                      <Input
                        value={fathername}
                        onChange={(e) =>
                          setFathername(
                            e.target.value
                          )
                        }
                      />
                    </Field>

                    <Field label="کد ملی">
                      <Input
                        value={nationalCode}
                        onChange={(e) =>
                          setNationalCode(
                            toEnglishDigits(
                              e.target.value
                            )
                          )
                        }
                        inputMode="numeric"
                        dir="ltr"
                      />
                    </Field>

                    <Field label="تاریخ تولد">
                      <Input
                        type="text"
                        inputMode="numeric"
                        value={birthDay}
                        onChange={(e) =>
                          setBirthDay(
                            e.target.value
                          )
                        }
                        placeholder="مثلاً ۱۴۰۵/۰۶/۲۴"
                        dir="ltr"
                      />

                      <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                        تاریخ تولد را به صورت شمسی وارد کنید.
                      </p>
                    </Field>

                    <SelectField
                      label="جنسیت"
                      value={gender}
                      onChange={(e) =>
                        setGender(
                          e.target.value
                        )
                      }
                    >
                      <option
                        value=""
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        انتخاب کنید
                      </option>

                      <option
                        value="MALE"
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        مرد
                      </option>

                      <option
                        value="FEMALE"
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        زن
                      </option>
                    </SelectField>
                  </div>
                </section>

                {/* =================================================
                    تماس و آدرس
                ================================================= */}

                <section className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)]">
                  <div className="border-b border-[var(--border-soft)] px-4 py-3">
                    <h3 className="text-sm font-black text-[var(--foreground)]">
                      اطلاعات تماس
                    </h3>
                  </div>

                  <div className="grid gap-4 p-4 sm:grid-cols-2">

                    <Field label="شماره تماس">
                      <Input
                        value={phone}
                        onChange={(e) =>
                          setPhone(
                            toEnglishDigits(
                              e.target.value
                            )
                          )
                        }
                        inputMode="tel"
                        dir="ltr"
                      />
                    </Field>

                    <Field label="شماره تماس اضطراری">
                      <Input
                        value={emergencyPhone}
                        onChange={(e) =>
                          setEmergencyPhone(
                            toEnglishDigits(
                              e.target.value
                            )
                          )
                        }
                        inputMode="tel"
                        dir="ltr"
                      />
                    </Field>

                    <Field
                      label="آدرس"
                      className="sm:col-span-2"
                    >
                      <Textarea
                        value={address}
                        onChange={(e) =>
                          setAddress(
                            e.target.value
                          )
                        }
                      />
                    </Field>
                  </div>
                </section>

                {/* =================================================
                    تحصیلات و سطح
                ================================================= */}

                <section className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)]">
                  <div className="border-b border-[var(--border-soft)] px-4 py-3">
                    <h3 className="text-sm font-black text-[var(--foreground)]">
                      تحصیلات و سطح شاگرد
                    </h3>
                  </div>

                  <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">

                    <SelectField
                      label="سطح تحصیلی"
                      value={educationLevel}
                      onChange={(e) =>
                        setEducationLevel(
                          e.target.value
                        )
                      }
                    >
                      <option
                        value="STUDENT"
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        دانش‌آموز
                      </option>

                      <option
                        value="CURRENTLY_STUDYING"
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        در حال تحصیل
                      </option>

                      <option
                        value="DIPLOMA"
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        دیپلم
                      </option>

                      <option
                        value="ASSOCIATE"
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        کاردانی
                      </option>

                      <option
                        value="BACHELOR"
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        کارشناسی
                      </option>

                      <option
                        value="MASTER"
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        کارشناسی ارشد
                      </option>

                      <option
                        value="PHD"
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        دکتری
                      </option>
                    </SelectField>

                    <Field label="رشته تحصیلی">
                      <Input
                        value={educationField}
                        onChange={(e) =>
                          setEducationField(
                            e.target.value
                          )
                        }
                      />
                    </Field>

                    {/* =================================================
                        سطح شاگرد — اصلاح شده
                    ================================================= */}

                    <SelectField
                      label="سطح شاگرد"
                      value={level}
                      onChange={(e) =>
                        setLevel(e.target.value)
                      }
                    >
                      <option
                        value=""
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        انتخاب سطح
                      </option>

                      {LEVELS.map(
                        ([value, label]) => (
                          <option
                            key={value}
                            value={value}
                            className="bg-[var(--surface)] text-[var(--foreground)]"
                          >
                            {label}
                          </option>
                        )
                      )}
                    </SelectField>
                  </div>
                </section>

                {/* =================================================
                    اطلاعات جسمانی
                ================================================= */}

                <section className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)]">
                  <div className="border-b border-[var(--border-soft)] px-4 py-3">
                    <h3 className="text-sm font-black text-[var(--foreground)]">
                      اطلاعات جسمانی
                    </h3>
                  </div>

                  <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">

                    <Field label="وزن اولیه">
                      <Input
                        type="number"
                        min="0"
                        step="0.1"
                        value={initialWeight}
                        onChange={(e) =>
                          setInitialWeight(
                            e.target.value
                          )
                        }
                        placeholder="کیلوگرم"
                        dir="ltr"
                      />
                    </Field>

                    <Field label="قد">
                      <Input
                        type="number"
                        min="0"
                        step="0.1"
                        value={height}
                        onChange={(e) =>
                          setHeight(
                            e.target.value
                          )
                        }
                        placeholder="سانتی‌متر"
                        dir="ltr"
                      />
                    </Field>

                    <Field label="درصد چربی">
                      <Input
                        type="number"
                        min="0"
                        step="0.1"
                        value={bodyFat}
                        onChange={(e) =>
                          setBodyFat(
                            e.target.value
                          )
                        }
                        placeholder="درصد"
                        dir="ltr"
                      />
                    </Field>

                    <Field label="BMI">
                      <Input
                        type="number"
                        min="0"
                        step="0.1"
                        value={bmi}
                        onChange={(e) =>
                          setBmi(
                            e.target.value
                          )
                        }
                        dir="ltr"
                      />
                    </Field>
                  </div>
                </section>

                {/* =================================================
                    هدف ورزشی
                ================================================= */}

                <section className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)]">
                  <div className="border-b border-[var(--border-soft)] px-4 py-3">
                    <h3 className="text-sm font-black text-[var(--foreground)]">
                      هدف ورزشی
                    </h3>
                  </div>

                  <div className="grid gap-4 p-4 sm:grid-cols-2">

                    <SelectField
                      label="هدف ورزشی"
                      value={fitnessGoal}
                      onChange={(e) =>
                        setFitnessGoal(
                          e.target.value
                        )
                      }
                    >
                      <option
                        value=""
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        انتخاب کنید
                      </option>

                      <option
                        value="WEIGHT_LOSS"
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        کاهش وزن
                      </option>

                      <option
                        value="MUSCLE_GAIN"
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        افزایش عضله
                      </option>

                      <option
                        value="FAT_LOSS"
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        کاهش چربی
                      </option>

                      <option
                        value="FITNESS"
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        تناسب اندام
                      </option>

                      <option
                        value="STRENGTH"
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        افزایش قدرت
                      </option>

                      <option
                        value="ENDURANCE"
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        افزایش استقامت
                      </option>

                      <option
                        value="FLEXIBILITY"
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        افزایش انعطاف‌پذیری
                      </option>

                      <option
                        value="REHABILITATION"
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        توانبخشی
                      </option>

                      <option
                        value="HEALTH"
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        سلامت عمومی
                      </option>

                      <option
                        value="OTHER"
                        className="bg-[var(--surface)] text-[var(--foreground)]"
                      >
                        سایر
                      </option>
                    </SelectField>

                    {fitnessGoal ===
                      "OTHER" && (
                      <Field label="هدف ورزشی دیگر">
                        <Input
                          value={
                            fitnessGoalOther
                          }
                          onChange={(e) =>
                            setFitnessGoalOther(
                              e.target.value
                            )
                          }
                          placeholder="هدف موردنظر را وارد کنید"
                        />
                      </Field>
                    )}
                  </div>
                </section>

                {/* =================================================
                    بیمه
                ================================================= */}

                <section className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)]">
                  <div className="border-b border-[var(--border-soft)] px-4 py-3">
                    <h3 className="text-sm font-black text-[var(--foreground)]">
                      اطلاعات بیمه
                    </h3>
                  </div>

                  <div className="grid gap-4 p-4 sm:grid-cols-2">

                    <Field label="کد بیمه">
                      <Input
                        value={insuranceCode}
                        onChange={(e) =>
                          setInsuranceCode(
                            e.target.value
                          )
                        }
                        dir="ltr"
                      />
                    </Field>

                    <Field label="تاریخ انقضای بیمه">
                      <Input
                        type="text"
                        inputMode="numeric"
                        value={
                          insuranceExpiryDate
                        }
                        onChange={(e) =>
                          setInsuranceExpiryDate(
                            e.target.value
                          )
                        }
                        placeholder="مثلاً ۱۴۰۵/۰۶/۲۴"
                        dir="ltr"
                      />

                      <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                        تاریخ انقضای بیمه را به صورت شمسی وارد کنید.
                      </p>
                    </Field>
                  </div>
                </section>

                {/* =================================================
                    پزشکی و ورزشی
                ================================================= */}

                <section className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)]">
                  <div className="border-b border-[var(--border-soft)] px-4 py-3">
                    <h3 className="text-sm font-black text-[var(--foreground)]">
                      اطلاعات پزشکی و ورزشی
                    </h3>
                  </div>

                  <div className="grid gap-4 p-4 sm:grid-cols-2">

                    <Field label="بیماری‌ها / شرایط پزشکی">
                      <Textarea
                        value={
                          medicalConditions
                        }
                        onChange={(e) =>
                          setMedicalConditions(
                            e.target.value
                          )
                        }
                      />
                    </Field>

                    <Field label="داروهای مصرفی">
                      <Textarea
                        value={medications}
                        onChange={(e) =>
                          setMedications(
                            e.target.value
                          )
                        }
                      />
                    </Field>

                    <Field label="محدودیت‌های جسمانی">
                      <Textarea
                        value={
                          physicalLimitations
                        }
                        onChange={(e) =>
                          setPhysicalLimitations(
                            e.target.value
                          )
                        }
                      />
                    </Field>

                    <Field label="یادداشت تمرینات اصلاحی">
                      <Textarea
                        value={
                          correctiveExerciseNotes
                        }
                        onChange={(e) =>
                          setCorrectiveExerciseNotes(
                            e.target.value
                          )
                        }
                      />
                    </Field>
                  </div>
                </section>

                {/* =================================================
                    یادداشت‌ها
                ================================================= */}

                <section className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)]">
                  <div className="border-b border-[var(--border-soft)] px-4 py-3">
                    <h3 className="text-sm font-black text-[var(--foreground)]">
                      یادداشت‌ها
                    </h3>
                  </div>

                  <div className="grid gap-4 p-4 sm:grid-cols-2">

                    <Field label="خصوصیات شاگرد">
                      <Textarea
                        value={traits}
                        onChange={(e) =>
                          setTraits(
                            e.target.value
                          )
                        }
                        placeholder="موارد را با ویرگول جدا کنید."
                      />
                    </Field>

                    <Field label="یادداشت مدیریت">
                      <Textarea
                        value={notes}
                        onChange={(e) =>
                          setNotes(
                            e.target.value
                          )
                        }
                      />
                    </Field>

                    <Field
                      label="نظر مربی"
                      className="sm:col-span-2"
                    >
                      <Textarea
                        value={coachOpinion}
                        onChange={(e) =>
                          setCoachOpinion(
                            e.target.value
                          )
                        }
                      />
                    </Field>
                  </div>
                </section>

                {/* =================================================
                    دکمه‌ها
                ================================================= */}

                <div className="flex flex-col-reverse gap-3 border-t border-[var(--border-soft)] pt-5 sm:flex-row sm:justify-end">

                  <button
                    type="button"
                    onClick={() =>
                      !loading &&
                      setIsEditing(false)
                    }
                    disabled={loading}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-5 text-xs font-bold text-[var(--foreground)] transition hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <X size={16} />

                    انصراف
                  </button>

                  <button
                    type="submit"
                    disabled={
                      loading ||
                      imageUploading
                    }
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-6 text-xs font-black text-white shadow-sm transition hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Check size={16} />

                    {loading
                      ? "در حال ذخیره..."
                      : "ذخیره تغییرات"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
