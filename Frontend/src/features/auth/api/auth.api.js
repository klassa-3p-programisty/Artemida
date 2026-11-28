import { API } from "../../../shared/api/api";
import { env } from "../../../shared/api/env";

async function readResponse(res) {
    let body = null;

    try {
        body = await res.json();
    } catch {
    }

    if (!res.ok) {
        const error = new Error(
            body?.message || `Request failed: ${res.status}`
        );
        error.status = res.status;
        throw error;
    }

    if (body?.success === false) {
        const error = new Error(body.message || "API request failed");
        error.status = res.status;
        throw error;
    }

    return body?.data ?? body;
}

export const AuthApi = {
    async me() {
        const res = await fetch(`${env.API_URL}${API.auth.me}`, {
            credentials: "include",
        });

        if (res.status === 401) {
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

        if (res.status === 401) {
            return;
        }

        await readResponse(res);
    },
};