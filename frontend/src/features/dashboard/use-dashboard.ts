import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { DashboardResponse } from '@/lib/types';

/** The instant this browser's day began, so the server's "overdue" matches the list's. */
function localMidnight(): string {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return start.toISOString();
}

export function useDashboard(orgSlug: string | undefined) {
  const today = localMidnight();
  return useQuery<DashboardResponse>({
    // Keyed by day: a tab left open overnight refetches with the new boundary.
    queryKey: ['dashboard', orgSlug, today],
    queryFn: () =>
      api.get<DashboardResponse>(
        `/organizations/${orgSlug}/dashboard?today=${encodeURIComponent(today)}`,
      ),
    enabled: Boolean(orgSlug),
  });
}
