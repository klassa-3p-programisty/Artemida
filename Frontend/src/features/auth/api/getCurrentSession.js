const apiUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

// Restore the session using the HTTP-only cookie managed by the browser.
export async function getCurrentSession({ signal } = {}) {
  const response = await fetch(`${apiUrl}/auth/me`, {
    credentials: 'include',
    signal,
  })

  // A missing or expired session is an expected result.
  if (response.status === 401) {
    return null
  }

  // Keep server errors separate from a signed-out session.
  if (!response.ok) {
    throw new Error(`Session request failed (HTTP ${response.status})`)
  }

  const payload = await response.json()
  const session = payload.data

  // Verify the fields the dashboard needs before rendering a role-specific view.
  if (
    payload.success !== true ||
    !session?.user ||
    typeof session.role !== 'string' ||
    typeof session.mustChangePassword !== 'boolean'
  ) {
    throw new Error('Invalid session response')
  }

  return session
}