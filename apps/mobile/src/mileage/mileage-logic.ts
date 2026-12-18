// What the odometer sheets decide, apart from the screen so the unit tests cover it.

/** An odometer never needs more than 7 digits. */
export const MAX_DIGITS = 7;

/** More than this above the last reading is far more likely one digit too many than a real drive. */
const JUMP = 15_000;

/** How far above the last reading the typed number is, when that is worth asking about; else null. */
export function suspiciousJump(reading: number, odometer: number | null): number | null {
  if (odometer === null) return null;
  const more = reading - odometer;
  return more > JUMP ? more : null;
}
