import { messages } from '../../../../i18n'
import '../styles/DashboardNotifications.css'

// The parent supplies unread notifications for the current user.
// Use the standard inbox labels unless the parent supplies its own translations.
export function DashboardNotifications({
  status,
  notifications = [],
  retry,
  labels = messages.dashboard.notifications,
}) {
  let content

  // Show request feedback before deciding whether the inbox is empty.
  if (status === 'loading') {
    content = <p role="status">{labels.loading}</p>
  } else if (status === 'error') {
    content = (
      <>
        <p role="alert">{labels.error}</p>
        {retry && <button type="button" onClick={() => retry()}>{messages.dashboard.retry}</button>}
      </>
    )
  } else if (notifications.length === 0) {
    content = <p>{labels.empty}</p>
  } else {
    // Notification titles come from the data source in display order.
    content = (
      <ul>
        {notifications.map((notification) => (
          <li key={notification.id}>{notification.title}</li>
        ))}
      </ul>
    )
  }

  // Keep the section heading visible in every state.
  return (
    <section
      className="dashboard-notifications"
      aria-labelledby="dashboard-notifications-title"
    >
      <h2 id="dashboard-notifications-title">{labels.title}</h2>
      {content}
    </section>
  )
}
