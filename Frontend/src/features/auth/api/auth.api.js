import { API } from "../../../shared/api/api";
import { env } from "../../../shared/api/env";

async function readResponse(res) {
let body = null;

try {
body = await res.json();
} catch {
// Сервер может вернуть пустой ответ.
}

if (!res.ok) {
const error = new Error(
body?.message || `Request failed: ${res.status}`
);

error.status = res.status;
throw error;
}

if (body?.success === false) {
const error = new Error(
body.message || "API request failed"
);

error.status = res.status;
throw error;
}

return body?.data ?? body;
}

function isBasicAuthError(res) {
const challenge = res.headers.get("www-authenticate");

return challenge?.toLowerCase().startsWith("basic") ?? false;
}

export const AuthApi = {
async me() {
const res = await fetch(`${env.API_URL}${API.auth.me}`, {
credentials: "include",
});

if (res.status === 401) {
  if (isBasicAuthError(res)) {
    const error = new Error("Development proxy authentication failed");
    error.status = 401;
    error.code = "BASIC_AUTH_REQUIRED";
    throw error;
  }

  return null;
}

return readResponse(res);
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

return readResponse(res);
},

async logout() {
const res = await fetch(`${env.API_URL}${API.auth.logout}`, {
method: "POST",
credentials: "include",
});

if (res.status === 401 && !isBasicAuthError(res)) {
  return;
}

return readResponse(res);
},
};