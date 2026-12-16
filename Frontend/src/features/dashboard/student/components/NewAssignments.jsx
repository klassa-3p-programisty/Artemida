import { messages } from '../../../../i18n'
import '../../shared/styles/DashboardList.css'

// Keep this section independent so other dashboard sections can stay visible.
export function NewAssignments({ status, assignments = [] }) {
  const labels = messages.dashboard.newAssignments
  let content

  // An empty list is meaningful only after the request has finished.
  if (status === 'loading') {
    content = <p role="status">{labels.loading}</p>
  } else if (status === 'error') {
    content = <p role="alert">{labels.error}</p>
  } else if (assignments.length === 0) {
    content = <p>{labels.empty}</p>
  } else {
    // Preserve the order supplied by the data source, newest first.
    content = (
      <ul>
        {assignments.map((assignment) => (
          <li key={assignment.id}>
            <strong>{assignment.title}</strong>
            <p>{assignment.subjectName}</p>
            {assignment.description && <p>{assignment.description}</p>}
          </li>
        ))}
      </ul>
    )
  }

  // Keep the heading visible during loading, empty and error states.
  return (
    <section className="dashboard-list" aria-labelledby="new-assignments-title">
      <h2 id="new-assignments-title">{messages.dashboard.studentMenu.newAssignments}</h2>
      {content}
    </section>
  )
}
