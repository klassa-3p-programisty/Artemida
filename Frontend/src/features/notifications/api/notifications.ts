import { env } from '../../../shared/api/env'
import { getAllowedNotificationLink } from '../utils/notificationLinks'
import type { Notification, NotificationType } from '../types/notification'

const kinds = new Map<string, NotificationType>([
  ['NEW_ASSIGNMENT', 'task'], ['GRADE_RECEIVED', 'review'],
  ['NEW_MESSAGE', 'chat'], ['DEADLINE_REMINDER', 'deadline'],
  ['ASSIGNMENT_NOTE', 'note'], ['ADMIN_MESSAGE', 'admin'],
  ['PASSWORD_RECOVERY', 'admin']
])

function normalize(row: Record<string, unknown>): Notification {
  const { id, title, content, createdAt, isRead, link } = row
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1 ||
      typeof title !== 'string' || typeof content !== 'string' ||
      typeof createdAt !== 'string' || !Number.isFinite(Date.parse(createdAt)) ||
      typeof isRead !== 'boolean') throw Error('Invalid notification data.')
  const name = String(row.type)
  const type = kinds.get(name) ?? 'admin'
  return { id, title, text: content, type, isRead, date: createdAt,
    recovery: name === 'PASSWORD_RECOVERY',
    link: getAllowedNotificationLink(type, typeof link === 'string' ? link : null) }
}

const base = env.API_URL + '/notifications'
function check(response: Response) {
  if (response.status === 401) throw Error('Please sign in again.')
  if (!response.ok) throw Error('Request failed (HTTP ' + response.status + ').')
}

export async function getNotifications(signal?: AbortSignal): Promise<Notification[]> {
  const response = await fetch(base, { credentials: 'include', signal })
  check(response)
  const result = await response.json()
  if (!result.success || !Array.isArray(result.data)) throw Error('Invalid notification list.')
  return result.data.map(normalize)
}

async function patch(path: string) {
  const response = await fetch(base + path, { method: 'PATCH', credentials: 'include' })
  if (path === '/read-all' && [404, 405].includes(response.status)) return false
  check(response)
  const text = await response.text()
  if (text && JSON.parse(text)?.success === false) throw Error('Could not save read status.')
  return true
}

export async function saveReads(ids: number[], all: boolean) {
  if (all && await patch('/read-all')) return ids
  const saved = []
  for (const id of ids) {
    try {
      await patch('/' + id + '/read')
      saved.push(id)
    } catch (error) {
      if (!saved.length) throw error
      break
    }
  }
  return saved
}
