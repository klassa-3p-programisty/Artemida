// A missing inbox is different from a confirmed count of zero unread messages.
export function getInbox(items) {
  if (items == null) return { status: 'unavailable', items: [] }
  if (!Array.isArray(items)) return { status: 'error', items: [] }
  return { status: 'ready', items }
}

// Keep the personal notifications request independent of the dashboard request.
export function getStudentLists(query, personal) {
  const missingClass = query.data === null
  const pending = { status: query.isError ? 'error' : 'loading', items: [] }
  const unavailable = { status: 'unavailable', items: [] }

  function classList(items) {
    if (missingClass) return unavailable
    if (query.data === undefined) return pending
    return Array.isArray(items) ? { status: 'ready', items } : { status: 'error', items: [] }
  }

  // Only retry the failed endpoint. A notification failure must not hide class data.
  function notifications() {
    if (query.data === undefined) return pending
    if (Array.isArray(query.data?.unreadNotification)) {
      return { status: 'ready', items: query.data.unreadNotification }
    }
    if (personal.isError) return { status: 'error', items: [], retry: personal.refetch }
    if (personal.data) return { status: 'ready', items: personal.data }
    return { status: 'loading', items: [] }
  }

  return {
    missingClass,
    retry: query.isError ? query.refetch : null,
    newAssignments: classList(query.data?.newAssigments),
    deadlines: classList(query.data?.deadlines),
    notifications: notifications(),
    unreadMessages: query.data === undefined ? pending : getInbox(query.data?.unreadMessages),
  }
}
