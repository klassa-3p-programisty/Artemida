import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { CalendarApi } from "../api/calendar.api";

export function useCalendarAssignments({ from, to, enabled = true }) {
  return useQuery({
    enabled,
    queryKey: ["calendar", "assignments", from, to],
    queryFn: ({ signal }) => CalendarApi.getAssignments({ from, to, signal }),
    staleTime: 60_000,
    retry: (failureCount, error) =>
      !NO_RETRY_STATUSES.includes(error?.status) && failureCount < 1,
    // Keep the previous month on screen while the next one loads.
    placeholderData: keepPreviousData,
  });
}
