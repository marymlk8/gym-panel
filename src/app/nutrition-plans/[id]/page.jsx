import NutritionPlanDetailClient from "./NutritionPlanDetailClient";

export default async function NutritionPlanDetailPage({ params, searchParams }) {
  const { id } = await params;
  const query = (await searchParams) || {};
  const memberId = Number(query.memberId);
  return (
    <NutritionPlanDetailClient
      planId={id}
      initialMemberId={Number.isInteger(memberId) && memberId > 0 ? memberId : null}
    />
  );
}
