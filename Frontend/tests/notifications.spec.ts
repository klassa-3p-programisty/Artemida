import { test, expect, type Page } from '@playwright/test'

const rows = () => ['NEW_ASSIGNMENT', 'NEW_MESSAGE', 'PASSWORD_RECOVERY'].map((type, i) => ({
  id: i + 1, title: ['New project', 'Team chat', 'Reset requested'][i],
  content: 'Notification ' + (i + 1), type, createdAt: new Date().toISOString(),
  isRead: false, link: i ? 'https://example.org/' : '/assignments/42'
}))

async function mock(page: Page, mode = 'ok') {
  const data = rows()
  await page.route('**/api/auth/me', route => route.fulfill({
    json: { success: true, data: { id: 8, role: 'STUDENT', mustChangePassword: false } }
  }))
  await page.route(url => url.pathname === '/api/notifications' || url.pathname.startsWith('/api/notifications/'), async route => {
    const path = new URL(route.request().url()).pathname
    if (route.request().method() === 'GET') {
      return route.fulfill({json: {success:true, data: mode === 'empty' ? [] : data}})
    }
    if (route.request().method() !== 'PATCH' || mode === 'fail') return route.fulfill({status:500})
    if (path === '/api/notifications/read-all') {
      if (mode === 'fallback') return route.fulfill({status:404})
      data.forEach(n => { n.isRead = true })
    } else {
      const row = data.find(n => path === '/api/notifications/' + n.id + '/read')
      if (!row) return route.fulfill({status:404})
      row.isRead = true
    }
    return route.fulfill({json:{success:true, data:null}})
  })
}

test('loads, shows details and restricts links', async ({page}) => {
  await mock(page)
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  await page.route('**/api/notifications', async route => { await gate; await route.fallback() })
  await page.goto('/notifications')
  try { await expect(page.getByTestId('notifications-loading')).toBeVisible() }
  finally { release() }
  await expect(page.locator('article a')).toHaveAttribute('href','/assignments/42')
  await page.getByTestId('notification-2').click()
  await expect(page.locator('article h3')).toHaveText('Team chat')
  await expect(page.locator('article a')).toHaveCount(0)
})

test('read status and navigation count persist after refresh', async ({page}) => {
  await mock(page)
  await page.goto('/notifications')
  await page.getByRole('button',{name:'Mark as read',exact:true}).click()
  const badge = page.getByTestId('navigation-unread-count')
  await expect(badge).toHaveText('2')
  await page.reload()
  await expect(page.getByTestId('notification-1')).toHaveClass(/\bread\b/)
  await expect(badge).toHaveText('2')
})

for (const mode of ['ok','fallback']) {
  test('read all persists after refresh - ' + mode, async ({page}) => {
    await mock(page,mode)
    await page.goto('/notifications')
    await page.getByRole('button',{name:'Mark all as read'}).click()
    await expect(page.getByTestId('unread-count')).toHaveText('0 unread notifications')
    await page.reload()
    await expect(page.getByTestId('unread-count')).toHaveText('0 unread notifications')
    await expect(page.getByTestId('navigation-unread-count')).toHaveCount(0)
  })
}

test('failed save keeps count', async ({page}) => {
  await mock(page,'fail')
  await page.goto('/notifications')
  await page.getByRole('button',{name:'Mark as read',exact:true}).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByTestId('navigation-unread-count')).toHaveText('3')
})

test('empty inbox', async ({page}) => {
  await mock(page,'empty')
  await page.goto('/notifications')
  await expect(page.getByTestId('notifications-empty')).toBeVisible()
})

test('retry on mobile', async ({page}) => {
  await page.setViewportSize({width:375,height:812})
  await mock(page)
  await page.route('**/api/notifications', route => route.fulfill({status:500}))
  await page.goto('/notifications')
  await expect(page.getByTestId('notifications-error')).toBeVisible()
  await page.unroute('**/api/notifications')
  await page.getByRole('button',{name:'Try again'}).click()
  await page.getByTestId('notification-3').click()
  await expect(page.locator('article h3')).toHaveText('Reset requested')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
