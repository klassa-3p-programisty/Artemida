import { parseRetryAfter } from "../../../shared/lib/parseRetryAfter";

const BASE_URL = import.meta.env.VITE_BACKEND_URL ?? "";
const RECOVERY_URL = `${BASE_URL}/auth/password-recovery/request`;
const USE_MOCK = import.meta.env.VITE_USE_MOCK_API === "true";

const REQUEST_TIMEOUT_MS = 10000;
const MOCK_DELAY_MS = 700;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function requestError(status, retryAfter) {
  const error = new Error(`Request failed: ${status}`);
  error.status = status;
  error.retryAfter = retryAfter;
  return error;
}

async function mockRequest(login) {
  await sleep(MOCK_DELAY_MS);
  if (login === "rate") throw requestError(429, 10);
  if (login === "boom") throw requestError(500);
  if (login === "offline") throw requestError(0);
}

export async function recoverPassword(login) {
  if (USE_MOCK) return mockRequest(login);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(RECOVERY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ login }),
      signal: controller.signal,
    });
  } catch {
    throw requestError(0);
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 429) {
    throw requestError(
      429,
      parseRetryAfter(response.headers.get("Retry-After")),
    );
  }
  if (!response.ok) throw requestError(response.status);
}