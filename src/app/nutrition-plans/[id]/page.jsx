import NutritionPlanDetailClient from "./NutritionPlanDetailClient";

export default async function NutritionPlanDetailPage({ params }) {
  const { id } = await params;
  return <NutritionPlanDetailClient planId={id} />;
}
