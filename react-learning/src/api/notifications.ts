import type {
    Notification,
    NotificationType,
    BackendNotification,
    BackendNotificationType,
    ApiResponse
} from "../types/notification";

const API_URL = "http://localhost:3000";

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
    return {
        id: notification.id,

        type: notificationTypeMap[notification.type],

        title: notification.title,

        text: notification.content,

        date: new Date(
            notification.createdAt
        ).toLocaleString("pl-PL"),

        isRead: notification.isRead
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