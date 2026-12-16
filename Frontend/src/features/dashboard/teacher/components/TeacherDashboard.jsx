import { useSearchParams } from 'react-router'
import { messages } from '../../../../i18n'
import { SubmissionsToReview } from './SubmissionsToReview'
import { UnreadMessages } from '../../shared/components/UnreadMessages'
import { DashboardNotifications } from '../../shared/components/DashboardNotifications'

// Keep each section independent so a failed request affects only its own card.
export function TeacherDashboard({ submissions, unreadMessages, notifications }) {
  const [params] = useSearchParams()
  const view = params.get('view')
  const overview = !["submissionsToReview","unreadMessages","notifications"].includes(view)
  return (
    <main className="teacher-dashboard">
      <h1>{messages.dashboard.teacherTitle}</h1>

      <div className="dashboard-sections">
        {(overview || view === 'submissionsToReview') && (
          <SubmissionsToReview
            status={submissions.status}
            items={submissions.items}
          />
        )}

        {/* These cards use the messages and notifications supplied for the teacher. */}
        {(overview || view === 'unreadMessages') && (
          <UnreadMessages
            status={unreadMessages.status}
            items={unreadMessages.items}
          />
        )}
        {(overview || view === 'notifications') && (
          <DashboardNotifications
            status={notifications.status}
            notifications={notifications.items}
          />
        )}
      </div>
    </main>
  )
}
