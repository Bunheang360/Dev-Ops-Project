import { describe, expect, it } from 'vitest';
import { dashboardWindows } from './dashboard.service';

/**
 * The dashboard's date boundaries. If these drift from the client's
 * `formatDueDate`, the ledger says "2 overdue" next to a list showing one.
 */

const NOW = new Date('2026-12-08T10:30:00.000Z');
const DAY = 24 * 60 * 60 * 1000;

describe('dashboardWindows', () => {
  it("uses the caller's local midnight as the overdue boundary", () => {
    // Midnight in UTC+7 on 8 December.
    const w = dashboardWindows('2026-12-07T17:00:00.000Z', NOW);
    expect(w.today.toISOString()).toBe('2026-12-07T17:00:00.000Z');
  });

  it('accepts an offset timestamp', () => {
    const w = dashboardWindows('2026-12-08T00:00:00-05:00', NOW);
    expect(w.today.toISOString()).toBe('2026-12-08T05:00:00.000Z');
  });

  it('falls back to UTC midnight without a usable value', () => {
    expect(dashboardWindows(undefined, NOW).today.toISOString()).toBe('2026-12-08T00:00:00.000Z');
    expect(dashboardWindows('not a date', NOW).today.toISOString()).toBe(
      '2026-12-08T00:00:00.000Z',
    );
  });

  it('counts "this week" as today through seven days out, like the client', () => {
    const w = dashboardWindows(undefined, NOW);
    // Due on day 7 (15 Dec) is still "In 7 days"; day 8 is not.
    expect(new Date('2026-12-15T00:00:00.000Z') < w.weekAhead).toBe(true);
    expect(new Date('2026-12-16T00:00:00.000Z') < w.weekAhead).toBe(false);
  });

  it('compares the rolling last 7 days with the 7 before', () => {
    const w = dashboardWindows(undefined, NOW);
    expect(NOW.getTime() - w.weekAgo.getTime()).toBe(7 * DAY);
    expect(w.weekAgo.getTime() - w.twoWeeksAgo.getTime()).toBe(7 * DAY);
  });
});
