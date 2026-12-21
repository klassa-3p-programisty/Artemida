// Optional capability contract. An absent or non-boolean flag never grants access.
export function allowedActions(task) {
  const grants = task.permissions
  const actions = []
  if (grants?.canSubmit === true) actions.push(['submit', 'Submit task'])
  if (grants?.canViewSubmission === true) actions.push(['submission', 'View submission'])
  if (grants?.canReview === true) actions.push(['review', 'Review submission'])
  return actions
}
