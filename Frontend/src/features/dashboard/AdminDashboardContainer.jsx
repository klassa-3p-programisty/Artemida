import { useEffect, useState } from 'react'
import { locale, messages } from '../../i18n'
import { AdminDashboard } from './AdminDashboard'

const apiUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

// Display audit timestamps in the school time zone.
const eventDateFormatter = new Intl.DateTimeFormat(locale, {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Europe/Warsaw',
})

// Adapt an audit event to the existing notification card.
function toNotification(event) {
  const labels = messages.dashboard.adminNotifications
  const action = Object.hasOwn(labels.actions, event.action)
    ? labels.actions[event.action]
    : labels.otherAction.replace('{code}', () => event.action)

  const values = {
    action,
    actor: event.actorName || labels.unknownActor,
    date: eventDateFormatter.format(new Date(event.createdAt)),
  }

  return {
    id: event.id,
    title: labels.eventEntry.replace(
      /\{(action|actor|date)\}/g,
      (_, field) => values[field],
    ),
  }
}

// Load both admin cards from the authenticated dashboard endpoint.
export function AdminDashboardContainer() {
  const [dashboard, setDashboard] = useState({
    status: 'loading',
    recoveryRequests: [],
    notifications: [],
  })

  useEffect(() => {
    const controller = new AbortController()

    async function loadDashboard() {
      try {
        const response = await fetch(`${apiUrl}/dashboard`, {
          credentials: 'include',
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new Error(`Dashboard request failed (HTTP ${response.status})`)
        }

        const payload = await response.json()
        const data = payload.data

        // An empty array is a valid result for either card.
        if (
          payload.success !== true ||
          !Array.isArray(data?.pendingRecoveryRequests) ||
          !Array.isArray(data?.recentEvents)
        ) {
          throw new Error('Invalid admin dashboard response')
        }

        if (!controller.signal.aborted) {
          setDashboard({
            status: 'ready',
            recoveryRequests: data.pendingRecoveryRequests,
            notifications: data.recentEvents.map(toNotification),
          })
        }
      } catch {
        // Ignore requests cancelled when the admin leaves the dashboard.
        if (!controller.signal.aborted) {
          setDashboard({
            status: 'error',
            recoveryRequests: [],
            notifications: [],
          })
        }
      }
    }

    loadDashboard()
    return () => controller.abort()
  }, [])

  return (
    <AdminDashboard
      recoveryRequests={{
        status: dashboard.status,
        items: dashboard.recoveryRequests,
      }}
      notifications={{
        status: dashboard.status,
        items: dashboard.notifications,
      }}
    />
  )
}