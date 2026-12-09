import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { AuthApi } from "../api/auth.api";

const AUTH_KEY = ["auth", "me"];

// Получение текущей сессии
export function UseSession() {
  return useQuery({
    queryKey: AUTH_KEY,
    queryFn: AuthApi.me,
    retry: false,
    staleTime: 60_000,
  });
}

// Авторизация
export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ login, password }) => AuthApi.login(login, password),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: AUTH_KEY,
      });
    },
  });
}

// Смена первоначального пароля
export function useChangeInitialPassword() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ currentPassword, newPassword, confirmPassword }) =>
      AuthApi.changeInitialPassword(currentPassword, newPassword, confirmPassword),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: AUTH_KEY,
      });
    },
  });
}

// Выход из аккаунта
export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: AuthApi.logout,

    onSuccess: () => {
      queryClient.setQueryData(AUTH_KEY, null);

      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== "auth",
      });
    },
  });
}
