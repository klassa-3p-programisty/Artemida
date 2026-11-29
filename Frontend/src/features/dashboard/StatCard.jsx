// Store the three decorative icons under the same keys as the counters.
const statIcons = {
  newAssignments: (
    <>
      <path d="M12 5v15" />
      <path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Z" />
    </>
  ),
  unreadMessages: (
    <path d="M20 4H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h3v4l5-4h8a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1Z" />
  ),
  dueThisWeek: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
}

// Keep the icon with the label and the caption with the value.
export function StatCard({ kind, label, value, caption }) {
  return (
    <div className="dashboard-stat-card">
      <dt>
        <span
          className={`dashboard-stat-icon dashboard-stat-icon--${kind}`}
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {statIcons[kind]}
          </svg>
        </span>
        {label}
      </dt>

      <dd>
        <span className="dashboard-stat-value">{value}</span>
        <span className="dashboard-stat-caption">{caption}</span>
      </dd>
    </div>
  )
}