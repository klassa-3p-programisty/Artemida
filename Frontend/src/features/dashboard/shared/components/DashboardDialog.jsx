import { useId, useRef } from 'react'
import { messages } from '../../../../i18n'

// Show details locally and let the browser manage Escape and focus restoration.
export function DashboardDialog({ title, trigger, children }) {
  const ref = useRef(null)
  const titleId = useId()

  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => ref.current.showModal()}>
        {trigger}
      </button>
      <dialog className="dashboard-dialog" ref={ref} aria-labelledby={titleId}>
        <h2 id={titleId}>{title}</h2>
        {children}
        <form method="dialog">
          <button type="submit">{messages.dashboard.close}</button>
        </form>
      </dialog>
    </>
  )
}
