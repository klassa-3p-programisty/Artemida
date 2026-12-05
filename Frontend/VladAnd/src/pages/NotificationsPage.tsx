import { useState } from "react";
import NotificationItem from "../components/NotificationItem";
import type { Notification } from "../types/notification";
import "./NotificationsPage.css";

const initialNotifications: Notification[] = [
    {
        id: 1,
        title: "New assignment",
        description: "A new JavaScript assignment is available.",
        time: "5 minutes ago",
        isRead: false
    },
    {
        id: 2,
        title: "Assignment checked",
        description: "Your React assignment has been reviewed.",
        time: "1 hour ago",
        isRead: false
    },
    {
        id: 3,
        title: "New message",
        description: "You received a message from your teacher.",
        time: "Yesterday",
        isRead: true
    }
];

function NotificationsPage() {
    const [notifications, setNotifications] =
        useState<Notification[]>(initialNotifications);

    const unreadCount = notifications.filter(
        notification => !notification.isRead
    ).length;

    function markAsRead(id: number) {
        setNotifications(previous =>
            previous.map(notification =>
                notification.id === id
                    ? { ...notification, isRead: true }
                    : notification
            )
        );
    }

    function markAllAsRead() {
        setNotifications(previous =>
            previous.map(notification => ({
                ...notification,
                isRead: true
            }))
        );
    }

    return (
        <main className="notifications-page">

            <h1>Notifications</h1>

            <div className="notifications-header">

                <p>{unreadCount} unread notifications</p>

                <button
                    className="mark-all-button"
                    onClick={markAllAsRead}
                    disabled={unreadCount === 0}
                >
                    Mark all as read
                </button>

            </div>

            <div className="notifications-list">

                {notifications.map(notification => (
                    <NotificationItem
                        key={notification.id}
                        notification={notification}
                        onRead={markAsRead}
                    />
                ))}

                {notifications.length === 0 && (
                    <p>No notifications</p>
                )}

            </div>

        </main>
    );
}

export default NotificationsPage;