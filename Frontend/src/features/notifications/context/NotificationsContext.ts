import { createContext } from "react";
import type { Notification } from "../types/notification";

export interface NotificationsContextType {
    notifications: Notification[];
    unreadCount: number;
    isLoading: boolean;
    isUpdating: boolean;
    error: string | null;
    updateError: string | null;

    reloadNotifications: () => void;

    markAsRead: (id: number) => Promise<void>;
    markAllAsRead: () => Promise<void>;
}

export const NotificationsContext =
    createContext<NotificationsContextType | null>(null);