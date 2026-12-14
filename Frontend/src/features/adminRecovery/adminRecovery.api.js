import { env } from "../../shared/api/env";

const BASE_URL = `${env.API_URL}/admin`;

async function handleResponse(response) {
  const contentType = response.headers.get("content-type") || "";
  const body = contentType.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok || body?.success === false) {
    const error = new Error(
      body?.error?.message || `Request failed (${response.status})`,
    );

    error.status = response.status;
    throw error;
  }

  return body?.data;
}

export const AdminRecoveryApi = {
  async getRequests() {
    const response = await fetch(`${BASE_URL}/get-password-recovery-list`, {
      credentials: "include",
    });

    const data = await handleResponse(response);

    if (!Array.isArray(data)) {
      throw new Error("Invalid recovery requests response.");
    }

    return data;
  },

  async processRequest(id, status, adminComment = "") {
    const response = await fetch(
      `${BASE_URL}/password-recovery-requests/${id}`,
      {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status,
          ...(adminComment.trim() ? { adminComment: adminComment.trim() } : {}),
        }),
      },
    );

    return handleResponse(response);
  },

  async completeRequest(id) {
    const response = await fetch(
      `${BASE_URL}/password-recovery-requests/${id}/complete`,
      {
        method: "POST",
        credentials: "include",
      },
    );

    // Do not read or store the response body:
    // the backend currently returns a temporary password.
    if (!response.ok) {
      const error = new Error("Failed to complete password reset.");
      error.status = response.status;
      throw error;
    }
  },
};
