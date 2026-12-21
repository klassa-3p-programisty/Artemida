import { Link } from 'react-router'
import { allowedActions } from './permissions'

export default function TaskActions({ task }) {
  const actions = allowedActions(task)
  if (!actions.length) return null
  return <nav aria-label="Task actions">
    <hr />
    {actions.map(([key, label]) => {
      const path = task.links?.[key]
      const scope = key === 'review' ? 'review' : 'submission'
      const valid = typeof path === 'string' && (
        path === '/tasks/' + task.id + '/' + scope ||
        (scope === 'review' ? /^\/submissions\/[1-9]\d*\/review$/ : /^\/submissions\/[1-9]\d*$/).test(path)
      )
      return valid ? <Link key={key} className="td-action" to={path}>{label}</Link>
        : <button key={key} type="button" className="td-action" disabled>{label} (unavailable)</button>
    })}
  </nav>
}
