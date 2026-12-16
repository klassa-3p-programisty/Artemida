
import { env } from "../../shared/api/env";

const BASE_URL = `${env.API_URL}/admin`;

async function request(url, options = {}) {
  const response = await fetch(url, {
    credentials: "include",
    ...options,
  });

  const contentType = response.headers.get("content-type") || "";
  const text = await response.text();

  console.log("API:", {
    url,
    status: response.status,
    contentType,
  });

  let body = null;

  if (contentType.includes("application/json") && text) {
    body = JSON.parse(text);
  }

  if (!response.ok || body?.success === false) {
    const error = new Error(
      body?.message || `Request failed: ${response.status}`
    );
    error.status = response.status;
    throw error;
  }

  return body && "data" in body ? body.data : body;
}

export const AdminRecoveryApi = {
  testEndpoint() {
    return request(`${env.API_URL}/auth/me`);
  },

  testAdminEndpoint() {
    return request(`${BASE_URL}/get-password-recovery-list`);
  },

  getRequests() {
    return this.testAdminEndpoint();
  },

  processRequest(id, status, adminComment = "") {
    return request(`${BASE_URL}/password-recovery-requests/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        ...(adminComment.trim()
          ? { adminComment: adminComment.trim() }
          : {}),
      }),
    });
  },

  async completeRequest(id) {
    const response = await fetch(
      `${BASE_URL}/password-recovery-requests/${id}/complete`,
      {
        method: "POST",
        credentials: "include",
      }
    );

    if (!response.ok) {
      const error = new Error(`Request failed: ${response.status}`);
      error.status = response.status;
      throw error;
    }
  },
};
