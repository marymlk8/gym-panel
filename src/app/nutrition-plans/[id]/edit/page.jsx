import EditNutritionPlanClient from "./EditNutritionPlanClient";
import NutritionPlanDetailClient from "../NutritionPlanDetailClient";

/**
 * صفحه‌ی ویرایش برنامه‌ی غذایی:
 *   ۱) اطلاعات اصلی (عنوان، مربی، دسترسی، رایگان/پولی و قیمت، هدف کالری)
 *   ۲) روزها، وعده‌ها و مواد غذایی (افزودن، ویرایش و حذف)
 */
export default async function EditNutritionPlanPage({ params }) {
  const { id } = await params;

  return (
    <div className="space-y-10">
      <EditNutritionPlanClient id={id} />

      <section className="space-y-3">
        <h2 className="px-1 text-lg font-black">روزها، وعده‌ها و مواد غذایی</h2>
        <NutritionPlanDetailClient planId={id} initialMemberId={null} />
      </section>
    </div>
  );
}
