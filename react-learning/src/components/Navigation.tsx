import { NavLink } from "react-router-dom";

import { useNotifications } from "../hooks/useNotifications";

import "./Navigation.css";

function Navigation() {

    const { unreadCount } = useNotifications();

    return (
        <nav className="navigation">

            <NavLink to="/">
                Home
            </NavLink>

            <NavLink to="/students">
                Students
            </NavLink>

            <NavLink to="/notifications">

                <span className="notification-link">

                    <span aria-hidden="true">
                        🔔
                    </span>

                    <span>
                        Notifications
                    </span>

                    {unreadCount > 0 && (

                        <span
                            data-testid="navigation-unread-count"
                            className="notification-badge"
                            aria-label={`${unreadCount} unread notifications`}
                        >
                            {unreadCount > 99
                                ? "99+"
                                : unreadCount}
                        </span>

                    )}

                </span>

            </NavLink>

        </nav>
    );
}

export default Navigation;