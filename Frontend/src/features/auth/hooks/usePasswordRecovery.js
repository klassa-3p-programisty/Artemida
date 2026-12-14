import { useMutation } from "@tanstack/react-query";
import { requestPasswordRecovery } from "../api/passwordRecovery.api";

export function usePasswordRecovery() {
  return useMutation({ mutationFn: requestPasswordRecovery });
}