/** The oldest model year on the ruler. */
export const FIRST_YEAR = 1980;

/** Next year's models are sold this year. */
export const lastYear = (now = new Date()) => now.getFullYear() + 1;

/** Where the ruler starts for a new car: the age of the typical one here. */
export const startYear = (now = new Date()) => now.getFullYear() - 8;

/** The year under the mark with the ruler scrolled to `x`, with `step` points a year. */
export function rulerYear(x: number, step: number, last: number): number {
  return Math.min(last, Math.max(FIRST_YEAR, FIRST_YEAR + Math.round(x / step)));
}
