import { useState, useEffect } from "react";
import type { ReactNode } from "react";

import { NotificationsContext } from "./NotificationsContext";

import type { Notification } from "../types/notification";

import {
    getNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead
} from "../api/notifications";

interface NotificationsProviderProps {
    children: ReactNode;
}

function NotificationsProvider({
    children
}: NotificationsProviderProps) {

    const [notifications, setNotifications] =
        useState<Notification[]>([]);

    const [isLoading, setIsLoading] =
        useState<boolean>(true);

    const [isUpdating, setIsUpdating] =
        useState<boolean>(false);

    const [error, setError] =
        useState<string | null>(null);

    const [updateError, setUpdateError] =
        useState<string | null>(null);

    // GET /notifications

    useEffect(() => {

        const controller = new AbortController();

        async function loadNotifications() {

            try {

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

    // Общий счётчик непрочитанных

    const unreadCount = notifications.filter(
        notification => !notification.isRead
    ).length;

    // PATCH /notifications/:id/read

    async function markAsRead(id: number) {

        if (isUpdating) {
            return;
        }

        const notification = notifications.find(
            item => item.id === id
        );

        if (!notification || notification.isRead) {
            return;
        }

        try {

            setIsUpdating(true);
            setUpdateError(null);

            await markNotificationAsRead(id);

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

        } catch (error) {

            setUpdateError(
                error instanceof Error
                    ? error.message
                    : "Failed to update notification."
            );

        } finally {

            setIsUpdating(false);

        }
    }

    // PATCH /notifications/read-all

    async function markAllAsRead() {

        if (isUpdating || unreadCount === 0) {
            return;
        }

        try {

            setIsUpdating(true);
            setUpdateError(null);

            await markAllNotificationsAsRead();

            setNotifications(previous =>
                previous.map(notification => ({
                    ...notification,
                    isRead: true
                }))
            );

        } catch (error) {

            setUpdateError(
                error instanceof Error
                    ? error.message
                    : "Failed to update notifications."
            );

        } finally {

            setIsUpdating(false);

        }
    }

    return (
        <NotificationsContext.Provider
            value={{
                notifications,
                unreadCount,
                isLoading,
                isUpdating,
                error,
                updateError,
                markAsRead,
                markAllAsRead
            }}
        >
            {children}
        </NotificationsContext.Provider>
    );
}

export default NotificationsProvider;