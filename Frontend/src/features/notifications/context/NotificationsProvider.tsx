import { useState, useEffect, useRef } from "react";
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

    const [reloadKey, setReloadKey] =
        useState<number>(0);

    const updatingRef = useRef(false);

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

    }, [reloadKey]);

    // Повторная загрузка

    function reloadNotifications() {

        if (isLoading || updatingRef.current) {
            return;
        }

        setIsLoading(true);
        setError(null);
        setUpdateError(null);

        setReloadKey(previous => previous + 1);
    }

    // Счётчик непрочитанных

    const unreadCount = notifications.filter(
        notification => !notification.isRead
    ).length;

    // PATCH /notifications/:id/read

    async function markAsRead(id: number) {

        if (isLoading || error || updatingRef.current) {
            return;
        }

        const notification = notifications.find(
            item => item.id === id
        );

        if (!notification || notification.isRead) {
            return;
        }

        try {

            updatingRef.current = true;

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

            updatingRef.current = false;
            setIsUpdating(false);

        }
    }

    // PATCH /notifications/read-all

    async function markAllAsRead() {

        if (
            isLoading ||
            error ||
            updatingRef.current ||
            unreadCount === 0
        ) {
            return;
        }

        try {

            updatingRef.current = true;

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

            updatingRef.current = false;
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
                reloadNotifications,
                markAsRead,
                markAllAsRead
            }}
        >
            {children}
        </NotificationsContext.Provider>
    );
}

export default NotificationsProvider;