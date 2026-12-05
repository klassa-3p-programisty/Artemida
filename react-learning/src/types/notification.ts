export type NotificationType =
    | "task"
    | "review"
    | "chat"
    | "deadline"
    | "note"
    | "admin";

export interface Notification {
    id: number;
    type: NotificationType;
    text: string;
    date: string;
    isRead: boolean;
}