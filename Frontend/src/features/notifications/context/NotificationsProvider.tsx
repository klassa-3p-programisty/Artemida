import { useState, useEffect, useRef, type ReactNode } from 'react'
import { NotificationsContext } from './NotificationsContext'
import type { Notification } from '../types/notification'
import { getNotifications, saveReads } from '../api/notifications'

export default function NotificationsProvider({ children }: { children: ReactNode }) {
  const [notifications, setItems] = useState<Notification[]>([])
  const [isLoading, setLoading] = useState(true)
  const [isUpdating, setUpdating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [updateError, setUpdateError] = useState<string | null>(null)
  const [revision, retry] = useState(0)
  const busy = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    getNotifications(signal).then(items => {
      if (!signal.aborted) setItems(items)
    }).catch(() => {
      if (!signal.aborted) setError('Could not load notifications. Please try again.')
    }).finally(() => {
      if (!signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [revision])

  const unread = notifications.filter(item => !item.isRead)
  async function mark(id?: number) {
    const ids = unread.filter(n => id === undefined || n.id === id).map(n => n.id)
    if (busy.current || !ids.length) return
    busy.current = true
    setUpdating(true)
    setUpdateError(null)
    try {
      const saved = new Set(await saveReads(ids, id === undefined))
      setItems(items => items.map(n => saved.has(n.id) ? { ...n, isRead: true } : n))
      if (saved.size !== ids.length) setUpdateError('Some items are still unread. Please try again.')
    } catch {
      setUpdateError('Could not save read status. Please try again.')
    } finally {
      busy.current = false
      setUpdating(false)
    }
  }

  return <NotificationsContext.Provider value={{
    notifications, unreadCount: unread.length, isLoading, isUpdating, error, updateError,
    reloadNotifications: () => { setError(null); setLoading(true); retry(n => n + 1) },
    markAsRead: mark, markAllAsRead: () => mark()
  }}>{children}</NotificationsContext.Provider>
}
