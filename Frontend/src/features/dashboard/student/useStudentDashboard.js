import { useQuery } from '@tanstack/react-query'
import { getDashboard, getUnreadNotifications } from '../api/getDashboard'

// Share a single request between the sidebar badges and the student overview.
async function fetchStudentLists({ signal }) {
  const data = await getDashboard({ signal })
  if (data === null) return null

  const lists = {
    newAssignments: data.newAssigments,
    deadlines: data.deadlines,
    notifications: data.unreadNotification,
  }

  if (!Object.values(lists).every(Array.isArray)) {
    throw new Error('Invalid student dashboard response')
  }

  // The current dashboard endpoint does not include chat data.
  if (Array.isArray(data.unreadMessages)) lists.unreadMessages = data.unreadMessages
  return lists
}

export function useStudentDashboard(userId, enabled) {
  const query = useQuery({
    queryKey: ['dashboard', 'student', userId],
    queryFn: fetchStudentLists,
    enabled,
    retry: false,
  })

  const missingClass = query.data === null
  const personal = useQuery({
    queryKey: ['dashboard', 'notifications', userId],
    queryFn: getUnreadNotifications,
    enabled: enabled && missingClass,
    retry: false,
  })

  // Keep unavailable chat data distinct from an empty inbox.
  function list(key) {
    const usePersonal = missingClass && key === 'notifications'
    const items = usePersonal ? personal.data : query.data?.[key]
    if (items) return { status: 'ready', items }
    if (key === 'unreadMessages') return { status: 'unavailable', items: [] }
    if (missingClass && !usePersonal) return { status: 'unavailable', items: [] }
    const failed = usePersonal ? personal.isError : query.isError
    return { status: failed ? 'error' : 'loading', items: [] }
  }

  return {
    missingClass,
    retry: query.isError ? query.refetch : personal.isError ? personal.refetch : null,
    newAssignments: list('newAssignments'),
    notifications: list('notifications'),
    unreadMessages: list('unreadMessages'),
    deadlines: list('deadlines'),
  }
}
