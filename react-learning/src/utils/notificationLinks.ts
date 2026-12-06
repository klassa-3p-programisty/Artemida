import type {
    NotificationType
} from "../types/notification";

const allowedRoutes: Record<
    NotificationType,
    RegExp[]
> = {
    task: [
        /^\/assignments\/[1-9]\d*$/
    ],

    review: [
        /^\/assignments\/[1-9]\d*$/,
        /^\/grades\/[1-9]\d*$/
    ],

    chat: [
        /^\/chat\/[1-9]\d*$/
    ],

    deadline: [
        /^\/assignments\/[1-9]\d*$/
    ],

    note: [
        /^\/notes\/[1-9]\d*$/
    ],

    admin: []
};

export function getAllowedNotificationLink(
    type: NotificationType,
    link?: string | null
): string | null {

    if (typeof link !== "string" || !link) {
        return null;
    }

    const routes = allowedRoutes[type];

    if (!routes) {
        return null;
    }

    const isAllowed = routes.some(
        route => route.test(link)
    );

    return isAllowed ? link : null;
}