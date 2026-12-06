import { test, expect } from "@playwright/test";

import type {
    Page,
    Route
} from "@playwright/test";

function createNotifications() {

    return [
        {
            id: 1,
            userId: 5,
            type: "NEW_ASSIGNMENT",
            title: "Learn React Props",
            content: "A new React assignment is available.",
            isRead: false,
            readAt: null as string | null,
            createdAt: "2026-12-06T15:00:00Z",
            updatedAt: "2026-12-06T15:00:00Z",
            deletedAt: null,
            link: null
        },
        {
            id: 2,
            userId: 5,
            type: "NEW_MESSAGE",
            title: "New message",
            content: "You received a new message.",
            isRead: false,
            readAt: null as string | null,
            createdAt: "2026-12-06T14:00:00Z",
            updatedAt: "2026-12-06T14:00:00Z",
            deletedAt: null,
            link: null
        }
    ];
}

type MockNotification =
    ReturnType<typeof createNotifications>[number];

const headers = {
    "Access-Control-Allow-Origin":
        "http://localhost:5173",

    "Access-Control-Allow-Credentials":
        "true",

    "Access-Control-Allow-Methods":
        "GET, PATCH, OPTIONS",

    "Access-Control-Allow-Headers":
        "Content-Type, Authorization"
};

async function respond(
    route: Route,
    data: unknown,
    status = 200
) {

    await route.fulfill({
        status,
        headers,
        json: {
            success: status < 400,
            data
        }
    });
}

async function mockNotifications(
    page: Page,
    notifications: MockNotification[],
    options: {
        failGet?: boolean;
        failPatch?: boolean;
        loadingGate?: Promise<void>;
    } = {}
) {

    await page.route(
        /^http:\/\/localhost:3000\/notifications(?:\/.*)?$/,
        async route => {

            const method = route.request().method();

            const path = new URL(
                route.request().url()
            ).pathname;

            if (method === "OPTIONS") {

                await route.fulfill({
                    status: 204,
                    headers
                });

                return;
            }

            // GET /notifications

            if (
                method === "GET" &&
                path === "/notifications"
            ) {

                if (options.loadingGate) {
                    await options.loadingGate;
                }

                if (options.failGet) {
                    await respond(route, null, 500);
                    return;
                }

                await respond(route, notifications);
                return;
            }

            if (
                method === "PATCH" &&
                options.failPatch
            ) {
                await respond(route, null, 500);
                return;
            }

            // PATCH /notifications/read-all

            if (
                method === "PATCH" &&
                path === "/notifications/read-all"
            ) {

                notifications.forEach(notification => {
                    notification.isRead = true;
                    notification.readAt =
                        new Date().toISOString();
                });

                await respond(route, null);
                return;
            }

            // PATCH /notifications/:id/read

            const match = path.match(
                /^\/notifications\/(\d+)\/read$/
            );

            if (method === "PATCH" && match) {

                const id = Number(match[1]);

                const notification = notifications.find(
                    item => item.id === id
                );

                if (!notification) {
                    await respond(route, null, 404);
                    return;
                }

                notification.isRead = true;
                notification.readAt =
                    new Date().toISOString();

                await respond(route, notification);
                return;
            }

            await respond(route, null, 404);
        }
    );
}

// TEST 1 — Loading

test("displays loading state", async ({ page }) => {

    let release!: () => void;

    const loadingGate = new Promise<void>(
        resolve => {
            release = resolve;
        }
    );

    await mockNotifications(
        page,
        createNotifications(),
        { loadingGate }
    );

    try {

        await page.goto("/notifications");

        await expect(
            page.getByTestId("notifications-loading")
        ).toBeVisible();

    } finally {

        release();

    }

    await expect(
        page.getByTestId("notification-1")
    ).toBeVisible();

});

// TEST 2 — Empty

test("displays empty state", async ({ page }) => {

    await mockNotifications(page, []);

    await page.goto("/notifications");

    await expect(
        page.getByTestId("notifications-empty")
    ).toBeVisible();

    await expect(
        page.getByText("No notifications", {
            exact: true
        })
    ).toBeVisible();

});

// TEST 3 — Error and retry

test("displays error and retries request", async ({ page }) => {

    const options = {
        failGet: true
    };

    await mockNotifications(
        page,
        createNotifications(),
        options
    );

    await page.goto("/notifications");

    await expect(
        page.getByTestId("notifications-error")
    ).toBeVisible();

    options.failGet = false;

    await page.getByRole("button", {
        name: "Try again"
    }).click();

    await expect(
        page.getByTestId("notification-1")
    ).toBeVisible();

    await expect(
        page.getByTestId("notifications-error")
    ).toHaveCount(0);

});

// TEST 4 — Read after refresh

test("read status persists after refresh", async ({ page }) => {

    await mockNotifications(
        page,
        createNotifications()
    );

    await page.goto("/notifications");

    const notification = page.getByTestId(
        "notification-1"
    );

    await expect(notification).toHaveClass(
        /\bunread\b/
    );

    const responsePromise = page.waitForResponse(
        response =>
            response.url().endsWith(
                "/notifications/1/read"
            ) &&
            response.request().method() === "PATCH"
    );

    await notification.getByRole("button", {
        name: "Mark as read",
        exact: true
    }).click();

    const response = await responsePromise;

    expect(response.ok()).toBeTruthy();

    await expect(notification).toHaveClass(
        /\bread\b/
    );

    await expect(
        page.getByTestId("navigation-unread-count")
    ).toHaveText("1");

    await page.reload();

    await expect(
        page.getByTestId("notification-1")
    ).toHaveClass(/\bread\b/);

    await expect(
        page.getByTestId("unread-count")
    ).toHaveText("1 unread notifications");

    await expect(
        page.getByTestId("navigation-unread-count")
    ).toHaveText("1");

});

// TEST 5 — Read all after refresh

test("read-all persists after refresh", async ({ page }) => {

    await mockNotifications(
        page,
        createNotifications()
    );

    await page.goto("/notifications");

    await expect(
        page.getByTestId("unread-count")
    ).toHaveText("2 unread notifications");

    await page.getByRole("button", {
        name: "Mark all as read"
    }).click();

    await expect(
        page.getByTestId("unread-count")
    ).toHaveText("0 unread notifications");

    await page.reload();

    await expect(
        page.getByTestId("unread-count")
    ).toHaveText("0 unread notifications");

    await expect(
        page.getByTestId("notification-1")
    ).toHaveClass(/\bread\b/);

    await expect(
        page.getByTestId("notification-2")
    ).toHaveClass(/\bread\b/);

    await expect(
        page.getByTestId("navigation-unread-count")
    ).toHaveCount(0);

});

// TEST 6 — PATCH error

test("failed PATCH keeps notification unread", async ({ page }) => {

    await mockNotifications(
        page,
        createNotifications(),
        { failPatch: true }
    );

    await page.goto("/notifications");

    await page.getByTestId("notification-1")
        .getByRole("button", {
            name: "Mark as read",
            exact: true
        })
        .click();

    await expect(
        page.getByRole("alert")
    ).toBeVisible();

    await expect(
        page.getByTestId("notification-1")
    ).toHaveClass(/\bunread\b/);

    await expect(
        page.getByTestId("navigation-unread-count")
    ).toHaveText("2");

});