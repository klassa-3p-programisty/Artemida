import { useEffect, useState } from 'react'
import { TeacherDashboard } from './TeacherDashboard'
import { getDashboard } from '../../api/getDashboard'
import { getInbox } from '../../shared/dashboardLists'


// Keep the loading state distinct from a successfully loaded empty queue.
const initialState = {
  submissions: { status: 'loading', items: [] },
  notifications: { status: 'loading', items: [] },
  unreadMessages: { status: 'loading', items: [] },
}

// Validate each section separately so one malformed list cannot hide the others.
function teacherList(items) {
  return Array.isArray(items) ? { status: 'ready', items } : { status: 'error', items: [] }
}

export function TeacherDashboardContainer() {
  const [dashboard, setDashboard] = useState(initialState)

  useEffect(() => {
    const controller = new AbortController()

    // Load pending submission versions and unread notifications for this teacher.
    async function loadDashboard() {
      try {
        const data = await getDashboard({ signal: controller.signal })

        if (!controller.signal.aborted) {
          setDashboard({
            submissions: teacherList(data?.waitingSubmissions),
            notifications: teacherList(data?.unreadNotification),
            unreadMessages: getInbox(data?.unreadMessages),
          })
        }
      } catch {
        // Only update the cards while this dashboard is still mounted.
        if (!controller.signal.aborted) {
          const failed = { status: 'error', items: [] }
          setDashboard({ submissions: failed, notifications: failed, unreadMessages: failed })
        }
      }
    }

    loadDashboard()
    return () => controller.abort()
  }, [])

  return <TeacherDashboard {...dashboard} />
}
