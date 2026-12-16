import { useOutletContext } from 'react-router'
import { StudentDashboard } from './StudentDashboard'

// The layout also uses these lists to display navigation counts.
export function StudentDashboardContainer({ firstName }) {
  const { lists } = useOutletContext()
  return <StudentDashboard firstName={firstName} {...lists} />
}
