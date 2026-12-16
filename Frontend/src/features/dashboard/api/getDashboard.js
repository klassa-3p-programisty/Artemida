import { env } from '../../../shared/api/env'

// Both endpoints use the same session cookie and response envelope.
async function getData(path, signal) {
  const response = await fetch(`${env.API_URL}/${path}`, {
    credentials: 'include',
    signal,
  })

  if (!response.ok) {
    throw new Error(`Dashboard request failed (HTTP ${response.status})`)
  }

  const payload = await response.json()

  if (payload?.success !== true || payload.data === undefined) {
    throw new Error('Invalid dashboard response')
  }

  return payload.data
}

// The backend returns null for a student without a class.
export function getDashboard({ signal } = {}) {
  return getData('dashboard', signal)
}

// Personal notifications remain available even without a class.
export async function getUnreadNotifications({ signal }) {
  const items = await getData('notifications', signal)
  if (!Array.isArray(items)) throw new Error('Invalid notifications response')
  return items.filter(item => item.isRead === false)
}
