import { useEffect, useRef, useState } from "react";
import { recoverPassword } from "../api/recoverPassword";
import { DEFAULT_RETRY_AFTER_S } from "../../../shared/lib/parseRetryAfter";

const RATE_LIMIT_MESSAGE = "Too many attempts. Please wait before trying again.";

function getErrorMessage(error) {
  if (error.status === 0) {
    return "No connection to the server. Check your internet and try again.";
  }
  if (error.status >= 500) {
    return "Server error. Please try again later.";
  }
  return "Could not send the request. Please try again.";
}

export function useRecoverPassword() {
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function submit(login) {
    if (inFlightRef.current || cooldown > 0) return;

    inFlightRef.current = true;
    setStatus("loading");
    setError("");

    try {
      await recoverPassword(login);
      setStatus("sent");
    } catch (err) {
      if (err.status === 404) {
        setStatus("sent");
        return;
      }
      if (err.status === 429) {
        setCooldown(err.retryAfter ?? DEFAULT_RETRY_AFTER_S);
      } else {
        setError(getErrorMessage(err));
      }
      setStatus("idle");
    } finally {
      inFlightRef.current = false;
    }
  }

  function clearError() {
    setError("");
  }

  return {
    status,
    isLoading: status === "loading",
    cooldown,
    errorMessage: error || (cooldown > 0 ? RATE_LIMIT_MESSAGE : ""),
    submit,
    clearError,
  };
}