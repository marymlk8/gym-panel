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


## Route/page inventory completed

The repository tree on `feature/modular-core` contains **90 API route files** and **75 page files** under `src/app`. This is an inventory count, not a claim that every route has been fully reviewed.

### Confirmed API dependency hotspots

| API area | Observed coupling | Modularization consequence |
|---|---|---|
| `/api/members` and `/api/members/[id]` | Generic member create/update validates and writes fitness fields (height, BMI, body fat, fitness goal, medical/physical limitation fields) | Split core member validation from optional fitness profile data |
| `/api/members/[id]/energy-balance` | Reads body measurements, nutrition plan, workout plan, and energy calculators together | Belongs to a combined fitness/nutrition feature, not core |
| `/api/members/[id]/nutrition-target`, `plan-review` | Reads and updates assigned nutrition plans and nutrition calculations | Nutrition module |
| `/api/assessments` | Reads `MemberEvaluation` joined to class, attendance, and tuition period | Do not classify as a generic module until its grade/evaluation semantics are defined |
| `/api/tuitions` | Imports plan purchase/quote and plan-share logic; reads and writes workout/nutrition item relations | Core payment workflow currently coupled to optional plan products |
| `/api/tuitions/plan-options`, `plan-only`, `/api/plan-sales`, `/api/coach/pricing` | Explicitly handles workout/nutrition product types and prices | Move behind optional plan-product capabilities |
| `/api/reports/finance` | Splits revenue into class and plan-sale sections using plan-sale detection | Must remain valid when plan modules are disabled; plan section should be optional |
| `/api/reports/performance` | Aggregates class attendance, evaluations/grades, and class revenue | Class-performance report; evaluation part needs a generic-vs-sport-specific decision |
| `/api/dashboard/stats` | Uses members, enrollments, coaches, class schedules, and tuition periods | Predominantly core dashboard candidate; verify no hidden fitness-only assumptions in the page |
| `/api/payments` | Re-exports `/api/tuitions` | Same coupling as tuition API, not an independent payment implementation |

### Page/navigation findings

- The staff and coach menus are static arrays in `src/lib/navigation.js`; fitness and nutrition routes are currently listed alongside member, class, attendance, and finance routes.
- The page inventory confirms dedicated pages for body measurements, workout plans, exercise library, nutrition plans/foods, nutrition details, and member energy/body information.
- Module-aware navigation must be driven by a single capability configuration rather than manually hiding individual links.
- The API routes need their own module guard. A hidden menu item is not a security or integrity boundary.

### Important design correction

Do not immediately move every fitness-looking column out of `Member` or every plan-related field out of `Coach`. First map all read/write sites and preserve backwards compatibility. Existing customer data and historical payment snapshots must remain readable throughout the transition.
