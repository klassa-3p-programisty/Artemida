// Use Warsaw calendar dates so daylight saving changes do not shift the week boundary.
const schoolDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Warsaw',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

// Count remaining deadlines through Sunday, excluding Monday at midnight.
export function countDueThisWeek(assignments, now = new Date()) {
  const today = new Date(schoolDate.format(now))
  const daysUntilMonday = 8 - (today.getUTCDay() || 7)
  today.setUTCDate(today.getUTCDate() + daysUntilMonday)
  const nextMonday = today.toISOString().slice(0, 10)

  return assignments.filter(({ deadline }) => {
    const time = Date.parse(deadline)
    return time >= now.getTime() && schoolDate.format(time) < nextMonday
  }).length
}
