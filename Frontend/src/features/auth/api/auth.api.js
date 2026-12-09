import { API } from "../../../shared/api/api";
import { env } from "../../../shared/api/env";

export const AuthApi = {

async me() {
    
    const res = await fetch(`${env.API_URL}${API.auth.me}`, {
      credentials: "include",
    });

    if (res.status === 401) {
      return null;
    }

    if (!res.ok) {
      throw new Error("Error of session");
    }

    const body = await res.json();

    if (!body.success) {
      throw new Error("Error of session");
    }

    return body.data;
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
      const err = new Error("Incorrect login or password");
      err.status = res.status;
      throw err;
    }

    return res.json();
  },

  async changeInitialPassword(currentPassword, newPassword, confirmPassword) {
    const res = await fetch(`${env.API_URL}${API.auth.changePassword}`, {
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
    });

    if (!res.ok) {
      const err = new Error("Password change failed");
      err.status = res.status;
      throw err;
    }

    return res.json();
  },

  async logout() {
    const res = await fetch(`${env.API_URL}${API.auth.logout}`, {
      method: "POST",
      credentials: "include",
    });

    if (!res.ok) {
      throw new Error("Error of logout");
    }
  },
};
