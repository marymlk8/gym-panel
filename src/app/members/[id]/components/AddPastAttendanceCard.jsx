"use client";

import { useState } from "react";
import { History, ChevronDown, CalendarPlus } from "lucide-react";
import AddPastAttendanceForm from "./AddPastAttendanceForm";

export default function AddPastAttendanceCard({ memberId }) {
  const [open, setOpen] = useState(false);

  return (
    <div
      dir="rtl"
      className="bg-white rounded-3xl border border-neutral-100/80 shadow-sm overflow-hidden transition-all duration-300 hover:shadow-md"
    >
      {/* دکمه اکاردئون / هدر کارت */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between p-4 sm:p-5 text-right transition-colors duration-200 hover:bg-neutral-50/70 select-none group"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 transition-colors group-hover:bg-primary-100/70">
            <History size={20} />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-neutral-800">
                ثبت حضور و غیاب گذشته
              </h3>
              <span className="inline-flex items-center rounded-lg bg-primary-50 px-2 py-0.5 text-[10px] font-bold text-primary-700">
                جلسات پیشین
              </span>
            </div>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              ثبت دستی سوابق حضور، غیاب یا مرخصی جلسات برگزارشده
            </p>
          </div>
        </div>

        <span
          className={`flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500 transition-transform duration-300 group-hover:bg-neutral-200/80 ${
            open ? "rotate-180 text-primary-600 bg-primary-50" : "rotate-0"
          }`}
        >
          <ChevronDown size={18} />
        </span>
      </button>

      {/* محتوای آکاردئونی فرم */}
      <div
        className={`transition-all duration-300 ease-in-out ${
          open
            ? "max-h-[1000px] opacity-100 border-t border-neutral-100 bg-neutral-50/50 p-4 sm:p-6"
            : "max-h-0 opacity-0 p-0 overflow-hidden"
        }`}
      >
        {open && (
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-neutral-200/60 shadow-xs">
            <AddPastAttendanceForm memberId={memberId} />
          </div>
        )}
      </div>
    </div>
  );
}
