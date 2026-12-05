import { useState, useEffect } from "react";

import NotificationItem from "../components/NotificationItem";

import { getNotifications } from "../api/notifications";

import type { Notification } from "../types/notification";

import "./NotificationsPage.css";

function NotificationsPage() {

    const [notifications, setNotifications] =
        useState<Notification[]>([]);

    const [isLoading, setIsLoading] =
        useState<boolean>(true);

    const [error, setError] =
        useState<string | null>(null);

    useEffect(() => {

        const controller = new AbortController();

        async function loadNotifications() {
            try {

                setIsLoading(true);
                setError(null);

                const data = await getNotifications(
                    controller.signal
                );

                if (!controller.signal.aborted) {
                    setNotifications(data);
                }

            } catch (error) {

                if (controller.signal.aborted) {
                    return;
                }

                setError(
                    error instanceof Error
                        ? error.message
                        : "Failed to load notifications."
                );

            } finally {

                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }

            }
        }

        loadNotifications();

        return () => controller.abort();

    }, []);

    const unreadCount = notifications.filter(
        notification => !notification.isRead
    ).length;

    function markAsRead(id: number) {

        setNotifications(previous =>
            previous.map(notification =>
                notification.id === id
                    ? {
                        ...notification,
                        isRead: true
                    }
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

                <p className="notification-error" role="alert">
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
                    disabled={unreadCount === 0}
                >
                    Mark all as read
                </button>

            </div>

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
                    />
                ))}

            </div>

        </main>
    );
}

export default NotificationsPage;