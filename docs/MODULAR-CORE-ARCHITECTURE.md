# Modular Core Architecture — Decision Draft

## Purpose

Turn the existing Gym Panel into a reusable club-management product without rewriting it from scratch. The first target customer is an archery club. The current bodybuilding deployment and its data must remain untouched while this work happens on `feature/modular-core`.

This document is an architecture decision draft based on the current Prisma schema, navigation, and API review. It is not permission to run migrations or change production data.

## Product shape

The product has four layers:

1. **Core** — capabilities expected in most clubs.
2. **Optional modules** — complete workflows that some clubs buy and others do not need.
3. **Discipline extensions** — sport-specific concepts and workflows (for example, archery).
4. **Club configuration** — labels, custom profile fields, rules, and visual settings that vary without requiring a new module.

A module is more than a menu item. It includes its data, pages, API routes, permissions, validation, reports, and any scheduled/background work.

## Core boundary (proposed)

### Identity and access
- Users, authentication, roles, permissions, and account status.
- Member/participant records with general identity and contact information.
- Coach/instructor records with general identity, contact, qualifications, and biography.

### Club operations
- Activities/classes/groups (the current `Class` concept, subject to a later naming decision).
- Schedules, enrollment/registration, and attendance.
- Generic session notes and operational status where useful.

### Finance
- Charges/invoices or membership fees, payment records, payment methods, discounts.
- Installment schedules and receivables.
- Expenses, coach/instructor payouts, and financial audit history.
- Financial reporting based on immutable payment/charge line snapshots.

Finance must not require workout-plan or nutrition-plan tables to exist or be enabled. A generic payment must be valid without any product/module relation.

### Administration
- Club profile and general settings.
- Staff devices and appearance/theme settings.
- Audit trail for sensitive financial and administrative actions.

## Optional modules (proposed)

| Module | Owns |
|---|---|
| Bodybuilding / workout | Exercise library, workout templates, assigned workout plans, workout-plan sales |
| Nutrition | Food library, nutrition templates, meal plans, nutrition calculations, nutrition-plan sales |
| Fitness assessment | Body measurements, body composition, BMI/BMR/TDEE and fitness-specific evaluations |
| Sport evaluation | Scoring/ranking/assessment workflows when a discipline needs them; should not assume bodybuilding grades |
| Archery (first discipline extension) | To be defined with the customer: range/lanes, equipment, shooting sessions, round/target scoring, bow/category details, qualifications or safety records only if actually required |

Do not build speculative archery features before gathering the club's workflow. First ask what they currently record on paper/spreadsheets and what decisions the panel must support.

## Configurable fields versus modules

Use **custom fields** for extra data that is simple to store and display on a member, coach, class, or session, such as a club-specific text, date, number, or select field.

Use a **module/extension** when the feature introduces its own workflow, relationships, calculations, permissions, reports, or lifecycle. For example, an archery scorecard is not merely a custom field.

Custom fields must be typed, validated, scoped to an entity, and configurable by an authorized administrator. Avoid arbitrary unvalidated JSON blobs as the only data model for important operational data.

## Mapping current implementation to the target

| Current models/features | Proposed destination | Important note |
|---|---|---|
| `User`, auth and roles | Core | Keep current access behavior during refactor |
| `Member` identity/contact fields | Core | General participant profile |
| Fitness columns on `Member` (BMI, body fat, height, fitness goal, corrective notes, medical/medication/physical limitation fields, initial weight) | Fitness assessment module or explicitly configured sensitive profile fields | Do not delete or silently discard existing values; review privacy and access before relocation |
| `Coach` general profile and qualifications | Core | General instructor profile |
| `Coach.workoutPlanPrice`, `nutritionPlanPrice`, `planShareType`, `planShareValue` | Workout/Nutrition modules | Class compensation remains separately assessed |
| `Class`, `ClassSchedule`, `Enrollment`, `MemberSchedule` | Core club operations candidate | Rename only after reviewing all imports and UI copy; current class type/capacity rules may be fitness-specific |
| `Attendance` | Core | General attendance; discipline-specific score/result is an extension |
| `Tuition`, `TuitionPeriod`, installments, discounts, audit logs | Core finance | Preserve historical totals and snapshots |
| `TuitionItem` with `WORKOUT_PLAN` / `NUTRITION_PLAN` | Core line-item mechanism plus optional product adapters | Core must not import optional module models |
| `MemberWorkoutPlan`, `Exercise`, workout templates/days/exercises | Workout module | Keep historical records accessible |
| Nutrition plan and food models | Nutrition module | Keep historical records accessible |
| `MemberBodyMeasurement` | Fitness assessment module | Not required for archery core |
| `MemberEvaluation` | Unclassified pending domain review | Currently tied to class, attendance, tuition period and a grade enum; do not assume it is universal |
| `Expense`, `CoachPayout` | Core finance candidate | Verify payout semantics across club types |
| `ClubSetting.planShare*` | Workout/Nutrition module settings | `classShare*` remains in core only if generic class compensation is retained |

## Critical dependency decisions

### 1. Member profile
The core member create/update flow must accept a generic participant without height, BMI, body-fat, fitness-goal, or nutrition data. Fitness data must be handled by the fitness module. Existing data must remain readable during and after the transition.

### 2. Coach profile
A coach/instructor must be creatable without workout/nutrition pricing. Optional plan prices and plan revenue-share rules belong to the relevant module. Do not remove class-share behavior until its business meaning is confirmed.

### 3. Charges and payments
Separate the concept of a **financial transaction** from the **thing being purchased**:
- Core records the charge/payment, amount, method, date, discount, payer/member, and audit snapshot.
- Core line items should identify a product/service type and store the amount and financial snapshot without requiring a foreign key to a module-specific table.
- Optional modules may attach their own fulfillment record to a line item (for example, assigning a workout plan after a plan sale).
- A normal class/membership payment must not query workout or nutrition relations.
- Historical payment rows must continue to render even if the related module is disabled.

Do not change the meaning of existing `Tuition.amount`, discounts, coach-share snapshots, installment totals, or report totals during the first modularization pass.

### 4. Navigation and server enforcement
- A single module registry should describe module IDs, labels, dependencies, and navigation/API ownership.
- Navigation is filtered using the club's enabled-module configuration.
- Every module API and server-side action must independently check entitlement; hiding a link is not access control.
- Core APIs must not import optional-module helpers.
- If a module is disabled after it has data, block new writes and hide its normal workflow, but preserve read-only access/export/admin recovery for historical records. Never cascade-delete module data just because a module is disabled.

### 5. Dashboard and reports
Core dashboard and finance reports must work with only Core enabled. Module-specific cards, metrics, and report sections are registered by the module and omitted when disabled. The finance report must not classify every payment as a class payment merely because plan modules are off; line-item type/history must remain interpretable.

## Package and pricing model

Treat packages as **presets of entitlements**, not separate codebases:
- Base: Core only.
- Pro: Core plus a curated set of optional modules.
- Custom: Core plus individually selected modules/extensions.

A package is a commercial offer. The technical entitlement list is the source of truth. A club may have a package plus paid add-ons. Do not hardcode price amounts in application code; store commercial prices separately from feature availability.

## Module registry and persistence

Recommended first iteration:
- A typed/static registry in code defines known module IDs and their dependencies.
- Per-club enabled modules are stored in the database, not edited in source code or environment variables.
- The current product is deployed separately for each club, so the first version can store one club's configuration without introducing multi-tenant routing.
- If/when multiple clubs share one deployment, add an explicit tenant boundary and tenant-scoped entitlements; do not assume a global module flag is sufficient.

Example conceptual module IDs:
- `core` (always enabled; not togglable)
- `workout`
- `nutrition`
- `fitness_assessment`
- `archery`

Dependencies must be explicit. For example, a nutrition sales workflow may depend on `nutrition` and `finance`, but the finance core must never depend on nutrition.

## Migration and implementation order

1. Freeze the current baseline by keeping all work on `feature/modular-core`; no changes to `feat/pending-attendance`.
2. Complete a read/write dependency map for `Member`, `Coach`, `Tuition`, `TuitionItem`, dashboard and reports.
3. Add architecture tests/fixtures for two configurations: bodybuilding (current features enabled) and archery (Core + Archery only).
4. Introduce module registry and persisted entitlements with Core always enabled; initially use it only for diagnostics, not to hide or block routes.
5. Refactor member and coach APIs to separate core data from optional fitness/plan data without dropping columns or values.
6. Decouple tuition/payment core from workout/nutrition relations while preserving historical reads, line-item snapshots, installments and totals.
7. Add server-side module guards and module-aware navigation.
8. Make dashboard/reports compose core output plus enabled module contributions.
9. Define and implement the archery extension only after the club's actual workflows are documented.
10. Run tests and review the migration plan. No production migration, reset, reseed, deployment, or customer-data transfer until explicitly approved.

## Acceptance criteria

- A club with Core + Archery can register participants, instructors, activities, schedules, attendance, charges, payments, installments, expenses and payouts without workout/nutrition enabled.
- The same application can run with workout/nutrition enabled for a bodybuilding club.
- Disabling an optional module does not break core pages, APIs, finance totals, or historical payment rendering.
- Disabled module APIs reject new operations server-side.
- Existing data is preserved; no destructive schema or data operation is used.
- Tests cover both configurations and the current bodybuilding behavior.

## Out of scope for this phase

- Rewriting the app or splitting it into microservices.
- Deleting fitness/nutrition models or columns.
- Rebuilding the database.
- Enabling multi-tenant shared-database architecture.
- Implementing speculative archery workflows before requirements are collected.
- Changing production Vercel deployment or the existing customer environment.
