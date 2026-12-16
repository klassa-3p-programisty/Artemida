import test from 'node:test'
import assert from 'node:assert/strict'
import { getInbox, getStudentLists } from './dashboardLists.js'

// Reproduce QA report 002: GET /dashboard succeeds and GET /notifications fails.
test('a failed notification request only retries notifications for a student without a class', () => {
  let calls = 0
  const personal = { isError: true, refetch: () => { calls++ } }
  const state = getStudentLists({ data: null }, personal)
  assert.equal(state.missingClass, true)
  assert.equal(state.retry, null)
  assert.equal(state.notifications.status, 'error')
  assert.equal(state.unreadMessages.status, 'unavailable')
  state.notifications.retry()
  assert.equal(calls, 1)
  assert.equal(getStudentLists({ data: null }, { data: [] }).notifications.status, 'ready')
})

test('a missing notification list does not discard tasks or deadlines', () => {
  const tasks = [{ id: 1 }]
  const data = { newAssigments: tasks, deadlines: tasks }
  const state = getStudentLists({ data }, { isError: true })
  assert.equal(state.retry, null)
  assert.deepEqual(state.newAssignments.items, tasks)
  assert.deepEqual(state.deadlines.items, tasks)
  assert.equal(state.notifications.status, 'error')
})

test('dashboard notifications take precedence over a previous personal request failure', () => {
  const data = { newAssigments: [], deadlines: [], unreadNotification: [] }
  const state = getStudentLists({ data }, { isError: true })
  assert.deepEqual(state.notifications, { status: 'ready', items: [] })
  assert.equal(state.retry, null)
})

test('a dashboard failure retains the dashboard retry action', () => {
  const query = { isError: true, refetch: () => {} }
  assert.equal(getStudentLists(query, {}).retry, query.refetch)
})

test('missing, malformed, empty and populated inboxes are distinct', () => {
  assert.equal(getInbox(undefined).status, 'unavailable')
  assert.equal(getInbox({}).status, 'error')
  assert.deepEqual(getInbox([]), { status: 'ready', items: [] })
  const messages = [{ id: 2, senderName: 'Alex', preview: 'Hello' }]
  assert.deepEqual(getInbox(messages), { status: 'ready', items: messages })
})
