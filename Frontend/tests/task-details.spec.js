import { test, expect } from '@playwright/test'

const task = {
  id: 42, subjectId: 7, title: 'Build a responsive portfolio',
  description: 'Create a portfolio using CSS Grid.', status: 'PUBLISHED',
  deadline: '2027-01-15T17:00:00Z',
  attachments: [{ id:'doc-1', fileName:'Brief.pdf', fileSize:4096, fileType:'application/pdf' }]
}
const path = '/tasks/42'
const endpoint = '**/api/tasks/42'
const reply = (route,data) => route.fulfill({ json:{success:true, data} })

test.beforeEach(async ({page}) => {
  await page.route(url => url.pathname.startsWith('/api/'), route => route.fulfill({status:404}))
  await page.route('**/api/auth/me', route => reply(route, {
    id:5, role:'STUDENT', mustChangePassword:false, user:{id:5, role:'STUDENT'}
  }))
  await page.route(endpoint, route => reply(route, task))
})

test('loads all fields and downloads the named file', async ({page}) => {
  await page.route('**/api/files/doc-1/download', route =>
    route.fulfill({contentType:'application/pdf', body:'%PDF-1.4'}))
  await page.goto(path)
  for (const value of [task.title, task.description, 'Subject #7', 'published', '15 January 2027', 'Brief.pdf']) {
    await expect(page.getByText(value)).toBeVisible()
  }
  const download = page.waitForEvent('download')
  await page.getByRole('button',{name:/Brief/}).click()
  expect((await download).suggestedFilename()).toBe('Brief.pdf')
})

test('empty description and attachments, no implicit permissions', async ({page}) => {
  await page.route(endpoint, r => reply(r,{...task, description:null, attachments:[], permissions:{canReview:'true'}}))
  await page.goto(path)
  await expect(page.getByText('No attachments available.')).toBeVisible()
  await expect(page.getByText('No description provided.')).toBeVisible()
  await expect(page.locator('.td-action')).toHaveCount(0)
})

for (const [permission,key,label,target] of [
  ['canSubmit','submit','Submit task','/tasks/42/submission'],
  ['canViewSubmission','submission','View submission','/submissions/12'],
  ['canReview','review','Review submission','/submissions/12/review']
]) {
  test('only authorized link: ' + label, async ({page}) => {
    await page.route(endpoint,r=>reply(r,{...task,permissions:{[permission]:true},links:{[key]:target}}))
    await page.goto(path)
    await expect(page.getByRole('link',{name:label})).toHaveAttribute('href',target)
    await expect(page.locator('.td-action')).toHaveCount(1)
  })
}

test('disables unsafe targets', async ({page}) => {
  await page.route(endpoint, r=>reply(r,{...task, permissions:{canSubmit:true},links:{submit:'https://example.org'}}))
  await page.goto(path)
  await expect(page.getByRole('button',{name:/Submit task/})).toBeDisabled()
})

for (const [status,message] of [[401,'sign in'],[403,'permission'],[404,'not be found'],[500,'unavailable']]) {
  test('handles ' + status + ' and retries',async ({page})=>{
    const fail = route => route.fulfill({status})
    await page.route(endpoint,fail)
    await page.goto(path)
    await expect(page.getByRole('alert')).toContainText(message)
    await page.unroute(endpoint,fail)
    await page.getByText('Try again').click()
    await expect(page.getByText(task.title)).toBeVisible()
  })
}

test('loading and empty response',async ({page})=>{
  let release
  const gate = new Promise(resolve=>{release=resolve})
  await page.route(endpoint,async route=>{await gate; await reply(route,null)})
  await page.goto(path)
  try { await expect(page.getByRole('status')).toBeVisible() }
  finally { release() }
  await expect(page.getByText('No task details available.')).toBeVisible()
})

test('mobile layout and file error',async ({page})=>{
  await page.setViewportSize({width:360,height:800})
  await page.goto(path)
  await page.getByRole('button',{name:/Brief/}).click()
  await expect(page.getByRole('alert')).toContainText('not be found')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('invalid id',async ({page})=>{
  await page.goto('/tasks/0')
  await expect(page.getByRole('alert')).toContainText('Invalid task ID')
})

test('rejects mismatched task',async ({page})=>{
  await page.route(endpoint,r=>reply(r,{...task,id:41}))
  await page.goto(path)
  await expect(page.getByRole('alert')).toContainText('Invalid task response')
})

test('requires a session',async ({page})=>{
  await page.route('**/api/auth/me',r=>r.fulfill({status:401}))
  await page.goto(path)
  await expect(page).toHaveURL(/\/login$/)
})
