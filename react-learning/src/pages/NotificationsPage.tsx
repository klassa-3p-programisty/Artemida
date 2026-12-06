import NotificationItem from "../components/NotificationItem";

import { useNotifications } from "../hooks/useNotifications";

import "./NotificationsPage.css";

function NotificationsPage() {

    const {
        notifications,
        unreadCount,
        isLoading,
        isUpdating,
        error,
        updateError,
        markAsRead,
        markAllAsRead
    } = useNotifications();

    if (isLoading) {

        return (
            <main className="notifications-page">

                <h1>Notifications</h1>

                <p className="notification-loading">
                    Loading notifications...
                </p>

            </main>
        );
    }

    if (error) {

        return (
            <main className="notifications-page">

                <h1>Notifications</h1>

                <p
                    className="notification-error"
                    role="alert"
                >
                    {error}
                </p>

            </main>
        );
    }

    return (

        <main className="notifications-page">

            <h1>Notifications</h1>

            <div className="notifications-header">

                <p>
                    {unreadCount} unread notifications
                </p>

                <button
                    className="mark-all-button"
                    onClick={markAllAsRead}
                    disabled={
                        unreadCount === 0 || isUpdating
                    }
                >
                    Mark all as read
                </button>

            </div>

            {isUpdating && (
                <p role="status">
                    Updating notifications...
                </p>
            )}

            {updateError && (
                <p
                    className="notification-error"
                    role="alert"
                >
                    {updateError}
                </p>
            )}

            <div className="notifications-list">

                {notifications.length === 0 && (
                    <p className="notification-empty">
                        No notifications
                    </p>
                )}

                {notifications.map(notification => (

                    <NotificationItem
                        key={notification.id}
                        notification={notification}
                        onRead={markAsRead}
                        disabled={isUpdating}
                    />

                ))}

            </div>

        </main>

    );
}

export default NotificationsPage;