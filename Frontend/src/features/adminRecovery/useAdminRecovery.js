import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { AdminRecoveryApi } from "./adminRecovery.api";

const QUERY_KEY = ["admin", "password-recovery"];

export function useAdminRecovery() {
  return useQuery({
    queryKey: QUERY_KEY,
    queryFn: AdminRecoveryApi.getRequests,
    retry: false,
  });
}

export function useProcessRecovery() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, status, adminComment }) =>
      AdminRecoveryApi.processRequest(id, status, adminComment),

    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
  });
}

export function useCompleteRecovery() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id) => AdminRecoveryApi.completeRequest(id),

    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
  });
}
