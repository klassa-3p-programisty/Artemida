import type { Notification } from "../types/notification";
import "./NotificationItem.css";

interface NotificationItemProps {
    notification: Notification;
    onRead: (id: number) => void;
}

function NotificationItem({
    notification,
    onRead
}: NotificationItemProps) {
    return (
        <button
            type="button"
            className={`notification-item ${
                notification.isRead ? "read" : "unread"
            }`}
            onClick={() => onRead(notification.id)}
        >
            <div className="notification-icon">
                🔔
            </div>

            <div className="notification-content">
                <h3>{notification.title}</h3>

                <p>{notification.description}</p>

                <span className="notification-time">
                    {notification.time}
                </span>
            </div>

            {!notification.isRead && (
                <div className="notification-dot"></div>
            )}
        </button>
    );
}

export default NotificationItem;