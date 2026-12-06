import { Link } from "react-router-dom";

import type {
    Notification,
    NotificationType
} from "../types/notification";

import {
    getAllowedNotificationLink
} from "../utils/notificationLinks";

import "./NotificationItem.css";

interface NotificationItemProps {
    notification: Notification;

    onRead: (id: number) => void;

    disabled?: boolean;
}

const notificationConfig: Record<
    NotificationType,
    {
        label: string;
        icon: string;
        linkLabel: string;
    }
> = {
    task: {
        label: "New task",
        icon: "📋",
        linkLabel: "Open task"
    },

    review: {
        label: "Review",
        icon: "✅",
        linkLabel: "View review"
    },

    chat: {
        label: "Chat",
        icon: "💬",
        linkLabel: "Open chat"
    },

    deadline: {
        label: "Deadline",
        icon: "⏰",
        linkLabel: "Open task"
    },

    note: {
        label: "Note",
        icon: "📝",
        linkLabel: "Open note"
    },

    admin: {
        label: "Administration",
        icon: "🛡️",
        linkLabel: "View details"
    }
};

function NotificationItem({
    notification,
    onRead,
    disabled = false
}: NotificationItemProps) {

    const config =
        notificationConfig[notification.type];

    const allowedLink =
        getAllowedNotificationLink(
            notification.type,
            notification.link
        );

    return (
        <article
            className={`notification-item
                notification-${notification.type}
                ${notification.isRead
                    ? "read"
                    : "unread"
                }`}
        >

            <div className="notification-main">

                <span
                    className="notification-icon"
                    aria-hidden="true"
                >
                    {config.icon}
                </span>

                <div className="notification-content">

                    <span className="notification-type">
                        {config.label}
                    </span>

                    <h3 className="notification-title">
                        {notification.title}
                    </h3>

                    <p className="notification-text">
                        {notification.text}
                    </p>

                    <time className="notification-date">
                        {notification.date}
                    </time>

                </div>

                <span className="notification-status">
                    {notification.isRead
                        ? "Read"
                        : "Unread"}
                </span>

            </div>

            <div className="notification-actions">

                {allowedLink && (

                    <Link
                        to={allowedLink}
                        className="notification-link"
                    >
                        {config.linkLabel} ↗
                    </Link>

                )}

                {!notification.isRead && (

                    <button
                        type="button"
                        className="notification-read-button"
                        disabled={disabled}
                        onClick={() =>
                            onRead(notification.id)
                        }
                    >
                        Mark as read
                    </button>

                )}

            </div>

        </article>
    );
}

export default NotificationItem;