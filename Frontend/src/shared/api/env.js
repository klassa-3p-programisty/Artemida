const rawApiUrl = import.meta.env.VITE_BACKEND_URL;

if (!rawApiUrl && import.meta.env.DEV) {
  console.warn(
    "[env] VITE_BACKEND_URL is not defined. Falling back to '/api'. Check your .env file."
  );
}

export const env = {
  API_URL: (rawApiUrl || "/api").replace(/\/+$/, ""),
};