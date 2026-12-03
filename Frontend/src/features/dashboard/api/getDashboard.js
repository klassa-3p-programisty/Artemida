const apiUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

// Fetch the dashboard for the signed-in user and return its role-specific data.
export async function getDashboard({ signal } = {}) {
  const response = await fetch(`${apiUrl}/dashboard`, {
    credentials: 'include',
    signal,
  })

  if (!response.ok) {
    throw new Error(`Dashboard request failed (HTTP ${response.status})`)
  }

  const payload = await response.json()

  if (payload?.success !== true || payload.data == null) {
    throw new Error('Invalid dashboard response')
  }

  return payload.data
}