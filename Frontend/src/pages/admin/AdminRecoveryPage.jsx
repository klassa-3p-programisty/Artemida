import { useEffect, useState } from "react";
import { AdminRecoveryApi } from "../../features/adminRecovery/adminRecovery.api";
import styles from "./AdminRecoveryPage.module.css";

function formatDate(date) {
  if (!date) return "—";

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) return "—";

  return value.toLocaleString("en-GB");
}

function AdminRecoveryPage() {
  const [requests, setRequests] = useState([]);
  const [comments, setComments] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadRequests() {
    setLoading(true);
    setError("");

    try {
      const data = await AdminRecoveryApi.getRequests();

      if (!Array.isArray(data)) {
        throw new Error("Invalid server response.");
      }

      setRequests(data);
    } catch (err) {
      if (err.status === 403) {
        setError("You do not have permission to view these requests.");
      } else if (err.status === 401) {
        setError("Your session has expired. Please sign in again.");
      } else {
        setError("Failed to load recovery requests.");
      }
    } finally {
      setLoading(false);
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

      await loadRequests();
    } catch (err) {
      setActionError(err.message || "Failed to process request.");
    } finally {
      setBusy(false);
    }
  }

  async function completeRequest(id) {
    setBusy(true);
    setActionError("");

    try {
      await AdminRecoveryApi.completeRequest(id);
      await loadRequests();
    } catch (err) {
      setActionError(err.message || "Failed to complete password reset.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <p className={styles.state}>Loading recovery requests...</p>;
  }

  if (error) {
    return (
      <div className={styles.state}>
        <p>{error}</p>
        <button onClick={loadRequests}>Try again</button>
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

        <button onClick={loadRequests} disabled={loading || busy}>
          Refresh
        </button>
      </header>

      {actionError && <p className={styles.error}>{actionError}</p>}

      {sortedRequests.length === 0 ? (
        <p className={styles.state}>No recovery requests found.</p>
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
                const user = item.user || {};
                const name =
                  [user.name, user.surname].filter(Boolean).join(" ") ||
                  item.userName ||
                  "Unknown user";

                const login = user.login || item.login || "—";
                const status = item.status || "UNKNOWN";

                return (
                  <tr
                    key={item.id}
                    className={status === "PENDING" ? styles.pendingRow : ""}
                  >
                    <td>
                      <strong>{name}</strong>
                      <small>ID: {item.userId ?? user.id ?? "—"}</small>
                    </td>

                    <td>{login}</td>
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
                      {status === "PENDING" && (
                        <>
                          <input
                            value={comments[item.id] || ""}
                            maxLength={500}
                            placeholder="Admin comment"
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

                      {status === "APPROVED" && (
                        <button
                          disabled={busy}
                          onClick={() => completeRequest(item.id)}
                        >
                          Complete reset
                        </button>
                      )}

                      {status !== "PENDING" && status !== "APPROVED" && (
                        <span>—</span>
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
