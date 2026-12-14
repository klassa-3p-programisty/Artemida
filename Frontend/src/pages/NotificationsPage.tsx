import NotificationItem from "../features/notifications/components/NotificationItem";

import { useNotifications } from "../features/notifications/hooks/useNotifications";

import "./NotificationsPage.css";

function NotificationsPage() {

    const {
        notifications,
        unreadCount,
        isLoading,
        isUpdating,
        error,
        updateError,
        reloadNotifications,
        markAsRead,
        markAllAsRead
    } = useNotifications();

    return (

        <main
            className="notifications-page"
            aria-busy={isLoading}
        >

            <h1>Notifications</h1>

            {/* Loading state */}

            {isLoading ? (

                <section
                    className="notifications-loading"
                    role="status"
                    data-testid="notifications-loading"
                >

                    <p>Loading notifications...</p>

                    {[1, 2, 3].map(item => (

                        <div
                            key={item}
                            className="notification-skeleton"
                            aria-hidden="true"
                        >

                            <div className="skeleton-icon" />

                            <div className="skeleton-content">

                                <div className="skeleton-title" />

                                <div className="skeleton-text" />

                                <div className="skeleton-date" />

                            </div>

                        </div>

                    ))}

                </section>

            ) : error ? (

                /* Error state */

                <section
                    className="notifications-error"
                    data-testid="notifications-error"
                >

                    <h2>Failed to load notifications</h2>

                    <p role="alert">{error}</p>

                    <button
                        type="button"
                        className="retry-button"
                        onClick={reloadNotifications}
                    >
                        Try again
                    </button>

                </section>

            ) : notifications.length === 0 ? (

                /* Empty state */

                <section
                    className="notifications-empty"
                    data-testid="notifications-empty"
                >

                    <span
                        className="empty-icon"
                        aria-hidden="true"
                    >
                        🔕
                    </span>

                    <h2>No notifications</h2>

                    <p>
                        You have no notifications at the moment.
                    </p>

                </section>

            ) : (

                /* Success state */

                <>

                    <div className="notifications-header">

                        <p data-testid="unread-count">
                            {unreadCount} unread notifications
                        </p>

                        <button
                            type="button"
                            className="mark-all-button"
                            onClick={markAllAsRead}
                            disabled={
                                unreadCount === 0 ||
                                isUpdating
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

                        {notifications.map(notification => (

                            <NotificationItem
                                key={notification.id}
                                notification={notification}
                                onRead={markAsRead}
                                disabled={isUpdating}
                            />

                        ))}

                    </div>

                </>

            )}

        </main>

    );
}

export default NotificationsPage;