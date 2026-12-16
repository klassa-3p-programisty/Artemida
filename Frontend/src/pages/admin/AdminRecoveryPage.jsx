import { useEffect, useState } from "react";
import { AdminRecoveryApi } from "../../features/adminRecovery/adminRecovery.api";
import styles from "./AdminRecoveryPage.module.css";


function formatDate(date) {
  if (!date) return "—";

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) return "—";

  return value.toLocaleString("en-GB");
}

function getUserName(item) {
  const user = item.user || {};

  return (
    [user.name, user.surname].filter(Boolean).join(" ") ||
    item.userName ||
    "Unknown user"
  );
}

function getLogin(item) {
  return item.user?.login || item.login || "—";
}

function getUserId(item) {
  return item.userId ?? item.user?.id ?? "—";
}

function AdminRecoveryPage() {
  const [requests, setRequests] = useState([]);
  const [comments, setComments] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  async function loadRequests(isRefresh = false) {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const data = await AdminRecoveryApi.getRequests();

      if (!Array.isArray(data)) {
        throw new Error("Invalid server response.");
      }

      setRequests(data);
    } catch (err) {
      if (err.status === 401) {
        setError("Your session has expired. Please sign in again.");
      } else if (err.status === 403) {
        setError("You do not have permission to view these requests.");
      } else {
        setError("Failed to load recovery requests.");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

useEffect(() => {
  loadRequests();
}, []);


  async function processRequest(id, status) {
    setBusy(true);
    setActionError("");

    try {
      await AdminRecoveryApi.processRequest(id, status, comments[id] || "");

      setComments((previous) => ({
        ...previous,
        [id]: "",
      }));

      await loadRequests(true);
    } catch (err) {
      setActionError(
        err.status === 403
          ? "You are not allowed to perform this action."
          : "Failed to process the request.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function completeRequest(id) {
    setBusy(true);
    setActionError("");

    try {
      // The response may contain a temporary password.
      // The frontend deliberately does not display or store it.
      await AdminRecoveryApi.completeRequest(id);
      await loadRequests(true);
    } catch (err) {
      setActionError(
        err.status === 403
          ? "You are not allowed to perform this action."
          : "Failed to complete password recovery.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className={styles.state}>Loading recovery requests...</div>;
  }

  if (error) {
    return (
      <div className={styles.state}>
        <p>{error}</p>
        <button onClick={() => loadRequests()}>Try again</button>
      </div>
    );
  }

  const sortedRequests = [...requests].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  );

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Password Recovery</h1>
          <p>Manage user password recovery requests</p>
        </div>

        <button
          className={styles.refreshButton}
          onClick={() => loadRequests(true)}
          disabled={refreshing || busy}
        >
          {refreshing ? "Updating..." : "Refresh"}
        </button>
      </header>

      {actionError && <div className={styles.error}>{actionError}</div>}

      <div className={styles.counter}>
        {sortedRequests.length}{" "}
        {sortedRequests.length === 1 ? "request" : "requests"}
      </div>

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
                <th>Request date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {sortedRequests.map((item) => {
                const status = item.status || "UNKNOWN";
                const isPending = status === "PENDING";
                const isApproved = status === "APPROVED";

                return (
                  <tr
                    key={item.id}
                    className={isPending ? styles.pendingRow : ""}
                  >
                    <td>
                      <strong>{getUserName(item)}</strong>
                      <small>ID: {getUserId(item)}</small>
                    </td>

                    <td>{getLogin(item)}</td>

                    <td>{item.reason || "—"}</td>

                    <td>{formatDate(item.createdAt)}</td>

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
                            type="text"
                            maxLength={500}
                            placeholder="Admin comment"
                            value={comments[item.id] || ""}
                            onChange={(event) =>
                              setComments((previous) => ({
                                ...previous,
                                [item.id]: event.target.value,
                              }))
                            }
                          />

                          <button
                            disabled={busy}
                            onClick={() => processRequest(item.id, "APPROVED")}
                          >
                            Accept
                          </button>

                          <button
                            disabled={busy}
                            onClick={() => processRequest(item.id, "REJECTED")}
                          >
                            Decline
                          </button>
                        </>
                      )}

                      {isApproved && (
                        <button
                          disabled={busy}
                          onClick={() => completeRequest(item.id)}
                        >
                          Complete reset
                        </button>
                      )}

                      {!isPending && !isApproved && <span>—</span>}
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
