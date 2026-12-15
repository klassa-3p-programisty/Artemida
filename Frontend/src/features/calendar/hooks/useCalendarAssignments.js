import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { CalendarApi } from "../api/calendar.api";

// A retry cannot fix these: not signed in, no access, not found.
const NO_RETRY_STATUSES = [401, 403, 404];

export function useCalendarAssignments({ from, to }) {
  return useQuery({
    queryKey: ["calendar", "assignments", from, to],
    queryFn: ({ signal }) => CalendarApi.getAssignments({ from, to, signal }),
    staleTime: 60_000,
    retry: (failureCount, error) =>
      !NO_RETRY_STATUSES.includes(error?.status) && failureCount < 1,
    // Keep the previous month on screen while the next one loads.
    placeholderData: keepPreviousData,
  });
}
