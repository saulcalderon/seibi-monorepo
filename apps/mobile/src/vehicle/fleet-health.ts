import type { VehicleHealth } from '@seibi/maintenance-engine/reminders';

/** How Mi flota words a Vehicle's health: `noData` is «Sin datos», the rest are `status.<kind>`. */
export type FleetHealthKind = 'overdue' | 'soon' | 'ok' | 'noData';

/**
 * The health line on a Mi flota card (the PWA's FleetHealth, PR #54):
 * «Vencido» and «Pronto» are urgent, with a red dot in the alert tone; «Al
 * día» and «Sin datos» stay muted.
 */
export function fleetHealth(health: VehicleHealth): { urgent: boolean; kind: FleetHealthKind } {
  if (health === 'unknown') return { urgent: false, kind: 'noData' };
  return { urgent: health === 'overdue' || health === 'soon', kind: health };
}
