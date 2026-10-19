import { Tag } from "lucide-react";

/**
 * نمایش «کد تخفیف + مالک کد».
 *   discountCode: { code, bearer?, coach?: { firstname, lastname } }
 *   - اگر کد اختصاصی یک مربی باشد: «مربی فلانی»
 *   - اگر coach نداشته باشد: «عمومی (آموزشگاه)»
 */
export function discountOwnerName(discountCode) {
  if (!discountCode?.coach) return null;
  return `${discountCode.coach.firstname || ""} ${discountCode.coach.lastname || ""}`.trim() || "مربی";
}

export default function DiscountCodeBadge({ discountCode, className = "" }) {
  if (!discountCode?.code) return null;
  const owner = discountOwnerName(discountCode);

  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}>
      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-extrabold text-blue-700">
        <Tag size={11} />
        <span dir="ltr">{discountCode.code}</span>
      </span>
      {owner ? (
        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-extrabold text-amber-700">
          اختصاصی مربی: {owner}
        </span>
      ) : (
        <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-bold text-neutral-500">
          عمومی (آموزشگاه)
        </span>
      )}
    </span>
  );
}
