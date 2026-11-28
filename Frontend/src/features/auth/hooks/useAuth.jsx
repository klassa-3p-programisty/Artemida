import {
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { AuthApi } from "../api/auth.api";

export const AUTH_KEY = ["auth", "me"];

export function useSession() {
  return useQuery({
    queryKey: AUTH_KEY,
    queryFn: AuthApi.me,
    retry: false,
    staleTime: 60_000,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ login, password }) =>
      AuthApi.login(login, password),

    onSuccess: (session) => {
      queryClient.setQueryData(AUTH_KEY, session);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: AuthApi.logout,

    onSuccess: () => {
      queryClient.removeQueries();
      queryClient.setQueryData(AUTH_KEY, null);
    },
  });
}