import { useEffect, useState } from 'react'
import { StudentDashboard } from './StudentDashboard'
import { getDashboard } from '../../api/getDashboard'


// Keep all three cards empty while the first dashboard request is loading.
const initialLists = {
  status: 'loading',
  newAssignments: [],
  deadlines: [],
  notifications: [],
}

// Load the dashboard for the signed-in student.
export function StudentDashboardContainer({ firstName }) {
  const [lists, setLists] = useState(initialLists)

  useEffect(() => {
    const controller = new AbortController()

    async function loadDashboard() {
      try {
        const data = await getDashboard({ signal: controller.signal })

        // The backend uses "newAssigments" and "unreadNotification" in its response.
        if (
          !Array.isArray(data?.newAssigments) ||
          !Array.isArray(data?.deadlines) ||
          !Array.isArray(data?.unreadNotification)
        ) {
          throw new Error('Invalid student dashboard response')
        }

        if (!controller.signal.aborted) {
          setLists({
            status: 'ready',
            newAssignments: data.newAssigments,
            deadlines: data.deadlines,
            notifications: data.unreadNotification,
          })
        }
      } catch {
        // Ignore cancellations when the user leaves the dashboard.
        if (!controller.signal.aborted) {
          setLists({ ...initialLists, status: 'error' })
        }
      }
    }

    loadDashboard()
    return () => controller.abort()
  }, [])

  // Pass the API lists to the existing student dashboard cards.
  return (
    <StudentDashboard
      firstName={firstName}
      newAssignments={{ status: lists.status, items: lists.newAssignments }}
      deadlines={{ status: lists.status, items: lists.deadlines }}
      unreadMessages={{ status: 'unavailable', items: [] }}
      notifications={{ status: lists.status, items: lists.notifications }}
    />
  )
}