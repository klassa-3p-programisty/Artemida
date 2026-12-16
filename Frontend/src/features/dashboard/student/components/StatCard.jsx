import book from '../../shared/icons/book.svg'
import message from '../../shared/icons/message.svg'
import clock from '../../shared/icons/clock.svg'

// Keep icon selection independent of the translated label.
const statIcons = { newAssignments: book, unreadMessages: message, dueThisWeek: clock }

// Keep the icon with the label and the caption with the value.
export function StatCard({ kind, label, value, caption }) {
  return (
    <div className="dashboard-stat-card">
      <dt>
        <span
          className={`dashboard-stat-icon dashboard-stat-icon--${kind}`}
          aria-hidden="true"
        >
          <img src={statIcons[kind]} width="28" height="28" alt="" />
        </span>
        {label}
      </dt>

      <dd>
        <span className={caption ? 'dashboard-stat-value' : 'dashboard-stat-status'}>{value}</span>
        {caption && <span className="dashboard-stat-caption">{caption}</span>}
      </dd>
    </div>
  )
}
