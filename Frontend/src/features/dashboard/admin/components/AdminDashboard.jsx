import { useSearchParams } from 'react-router'
import { messages } from '../../../../i18n'
import { DashboardNotifications } from '../../shared/components/DashboardNotifications'
import '../../shared/styles/DashboardList.css'

// Show each pending request as a separate entry in the admin queue.
function RecoveryRequests({ status, items = [] }) {
  const labels = messages.dashboard.recoveryRequests
  let content

  // Show an empty queue only after loading has finished.
  if (status === 'loading') {
    content = <p role="status">{labels.loading}</p>
  } else if (status === 'error') {
    content = <p role="alert">{labels.error}</p>
  } else if (items.length === 0) {
    content = <p>{labels.empty}</p>
  } else {
    content = (
      <ul>
        {items.map((request) => (
          <li key={request.id}>{request.userName}</li>
        ))}
      </ul>
    )
  }

  return (
    <section className="dashboard-list" aria-labelledby="recovery-requests-title">
      <h2 id="recovery-requests-title">{labels.title}</h2>
      {content}
    </section>
  )
}

// Each card receives its own status so either one can load independently.
export function AdminDashboard({ recoveryRequests, notifications }) {
  const [params] = useSearchParams()
  const view = params.get('view')
  const overview = !["recoveryRequests","adminNotifications"].includes(view)
  return (
    <main className="admin-dashboard">
      <h1>{messages.dashboard.adminTitle}</h1>

      <div className="dashboard-sections">
        {(overview || view === 'recoveryRequests') && (
          <RecoveryRequests
            status={recoveryRequests.status}
            items={recoveryRequests.items}
          />
        )}

        {(overview || view === 'adminNotifications') && (
          <DashboardNotifications
            status={notifications.status}
            notifications={notifications.items}
            labels={messages.dashboard.adminNotifications}
          />
        )}
      </div>
    </main>
  )
}
