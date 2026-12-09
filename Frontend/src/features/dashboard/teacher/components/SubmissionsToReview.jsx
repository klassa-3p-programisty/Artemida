import { messages } from '../../../../i18n'
import '../../shared/styles/DashboardList.css'

// Each item represents one student's submission for review.
export function SubmissionsToReview({ status, items = [] }) {
  const labels = messages.dashboard.submissionsToReview
  let content

  // Show an empty queue only after loading has finished.
  if (status === 'loading') {
    content = <p role="status">{labels.loading}</p>
  } else if (status === 'error') {
    content = <p role="alert">{labels.error}</p>
  } else if (items.length === 0) {
    content = <p>{labels.empty}</p>
  } else {
    // Each row represents a submitted version and keeps its own version ID.
    content = (
      <ul>
        {items.map((submission) => (
          <li key={submission.id}>
            <strong>{submission.title}</strong>
            <p>
              {[submission.subjectName, submission.className, submission.groupName]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <section className="dashboard-list" aria-labelledby="submissions-to-review-title">
      <h2 id="submissions-to-review-title">{labels.title}</h2>
      {content}
    </section>
  )
}