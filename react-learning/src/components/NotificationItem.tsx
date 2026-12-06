import type {
    Notification,
    NotificationType
} from "../types/notification";

import "./NotificationItem.css";

interface NotificationItemProps {
    notification: Notification;
    onRead: (id: number) => void;
    disabled?: boolean;
}
const notificationConfig: Record<
    NotificationType,
    { label: string; icon: string }
> = {
    task: {
        label: "New task",
        icon: "📋"
    },
    review: {
        label: "Review",
        icon: "✅"
    },
    chat: {
        label: "Chat",
        icon: "💬"
    },
    deadline: {
        label: "Deadline",
        icon: "⏰"
    },
    note: {
        label: "Note",
        icon: "📝"
    },
    admin: {
        label: "Administration",
        icon: "🛡️"
    }
};

function NotificationItem({
    notification,
    onRead,
    disabled = false
}: NotificationItemProps) {

    const config = notificationConfig[notification.type];

    return (
        <button
    type="button"
    className={`notification-item
        notification-${notification.type}
        ${notification.isRead ? "read" : "unread"}`}
    onClick={() => onRead(notification.id)}
    disabled={disabled || notification.isRead}
>

            <span className="notification-icon" aria-hidden="true">
                {config.icon}
            </span>

            <span className="notification-content">

                <strong className="notification-title">
                    {config.label}
                </strong>

                <span className="notification-text">
                    {notification.text}
                </span>

                <time className="notification-date">
                    {notification.date}
                </time>

            </span>

            <span className="notification-status">
                {notification.isRead ? "Read" : "Unread"}
            </span>

        </button>
    );
}

export default NotificationItem;