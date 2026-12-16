import expand from '../icons/chevron.svg'
import { DashboardDialog } from './DashboardDialog'
import { messages } from '../../../../i18n'
import '../styles/DashboardList.css'

// The parent supplies a preview of unread messages for the current user.
export function UnreadMessages({ status, items = [] }) {
  const labels = messages.dashboard.unreadMessages
  let content

  // Check the request state before showing the empty inbox message.
  if (status === 'unavailable') {
    content = <p>{labels.unavailable}</p>
  } else if (status === 'loading') {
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
            <span className="message-avatar" aria-hidden="true">
              {message.senderName?.trim().split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join('')}
            </span>
            <div>
              <strong>{message.senderName}</strong>
              <p>{message.preview}</p>
            </div>
            <span className="message-meta">
              {message.timeLabel}
              <span aria-hidden="true" />
            </span>
          </li>
        ))}
      </ul>
    )
  }

  // Keep the heading visible while the section changes state.
  return (
    <section className="dashboard-list dashboard-inbox" aria-labelledby="unread-messages-title">
      <header>
        <h2 id="unread-messages-title">{labels.title}</h2>
        <DashboardDialog title={labels.title}
          trigger={<img src={expand} alt={labels.title} width="22" height="22" />}>
          {content}
        </DashboardDialog>
      </header>
      {content}
    </section>
  )
}
