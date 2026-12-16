import { useQuery } from '@tanstack/react-query'
import { getDashboard, getUnreadNotifications } from '../api/getDashboard'
import { getStudentLists } from '../shared/dashboardLists'

// Share a single request between the sidebar badges and the student overview.
async function fetchStudentLists({ signal }) {
  const data = await getDashboard({ signal })
  if (data !== null && (typeof data !== 'object' || Array.isArray(data))) {
    throw new Error('Invalid student dashboard response')
  }
  return data
}

export function useStudentDashboard(userId, enabled) {
  const query = useQuery({
    queryKey: ['dashboard', 'student', userId],
    queryFn: fetchStudentLists,
    enabled,
    retry: false,
  })

  // A student without a class receives null instead of the usual dashboard lists.
  const needsNotifications = query.data !== undefined && !Array.isArray(query.data?.unreadNotification)
  const personal = useQuery({
    queryKey: ['dashboard', 'notifications', userId],
    queryFn: getUnreadNotifications,
    enabled: enabled && needsNotifications,
    retry: false,
  })

  return getStudentLists(query, personal)
}
