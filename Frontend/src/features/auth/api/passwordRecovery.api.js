import { API } from "../../../shared/api/api";
import { env } from "../../../shared/api/env";

const REQUEST_TIMEOUT_MS = 10000;

function parseRetryAfter(value) {
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : null;
}

export async function requestPasswordRecovery(login) {

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let res;
  try {
    res = await fetch(`${env.API_URL}${API.auth.passwordRecovery}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ login }),
      signal: controller.signal,
    });
  } catch {
    const err = new Error("Network error");
    err.status = 0;
    throw err;
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    const err = new Error(`Password recovery request failed: ${res.status}`);
    err.status = res.status;
    err.retryAfter = parseRetryAfter(res.headers.get("Retry-After"));
    throw err;

    
  }
}