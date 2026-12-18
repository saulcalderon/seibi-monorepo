// The first-run questions (Onboarding, CONTEXT.md), as plain functions: which
// screen opens, which step comes next and what each answer stands for. The
// screens in src/app/onboarding/ only draw them.

/**
 * Where a signed-in person lands: the questions until Onboarding is finished
 * (`profiles.onboarded_at`), then Inicio. A profile that can't load opens
 * Inicio, which shows its own error.
 */
export function firstRunStatus({
  signedIn,
  profile,
  failed,
}: {
  signedIn: boolean;
  profile: { onboardedAt: string | null } | undefined;
  failed: boolean;
}): 'unknown' | 'due' | 'done' {
  if (!signedIn) return 'done';
  if (profile) return profile.onboardedAt ? 'done' : 'due';
  return failed ? 'done' : 'unknown';
}

const ORDER = ['name', 'goals', 'car', 'paint', 'mileage', 'weekly', 'recent', 'level', 'city', 'ready', 'notifications'] as const;

export type Step = (typeof ORDER)[number];

/** Steps about the car; «Lo agrego después» skips them. */
const ABOUT_THE_CAR: readonly Step[] = ['paint', 'mileage', 'weekly', 'recent', 'ready'];

export function stepsFor(withCar: boolean): readonly Step[] {
  return withCar ? ORDER : ORDER.filter((step) => !ABOUT_THE_CAR.includes(step));
}

/** The step after `from`, or null after the last one. */
export function nextStep(from: Step, withCar: boolean): Step | null {
  const steps = stepsFor(withCar);
  return steps[steps.indexOf(from) + 1] ?? null;
}

/** Where `step` sits among the steps: the bar and «3 de 11». */
export function stepPosition(step: Step, withCar: boolean) {
  const steps = stepsFor(withCar);
  return { index: steps.indexOf(step), count: steps.length };
}

/** «¿Cómo te llamas?» starts from the saved name, else the first word of the account's full name. */
export function initialName(displayName: string | null | undefined, fullName: string | null | undefined) {
  return displayName ?? fullName?.split(' ')[0] ?? '';
}

/** The longest name the profile keeps (`profiles_display_name_length`). */
export const NAME_MAX = 60;

/** The longest city the profile keeps (`profiles_city_length`). */
export const CITY_MAX = 80;

export function canContinueName(name: string) {
  return name.trim().length > 0;
}

export function canContinueCity(city: string) {
  return city.trim().length >= 2;
}

/** «¿Qué quieres lograr con Seibi?», as stored in `profiles.goals`. */
export const GOALS = ['dont_miss', 'spend_less', 'fair_price', 'resale_history', 'understand'] as const;

export type Goal = (typeof GOALS)[number];

/**
 * «¿Qué le hiciste en los últimos 6 meses?»: each answer and the
 * Maintenance tasks it settles. Brakes and tyres mean the parts themselves,
 * so a check alone never quiets the Reminder to change them.
 */
export const RECENT_WORK = [
  { id: 'oil', tasks: ['engine_oil', 'oil_filter'], icon: 'engineOil' },
  { id: 'brakes', tasks: ['brake_pads_front', 'brake_inspection'], icon: 'brakePads' },
  { id: 'tires', tasks: ['tires', 'tire_rotation'], icon: 'tires' },
  { id: 'battery', tasks: ['battery'], icon: 'battery' },
  { id: 'airFilter', tasks: ['air_filter'], icon: 'airFilter' },
] as const;

export type RecentWork = (typeof RECENT_WORK)[number]['id'];

/** What to save: the tasks now chosen as done, and those unchosen since the last save as unknown again. */
export function recentChanges(saved: readonly RecentWork[], chosen: readonly RecentWork[]) {
  const tasksOf = (ids: readonly RecentWork[]) => RECENT_WORK.filter((work) => ids.includes(work.id)).flatMap((work) => [...work.tasks]);
  return {
    done: tasksOf(chosen),
    unknown: tasksOf(saved.filter((id) => !chosen.includes(id))),
  };
}
