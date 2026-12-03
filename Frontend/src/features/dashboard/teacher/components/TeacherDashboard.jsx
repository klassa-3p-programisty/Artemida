import { messages } from '../../../../i18n'
import { SubmissionsToReview } from './SubmissionsToReview'
import { UnreadMessages } from '../../shared/components/UnreadMessages'
import { DashboardNotifications } from '../../shared/components/DashboardNotifications'
import '../../shared/styles/DashboardLayout.css'

// Keep each section independent so a failed request affects only its own card.
export function TeacherDashboard({ submissions, unreadMessages, notifications }) {
  return (
    <main className="teacher-dashboard">
      <h1>{messages.dashboard.teacherTitle}</h1>

      <div className="dashboard-sections">
        <SubmissionsToReview
          status={submissions.status}
          items={submissions.items}
        />

        {/* These cards use the messages and notifications supplied for the teacher. */}
        <UnreadMessages
          status={unreadMessages.status}
          items={unreadMessages.items}
        />
        <DashboardNotifications
          status={notifications.status}
          notifications={notifications.items}
        />
      </div>
    </main>
  )
}