import { API } from "../../../shared/api/api";
import { env } from "../../../shared/api/env";

function isBasicAuthError(res) {
  const challenge = res.headers.get("www-authenticate");

  return (
    res.status === 401 &&
    (challenge?.toLowerCase().startsWith("basic") ?? false)
  );
}

async function readResponse(res, fallbackMessage) {
  if (isBasicAuthError(res)) {
    const error = new Error(
      "Development proxy authentication failed"
    );

    error.status = 401;
    error.code = "BASIC_AUTH_REQUIRED";

    throw error;
  }

  let body = null;
  const text = await res.text();

  if (text.trim()) {
    try {
      body = JSON.parse(text);
    } catch {
      if (res.ok) {
        const error = new Error("Invalid API response format");
        error.status = res.status;
        throw error;
      }
    }
  }

  if (!res.ok || body?.success === false) {
    const rawMessage =
      body?.error?.message ??
      body?.message ??
      fallbackMessage ??
      `Request failed: ${res.status}`;

    const message = Array.isArray(rawMessage)
      ? rawMessage.join(", ")
      : String(rawMessage);

    const error = new Error(message);

    error.status = res.status;
    error.code = body?.error?.code ?? body?.code ?? null;
    error.data = body;

    throw error;
  }

  return body && typeof body === "object" && "data" in body
    ? body.data
    : body;
}

function normalizeSessionPayload(payload) {
  if (!payload || typeof payload !== "object") {
    throw new Error(
      "Invalid auth response contract: empty payload"
    );
  }

  const user = payload.user ?? (payload.id ? payload : null);

  const mustChangePassword =
    typeof payload.mustChangePassword === "boolean"
      ? payload.mustChangePassword
      : typeof user?.mustChangePassword === "boolean"
        ? user.mustChangePassword
        : null;

  if (mustChangePassword === null) {
    throw new Error(
      "Invalid auth response contract: mustChangePassword flag is missing"
    );
  }

  return {
    user,
    role: payload.role ?? user?.role ?? null,
    mustChangePassword,
  };
}

export const AuthApi = {
  async me() {
    const res = await fetch(`${env.API_URL}${API.auth.me}`, {
      method: "GET",
      credentials: "include",
    });

    if (res.status === 401 && !isBasicAuthError(res)) {
      return null;
    }

    const payload = await readResponse(
      res,
      "Failed to verify session"
    );

    return normalizeSessionPayload(payload);
  },

  async login(login, password) {
    const res = await fetch(`${env.API_URL}${API.auth.login}`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ login, password }),
    });

    const payload = await readResponse(
      res,
      "Incorrect login or password"
    );

    return normalizeSessionPayload(payload);
  },

  async changePassword({
    currentPassword,
    newPassword,
    confirmPassword,
  }) {
    const res = await fetch(
      `${env.API_URL}${API.auth.changePassword}`,
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      }
    );

    return readResponse(res, "Failed to change password");
  },

  async changeInitialPassword(
    currentPassword,
    newPassword,
    confirmPassword
  ) {
    return AuthApi.changePassword({
      currentPassword,
      newPassword,
      confirmPassword,
    });
  },

  async logout() {
    const res = await fetch(
      `${env.API_URL}${API.auth.logout}`,
      {
        method: "POST",
        credentials: "include",
      }
    );

    if (res.status === 401 && !isBasicAuthError(res)) {
      return true;
    }

    await readResponse(res, "Failed to logout");

    return true;
  },
};

return readResponse(res);
},
=======
async function parseErrorResponse(res, fallbackMessage) {
  let body = null;

  try {
    body = await res.json();
  } catch {
    body = null;
  }

  const rawMessage =
    body?.error?.message ??
    body?.message ??
    fallbackMessage;

  const message = Array.isArray(rawMessage)
    ? rawMessage.join(", ")
    : String(rawMessage);

  const error = new Error(message);

  error.status = res.status;
  error.code = body?.error?.code ?? body?.code ?? null;
  error.data = body;

  return error;
}

function normalizeSessionPayload(raw) {
  if (raw?.success === false) {
    throw new Error("Authentication request failed");
  }

  const payload =
    raw && typeof raw === "object" && "data" in raw
      ? raw.data
      : raw;

  if (!payload || typeof payload !== "object") {
    throw new Error(
      "Invalid auth response contract: empty payload"
    );
  }

  const user = payload.user ?? (payload.id ? payload : null);

  const mustChangePassword =
    typeof payload.mustChangePassword === "boolean"
      ? payload.mustChangePassword
      : typeof user?.mustChangePassword === "boolean"
        ? user.mustChangePassword
        : null;

  if (mustChangePassword === null) {
    throw new Error(
      "Invalid auth response contract: mustChangePassword flag is missing"
    );
  }

  return {
    user,
    role: payload.role ?? user?.role ?? null,
    mustChangePassword,
  };
}

export const AuthApi = {
  async me() {
    const res = await fetch(`${env.API_URL}${API.auth.me}`, {
      method: "GET",
      credentials: "include",
    });

    if (res.status === 401) {
      return null;
    }

    if (!res.ok) {
      throw await parseErrorResponse(res, "Error of session");
    }

    const raw = await res.json();

    return normalizeSessionPayload(raw);
  },

  async login(login, password) {
    const res = await fetch(`${env.API_URL}${API.auth.login}`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ login, password }),
    });

    if (!res.ok) {
      throw await parseErrorResponse(
        res,
        "Incorrect login or password"
      );
    }

    const raw = await res.json();

    return normalizeSessionPayload(raw);
  },

  async changePassword({
    currentPassword,
    newPassword,
    confirmPassword,
  }) {
    const res = await fetch(
      `${env.API_URL}${API.auth.changePassword}`,
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      }
    );

    if (!res.ok) {
      throw await parseErrorResponse(
        res,
        "Failed to change password"
      );
    }

    if (res.status === 204) {
      return null;
    }

    return res.json();
  },

  async changeInitialPassword(
    currentPassword,
    newPassword,
    confirmPassword
  ) {
    return AuthApi.changePassword({
      currentPassword,
      newPassword,
      confirmPassword,
    });
  },

  async logout() {
    const res = await fetch(`${env.API_URL}${API.auth.logout}`, {
      method: "POST",
      credentials: "include",
    });

    if (!res.ok && res.status !== 401) {
      throw await parseErrorResponse(res, "Error of logout");
    }

    return true;
  },
};