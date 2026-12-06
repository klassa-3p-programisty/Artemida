

export interface Notification {
    id: number;
    type: NotificationType;
    title: string;
    text: string;
    date: string;
    isRead: boolean;
}

export interface BackendNotification {
    id: number;
    userId: number;
    type: BackendNotificationType;
    title: string;
    content: string;
    isRead: boolean;
    readAt: string | null;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
}

export interface ApiResponse<T> {
    success: boolean;
    data: T;
    message: string;
}
export type NotificationType =
    | "task"
    | "review"
    | "chat"
    | "deadline"
    | "note"
    | "admin";

export type BackendNotificationType =
    | "NEW_ASSIGNMENT"
    | "GRADE_RECEIVED"
    | "NEW_MESSAGE"
    | "DEADLINE_REMINDER"
    | "ASSIGNMENT_NOTE"
    | "ADMIN_MESSAGE"
    | "PASSWORD_RECOVERY";

export interface Notification {
    id: number;
    type: NotificationType;
    title: string;
    text: string;
    date: string;
    isRead: boolean;
    link?: string | null;
}

export interface BackendNotification {
    id: number;
    userId: number;
    type: BackendNotificationType;
    title: string;
    content: string;
    isRead: boolean;
    readAt: string | null;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;

    link?: string | null;
}

export interface ApiResponse<T> {
    success: boolean;
    data: T;
    message: string;
}