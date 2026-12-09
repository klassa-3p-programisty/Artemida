import { messages } from '../../../../i18n'
import '../styles/DashboardList.css'

// The parent supplies a preview of unread messages for the current user.
export function UnreadMessages({ status, items = [] }) {
  const labels = messages.dashboard.unreadMessages
  // Keep the inbox card and its sidebar link visible when inbox data is unavailable.
  if (status === 'unavailable') {
    return (
      <section aria-labelledby="unread-messages-title">
        <h2 id="unread-messages-title">{labels.title}</h2>
        <p>{labels.unavailable}</p>
      </section>
    )
  }


  let content

  // Check the request state before showing the empty inbox message.
  if (status === 'loading') {
    content = <p role="status">{labels.loading}</p>
  } else if (status === 'error') {
    content = <p role="alert">{labels.error}</p>
  } else if (items.length === 0) {
    content = <p>{labels.empty}</p>
  } else {
    // Keep the sender and their message preview together in one list item.
    content = (
      <ul>
        {items.map((message) => (
          <li key={message.id}>
            <strong>{message.senderName}</strong>
            <p>{message.preview}</p>
          </li>
        ))}
      </ul>
    )
  }

  // Keep the heading visible while the section changes state.
  return (
    <section className="dashboard-list" aria-labelledby="unread-messages-title">
      <h2 id="unread-messages-title">{labels.title}</h2>
      {content}
    </section>
  )
}