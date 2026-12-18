import { useState } from 'react'
import { Link } from 'react-router'
import NotificationItem from '../features/notifications/components/NotificationItem'
import { useNotifications } from '../features/notifications/hooks/useNotifications'
import type { Notification } from '../features/notifications/types/notification'
import './NotificationsPage.css'

const filters = ['All', 'Password recovery', 'System', 'Activity']
function category(item: Notification) {
  if (item.recovery) return 'Password recovery'
  return item.type === 'admin' ? 'System' : 'Activity'
}

function dayLabel(day: string) {
  const today = new Date()
  if (day === today.toDateString()) return 'Today'
  today.setDate(today.getDate() - 1)
  if (day === today.toDateString()) return 'Yesterday'
  return new Date(day).toLocaleDateString('en-US', {weekday:'long'})
}

export default function NotificationsPage() {
  const { notifications, unreadCount, isLoading, error, isUpdating, updateError,
    reloadNotifications, markAsRead, markAllAsRead } = useNotifications()
  const [filter, setFilter] = useState('All')
  const [id, select] = useState<number | null>(null)
  const visible = notifications.filter(n => filter === 'All' || category(n) === filter)
  const current = visible.find(n => n.id === id) ?? visible[0]
  const groups = new Map<string, Notification[]>()
  for (const n of visible) {
    const day = new Date(n.date).toDateString()
    if (!groups.has(day)) groups.set(day, [])
    groups.get(day)?.push(n)
  }

  return <main className="inbox">
    <div className="inbox-wrap">
      <header>
        <div><h1>Notifications</h1>
          <p>Assignments, messages and system updates appear here.</p>
        </div>
        <button className="inbox-all" disabled={!unreadCount || isUpdating}
          onClick={() => markAllAsRead()}>Mark all as read</button>
      </header>
      {isLoading ? <p role="status" data-testid="notifications-loading">Loading notifications…</p>
        : error ? <div role="alert" data-testid="notifications-error">{error}
          <button className="inbox-all" onClick={reloadNotifications}>Try again</button></div>
        : !notifications.length ? <p data-testid="notifications-empty">No notifications</p>
        : <>
          {updateError && <p role="alert">{updateError}</p>}
          <div className="inbox-grid">
            <section aria-label="Notification list">
              <div className="inbox-tabs">
                {filters.map(label => {
                  const count = notifications.filter(n => label === 'All' || category(n) === label).length
                  return count > 0 && <button key={label} aria-pressed={filter === label}
                    onClick={() => {setFilter(label); select(null)}}>{label} <b>{count}</b></button>
                })}
              </div>
              {Array.from(groups, ([day, items]) => <div key={day}>
                <h2>{dayLabel(day)}<span>{new Date(day).toLocaleDateString('en-GB',
                  {day:'numeric',month:'long',year:'numeric'})}</span></h2>
                {items.map(n => <NotificationItem key={n.id} item={n} selected={n === current}
                  onSelect={() => {
                    select(n.id)
                    if (window.matchMedia('(max-width: 760px)').matches) document.getElementById('inbox-detail')?.focus()
                  }} />)}
              </div>)}
            </section>
            {current && <article id="inbox-detail" tabIndex={-1} aria-live="polite">
              <div className={current.isRead ? 'read' : 'unread'}>
                <span className="inbox-tag">{current.recovery ? 'Password recovery' : current.type}</span>
                <span className="inbox-state">{current.isRead ? 'Read' : 'New'}</span>
              </div>
              <h3>{current.title}</h3>
              <p>{current.text}</p>
              <dl>
                <dt>Received</dt><dd>{new Date(current.date).toLocaleString('en-US',
                  {dateStyle:'medium',timeStyle:'short'})}</dd>
                <dt>Category</dt><dd>{category(current)}</dd>
                <dt>Status</dt><dd>{current.isRead ? 'Read' : 'Unread'}</dd>
              </dl>
              {current.link && <Link to={current.link}>Open related item ↗</Link>}
              {!current.isRead && <button disabled={isUpdating}
                onClick={() => markAsRead(current.id)}>Mark as read</button>}
              <small data-testid="unread-count">{unreadCount} unread {unreadCount === 1 ? 'notification' : 'notifications'}</small>
            </article>}
          </div>
        </>}
    </div>
  </main>
}
