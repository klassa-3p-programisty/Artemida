import NotificationItem from "../components/NotificationItem";
import type { Notification } from "../types/notification";

const notifications: Notification[] = [
    {
        id: 1,
        type: "Assignment",
        text: "A new JavaScript assignment is available.",
        date: "05.12.2026, 18:30",
        isRead: false
    },
    {
        id: 2,
        type: "Grade",
        text: "Your React assignment has been graded.",
        date: "05.12.2026, 15:20",
        isRead: true
    },
    {
        id: 3,
        type: "Message",
        text: "You received a new message.",
        date: "04.12.2026, 12:45",
        isRead: false
    }
];

function NotificationsPage() {
    return (
        <main className="notifications-page">

            <h1>Notifications</h1>

            <p>{notifications.length} notifications</p>

            {notifications.map(notification => (
                <NotificationItem
                    key={notification.id}
                    notification={notification}
                />
            ))}

        </main>
    );
}

export default NotificationsPage;