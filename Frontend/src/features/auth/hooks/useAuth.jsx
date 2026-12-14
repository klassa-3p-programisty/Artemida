import {
  useMutation,
  useQuery,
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

    onSuccess: async (sessionData) => {
      await queryClient.cancelQueries({
        queryKey: AUTH_KEY,
      });

      queryClient.setQueryData(AUTH_KEY, sessionData);
    },
  });
}

export function useChangePassword() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      currentPassword,
      newPassword,
      confirmPassword,
    }) =>
      AuthApi.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      }),

    onSuccess: async () => {
      await queryClient.cancelQueries({
        queryKey: AUTH_KEY,
      });

      await queryClient.invalidateQueries({
        queryKey: AUTH_KEY,
      });
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: AuthApi.logout,

    onSuccess: async () => {
      await queryClient.cancelQueries();

      queryClient.setQueryData(AUTH_KEY, null);

      queryClient.removeQueries({
        predicate: (query) =>
          query.queryKey[0] !== "auth" ||
          query.queryKey[1] !== "me" ||
          query.queryKey.length !== AUTH_KEY.length,
      });
    },
  });
}

// Backward compatibility
export const UseSession = useSession;
export const useChangeInitialPassword = useChangePassword;