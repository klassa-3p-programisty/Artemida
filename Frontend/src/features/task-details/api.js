import { env } from '../../shared/api/env'

const failure = {
  401: 'Please sign in again.',
  403: 'You do not have permission to access this resource.',
  404: 'This resource could not be found.'
}

async function request(path, signal) {
  const response = await fetch(env.API_URL + path, { signal, credentials: 'include' })
  if (!response.ok) throw Error(failure[response.status] || 'Service unavailable. Please try again.')
  return response
}

export async function fetchTask(id, signal) {
  const response = await request('/tasks/' + id, signal)
  const result = await response.json().catch(() => null)
  const t = result?.data
  if (result?.success && t === null) return null
  if (result?.success !== true || !t || String(t.id) !== id ||
      typeof t.title !== 'string' || typeof t.status !== 'string' ||
      !Number.isInteger(t.subjectId) || (t.subjectName != null && typeof t.subjectName !== 'string') ||
      (t.description != null && typeof t.description !== 'string') ||
      typeof t.deadline !== 'string' || !Number.isFinite(Date.parse(t.deadline)) ||
      !Array.isArray(t.attachments) || t.attachments.some(f => !f ||
        typeof f.fileName !== 'string' || typeof f.id !== 'string' || !/^[\w-]+$/.test(f.id))) {
    throw Error('Invalid task response.')
  }
  return t
}

export async function downloadFile(file, signal) {
  const response = await request('/files/' + encodeURIComponent(file.id) + '/download', signal)
  if (/text\/html|application\/json/i.test(response.headers.get('content-type') || '')) {
    throw Error('Download unavailable.')
  }
  const blob = await response.blob()
  if (signal.aborted) return
  const element = document.createElement('a')
  element.href = URL.createObjectURL(blob)
  element.download = file.fileName
  element.click()
  setTimeout(() => URL.revokeObjectURL(element.href), 30000)
}
