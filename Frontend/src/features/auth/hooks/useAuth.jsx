import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
    mutationFn: ({ login, password }) => AuthApi.login(login, password),
    onSuccess: (sessionData) => {
      queryClient.setQueryData(AUTH_KEY, sessionData);
    },
  });
}

export function useChangePassword() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ currentPassword, newPassword, confirmPassword }) =>
      AuthApi.changePassword({ currentPassword, newPassword, confirmPassword }),
    onSuccess: async () => {
      queryClient.setQueryData(AUTH_KEY, (prev) =>
        prev
          ? {
              ...prev,
              mustChangePassword: false,
              user: prev.user
                ? { ...prev.user, status: "ACTIVE", mustChangePassword: false }
                : prev.user,
            }
          : prev
      );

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
    onSettled: () => {
      queryClient.clear();
      queryClient.setQueryData(AUTH_KEY, null);
    },
  });
}