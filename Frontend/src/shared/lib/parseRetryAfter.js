export const DEFAULT_RETRY_AFTER_S = 30;
const MAX_RETRY_AFTER_S = 300;

export function parseRetryAfter(header) {
  let seconds = Number(header);
  if (!header || !Number.isFinite(seconds)) {
    const date = Date.parse(header);
    seconds = Number.isNaN(date)
      ? DEFAULT_RETRY_AFTER_S
      : (date - Date.now()) / 1000;
  }
  return Math.min(Math.max(Math.ceil(seconds), 1), MAX_RETRY_AFTER_S);
}