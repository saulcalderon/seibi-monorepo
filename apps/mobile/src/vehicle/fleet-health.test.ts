import { describe, expect, it } from 'vitest';

import { fleetHealth } from './fleet-health';

describe('fleetHealth', () => {
  it('marks «Vencido» and «Pronto» as urgent (the red dot and the alert tone)', () => {
    expect(fleetHealth('overdue')).toEqual({ urgent: true, kind: 'overdue' });
    expect(fleetHealth('soon')).toEqual({ urgent: true, kind: 'soon' });
  });

  it('says «Al día» quietly, and «Sin datos» when nothing is dated', () => {
    expect(fleetHealth('ok')).toEqual({ urgent: false, kind: 'ok' });
    expect(fleetHealth('unknown')).toEqual({ urgent: false, kind: 'noData' });
  });
});
