import type { Notification } from '../types/notification'
import './NotificationItem.css'

const paths = {
  task: 'M6 4h12v17H6z M9 2h6v4H9z M9 13l2 2 4-5',
  review: 'M12 3l3 6 6 1-4.5 4.5L18 21l-6-3-6 3 1-6-4-5 6-1z',
  chat: 'M3 4h18v13H9l-6 4z M8 9h8 M8 13h5',
  deadline: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l3 2',
  note: 'M4 3h16v12l-6 6H4z M14 21v-6h6 M8 8h8 M8 12h4',
  admin: 'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M9 11l2 2 4-4',
  recovery: 'M14 13a5 5 0 1 0-3-3L3 18v3h4v-3h3z M16 8h.1'
}
interface Props {
  item: Notification
  selected: boolean
  onSelect: () => void
}

export default function NotificationItem({item, selected, onSelect}: Props) {
  const kind = item.recovery ? 'recovery' : item.type
  return <button className={'inbox-row ' + (item.isRead ? 'read' : 'unread')}
    data-testid={'notification-' + item.id} aria-pressed={selected} onClick={onSelect}>
    <span className={'inbox-icon ' + kind}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
        <path d={paths[kind]} />
      </svg>
    </span>
    <span className="inbox-copy">
      <strong>{item.title}</strong><span>{item.text}</span>
      <small>{item.recovery ? 'Password recovery' : item.type}</small>
    </span>
    <span className="inbox-end">
      <time dateTime={item.date}>{new Date(item.date).toLocaleTimeString('en-US', {hour:'numeric',minute:'2-digit'})}</time>
      <span className="inbox-state">{item.isRead ? 'Read' : 'New'}</span>
    </span>
  </button>
}
