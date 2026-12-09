import { useEffect, useState } from 'react'
import { TeacherDashboard } from './TeacherDashboard'
import { getDashboard } from '../../api/getDashboard'


// Keep the loading state distinct from a successfully loaded empty queue.
const initialState = {
  status: 'loading',
  submissions: [],
  notifications: [],
}

export function TeacherDashboardContainer() {
  const [dashboard, setDashboard] = useState(initialState)

  useEffect(() => {
    const controller = new AbortController()

    // Load pending submission versions and unread notifications for this teacher.
    async function loadDashboard() {
      try {
        const data = await getDashboard({ signal: controller.signal })

        if (
          !Array.isArray(data?.waitingSubmissions) ||
          !Array.isArray(data?.unreadNotification)
        ) {
          throw new Error('Invalid teacher dashboard response')
        }

        if (!controller.signal.aborted) {
          setDashboard({
            status: 'ready',
            submissions: data.waitingSubmissions,
            notifications: data.unreadNotification,
          })
        }
      } catch {
        // Only update the cards while this dashboard is still mounted.
        if (!controller.signal.aborted) {
          setDashboard({ ...initialState, status: 'error' })
        }
      }
    }

    loadDashboard()
    return () => controller.abort()
  }, [])

  // The dashboard endpoint provides no inbox data for the teacher.
  return (
    <TeacherDashboard
      submissions={{ status: dashboard.status, items: dashboard.submissions }}
      unreadMessages={{ status: 'unavailable', items: [] }}
      notifications={{ status: dashboard.status, items: dashboard.notifications }}
    />
  )
}