import EditNutritionPlanClient from "./EditNutritionPlanClient";

export default async function EditNutritionPlanPage({ params }) {
  const { id } = await params;
  return <EditNutritionPlanClient id={id} />;
}
