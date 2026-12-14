import type {
    Notification,
    NotificationType,
    BackendNotification,
    BackendNotificationType,
    ApiResponse
} from "../types/notification";
import {
    getAllowedNotificationLink
} from "../utils/notificationLinks";
import { env } from "../../../shared/api/env";

const API_URL = env.API_URL;

const notificationTypeMap: Record<
    BackendNotificationType,
    NotificationType
> = {
    NEW_ASSIGNMENT: "task",
    GRADE_RECEIVED: "review",
    NEW_MESSAGE: "chat",
    DEADLINE_REMINDER: "deadline",
    ASSIGNMENT_NOTE: "note",
    ADMIN_MESSAGE: "admin",
    PASSWORD_RECOVERY: "admin"
};

function mapNotification(
    notification: BackendNotification
): Notification {

    const type =
        notificationTypeMap[notification.type];

    return {
        id: notification.id,

        type,

        title: notification.title,

        text: notification.content,

        date: new Date(
            notification.createdAt
        ).toLocaleString("pl-PL"),

        isRead: notification.isRead,

        link: getAllowedNotificationLink(
            type,
            notification.link
        )
    };
}

export async function getNotifications(
    signal?: AbortSignal
): Promise<Notification[]> {

    const response = await fetch(
        `${API_URL}/notifications`,
        {
            method: "GET",
            credentials: "include",
            signal
        }
    );

    if (response.status === 401) {
        throw new Error(
            "Please log in to view notifications."
        );
    }

    if (!response.ok) {
        throw new Error(
            `HTTP error: ${response.status}`
        );
    }

    const result: ApiResponse<BackendNotification[]> =
        await response.json();

    if (!result.success || !Array.isArray(result.data)) {
        throw new Error(
            "Invalid notifications response."
        );
    }

    return result.data.map(mapNotification);
}
async function patchNotification(
    path: string
): Promise<void> {

    const response = await fetch(
        `${API_URL}${path}`,
        {
            method: "PATCH",
            credentials: "include"
        }
    );

    if (response.status === 401) {
        throw new Error(
            "Please log in to continue."
        );
    }

    if (response.status === 404) {
        throw new Error(
            "Notification or API endpoint not found."
        );
    }

    if (!response.ok) {
        throw new Error(
            `HTTP error: ${response.status}`
        );
    }
}

export async function markNotificationAsRead(
    id: number
): Promise<void> {

    await patchNotification(
        `/notifications/${id}/read`
    );
}

export async function markAllNotificationsAsRead():
    Promise<void> {

    await patchNotification(
        "/notifications/read-all"
    );
}