# Gym Panel Modularization Audit

## Status
- Working branch: `feature/modular-core`
- Base branch: `feat/pending-attendance`
- This branch was created as a safe workspace. The base branch was not modified.
- Audit only: no application code, Prisma schema, migrations, or database records have been changed.

## Initial findings from the current code

### 1. Shared/core candidates
The current Prisma schema contains these broadly reusable concepts:
- `Member`, `User`, `Coach`
- `Class`, `ClassSchedule`, `Enrollment`, `MemberSchedule`
- `Attendance`
- `Tuition`, `TuitionPeriod`, `TuitionAuditLog`, `TuitionInstallmentPlan`, `TuitionPeriodGrace`, `TuitionPeriodExtension`
- `DiscountCode`, `Expense`, `CoachPayout`
- `ClubSetting` (currently a singleton row with id=1)

These are candidates, not yet a final contract. In particular, class evaluation and coach payout rules need a closer domain review before being declared universally applicable.

### 2. Clearly domain-specific models
- Body/fitness: `MemberBodyMeasurement`, `MemberEvaluation` (its current grade/class semantics may be sport-specific), `Exercise`, `WorkoutPlanTemplate`, `WorkoutPlanDay`, `WorkoutExercise`, `MemberWorkoutPlan`, `MemberWorkoutDay`, `MemberWorkoutExercise`.
- Nutrition: `NutritionPlanTemplate`, `NutritionPlanDay`, `NutritionMeal`, `NutritionMealItem`, `MemberNutritionPlan`, `MemberNutritionDay`, `MemberNutritionMeal`, `MemberNutritionMealItem`, `NutritionFood`.

### 3. Confirmed cross-module coupling to resolve

#### Member profile
The `Member` model currently combines identity/contact/education/insurance fields with fitness fields such as `bmi`, `bodyFat`, `correctiveExerciseNotes`, `fitnessGoal`, `height`, `initialWeight`, `medicalConditions`, `medications`, and `physicalLimitations`.
The member create API (`src/app/api/members/route.js`) also validates and writes fitness-specific values. A generic member core should not require these fields or fitness-specific validation.

#### Coach profile and pricing
The `Coach` model combines general coach profile fields with plan-specific pricing and revenue-share fields: `planShareType`, `planShareValue`, `workoutPlanPrice`, and `nutritionPlanPrice`.
The general coach profile should be separated conceptually from optional service/module pricing. Class-related compensation needs a separate review because it may remain part of the common finance domain.

#### Tuition and product sales
The common `Tuition` record is also used as the parent of `TuitionItem`. `TuitionItemType` includes class tuition and plan sales; each item can link to either a `MemberWorkoutPlan` or a `MemberNutritionPlan`.
The general tuition API (`src/app/api/tuitions/route.js`) imports plan purchase/quote and share logic and includes workout/nutrition plans in its reads and writes. `/api/payments` re-exports this route. Independent plan sales also live in `src/app/api/plan-sales/route.js`.
This is a major seam: ordinary membership tuition must continue to work when workout and nutrition modules are disabled. We must design a safe separation without losing payment history or changing financial totals.

#### Club settings
`ClubSetting` currently stores both class share and plan share in one singleton row. Plan-share settings should be optional-module settings; the class-share behavior needs to be evaluated as part of core finance.

#### Navigation and route surface
`src/lib/navigation.js` defines common navigation and coach navigation in one static structure. It currently exposes fitness/nutrition pages such as assessments, body measurements, workout plans, exercises, nutrition plans, and nutrition foods.
`src/components/Sidebar.jsx` renders this menu. Hiding these links alone is not sufficient: each API route and server-side operation must also enforce module availability.

#### Dashboard/reporting
Dashboard and report endpoints need auditing for assumptions about fitness, measurements, nutrition, or plan sales. They must not fail when optional modules are disabled.

## Initial module map

| Area | Initial classification | Notes |
|---|---|---|
| Members, users, roles, authentication | Core | Remove fitness-only required validation from generic member operations |
| Coaches | Core | Move optional plan pricing out of generic coach profile |
| Classes, schedules, enrollments | Core candidate | Validate against non-gym sports such as archery |
| Attendance | Core | Keep generic attendance; sport-specific session scoring can be an extension |
| Tuition, installments, payment records | Core | Decouple from workout/nutrition sale records |
| Discounts, expenses, payouts, finance reports | Core candidate | Confirm which payout/share rules apply to all club types |
| Workout plans and exercise library | Bodybuilding module | Includes coach/member pages and APIs |
| Nutrition plans and food library | Nutrition module | Includes calculations, food data, requests, and plan sales |
| Body measurements and calorie/energy analysis | Fitness assessment module | Avoid requiring these fields in core member records |
| Evaluation/grades | Needs domain review | Existing evaluation is linked to class, attendance, tuition period, and a grade enum |
| Custom fields | Future platform capability | Separate configurable profile fields from workflows requiring their own module |

## Safe implementation sequence

1. Complete dependency inventory across Prisma relations, API routes, server actions/helpers, pages, navigation, dashboard, reports, and seed scripts.
2. Define a module registry and module-availability check, but do not wire it into production routes yet.
3. Decouple core member and coach operations from fitness-only fields while preserving existing values.
4. Decouple tuition/payment flows from optional plan-sale models while preserving existing financial records and audit history.
5. Add module-aware navigation and enforce module checks on APIs/server operations.
6. Test a bodybuilding configuration and an archery configuration against isolated demo data.
7. Only after successful tests, plan a controlled migration for any live customer database. Do not reset or reseed a live database.

## Explicit non-goals for this audit
- No schema deletion.
- No destructive migration.
- No production database reset or seed.
- No changes to the existing customer-facing deployment.
- No disabling features in the original branch.
