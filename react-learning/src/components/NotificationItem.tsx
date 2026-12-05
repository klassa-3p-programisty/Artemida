import type { Notification } from "../types/notification";
import "./NotificationItem.css";

interface NotificationItemProps {
    notification: Notification;
}

function NotificationItem({
    notification
}: NotificationItemProps) {
    return (
        <div
            className={`notification-item ${
                notification.isRead ? "read" : "unread"
            }`}
        >
            <div className="notification-header">

                <h3>{notification.type}</h3>

                <span className="notification-status">
                    {notification.isRead ? "Read" : "Unread"}
                </span>

            </div>

            <p className="notification-text">
                {notification.text}
            </p>

            <time className="notification-date">
                {notification.date}
            </time>

        </div>
    );
}

export default NotificationItem;