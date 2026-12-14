import { useState } from "react";

import styles from "./AdminRecoveryPage.module.css";

import {
  useAdminRecovery,
  useProcessRecovery,
  useCompleteRecovery,
} from "../../features/adminRecovery/useAdminRecovery";

function formatDate(date) {
  if (!date) return "—";

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) return "—";

  return value.toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function AdminRecoveryPage() {
  const [comments, setComments] = useState({});
  const [actionError, setActionError] = useState("");

  const {
    data: requests = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useAdminRecovery();

  const processMutation = useProcessRecovery();
  const completeMutation = useCompleteRecovery();

  const isProcessing = processMutation.isPending || completeMutation.isPending;

  const sortedRequests = [...requests].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  );

  async function processRequest(id, status) {
    setActionError("");

    try {
      await processMutation.mutateAsync({
        id,
        status,
        adminComment: comments[id] || "",
      });

      setComments((previous) => ({
        ...previous,
        [id]: "",
      }));
    } catch (err) {
      setActionError(err.message || "Failed to process recovery request.");
    }
  }

  async function completeRequest(id) {
    setActionError("");

    try {
      await completeMutation.mutateAsync(id);
    } catch (err) {
      setActionError(err.message || "Failed to complete password reset.");
    }
  }

  if (isLoading) {
    return <div className={styles.state}>Loading recovery requests...</div>;
  }

  if (isError) {
    return (
      <div className={styles.stateError}>
        <p>
          {error?.status === 403
            ? "You do not have permission to view these requests."
            : error?.status === 401
              ? "Your session has expired. Please sign in again."
              : "Failed to load recovery requests."}
        </p>

        <button onClick={() => refetch()}>Try again</button>
      </div>
    );
  }

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Password Recovery</h1>
          <p>Manage user password recovery requests</p>
        </div>

        <div className={styles.headerActions}>
          <span className={styles.counter}>
            {sortedRequests.length}{" "}
            {sortedRequests.length === 1 ? "request" : "requests"}
          </span>

          <button
            className={styles.refreshButton}
            onClick={() => refetch()}
            disabled={isFetching}
          >
            {isFetching ? "Updating..." : "Refresh"}
          </button>
        </div>
      </header>

      {actionError && <div className={styles.stateError}>{actionError}</div>}

      {sortedRequests.length === 0 ? (
        <div className={styles.state}>No recovery requests found.</div>
      ) : (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>User</th>
                <th>Login</th>
                <th>Reason</th>
                <th>Request Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {sortedRequests.map((request) => {
                const userName =
                  [request.user?.name, request.user?.surname]
                    .filter(Boolean)
                    .join(" ") || "Unknown user";

                const status = request.status || "UNKNOWN";
                const isPending = status === "PENDING";
                const isApproved = status === "APPROVED";

                return (
                  <tr
                    key={request.id}
                    className={isPending ? styles.pendingRow : ""}
                  >
                    <td>
                      <div className={styles.userName}>{userName}</div>

                      <span className={styles.userId}>
                        ID: {request.userId ?? request.user?.id ?? "—"}
                      </span>
                    </td>

                    <td>{request.user?.login || "—"}</td>

                    <td className={styles.reason}>{request.reason || "—"}</td>

                    <td className={styles.date}>
                      {formatDate(request.createdAt)}
                    </td>

                    <td>
                      <span
                        className={`${styles.status} ${
                          styles[status.toLowerCase()] || ""
                        }`}
                      >
                        {status}
                      </span>
                    </td>

                    <td className={styles.actions}>
                      {isPending && (
                        <>
                          <input
                            className={styles.commentInput}
                            type="text"
                            maxLength={500}
                            placeholder="Admin comment (optional)"
                            value={comments[request.id] || ""}
                            onChange={(event) =>
                              setComments((previous) => ({
                                ...previous,
                                [request.id]: event.target.value,
                              }))
                            }
                          />

                          <button
                            className={styles.acceptButton}
                            disabled={isProcessing}
                            onClick={() =>
                              processRequest(request.id, "APPROVED")
                            }
                          >
                            Accept
                          </button>

                          <button
                            className={styles.rejectButton}
                            disabled={isProcessing}
                            onClick={() =>
                              processRequest(request.id, "REJECTED")
                            }
                          >
                            Decline
                          </button>
                        </>
                      )}

                      {isApproved && (
                        <button
                          className={styles.acceptButton}
                          disabled={isProcessing}
                          onClick={() => completeRequest(request.id)}
                        >
                          {completeMutation.isPending
                            ? "Processing..."
                            : "Complete reset"}
                        </button>
                      )}

                      {!isPending && !isApproved && (
                        <span className={styles.noAction}>
                          No action available
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default AdminRecoveryPage;
