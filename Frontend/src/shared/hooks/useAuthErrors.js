import { useState } from "react";

export function useAuthErrors() {
  const [errorMessage, setErrorMessage] = useState("");
  const [isCredentialsError, setIsCredentialsError] = useState(false);

  const clearErrors = () => {
    setErrorMessage("");
    setIsCredentialsError(false);
  };

  const showError = (message, isCredentials = false) => {
    setErrorMessage(message);
    setIsCredentialsError(isCredentials);
  };

  return {
    errorMessage,
    isCredentialsError,
    clearErrors,
    showError,
  };
}