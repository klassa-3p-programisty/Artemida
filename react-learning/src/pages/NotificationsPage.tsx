import { useState } from "react";
import NotificationItem from "../components/NotificationItem";
import type { Notification } from "../types/notification";

const initialNotifications: Notification[] = [
    {
        id: 1,
        type: "task",
        text: "A new JavaScript task is available.",
        date: "05.12.2026, 20:00",
        isRead: false
    },
    {
        id: 2,
        type: "review",
        text: "Your assignment has been reviewed.",
        date: "05.12.2026, 19:00",
        isRead: true
    },
    {
        id: 3,
        type: "chat",
        text: "You received a new message.",
        date: "05.12.2026, 18:00",
        isRead: false
    },
    {
        id: 4,
        type: "deadline",
        text: "Your assignment is due tomorrow.",
        date: "05.12.2026, 17:00",
        isRead: false
    },
    {
        id: 5,
        type: "note",
        text: "Your teacher added a new note.",
        date: "05.12.2026, 16:00",
        isRead: true
    },
    {
        id: 6,
        type: "admin",
        text: "The platform has been updated.",
        date: "05.12.2026, 15:00",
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
                    onClick={markAllAsRead}
                    disabled={unreadCount === 0}
                >
                    Mark all as read
                </button>

            </div>

            <div
                className="notifications-list"
                style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px"
                }}
            >

                {notifications.map(notification => (
                    <NotificationItem
                        key={notification.id}
                        notification={notification}
                        onRead={markAsRead}
                    />
                ))}

            </div>

        </main>
    );
}

export default NotificationsPage;