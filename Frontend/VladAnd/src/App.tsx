import {
    BrowserRouter,
    Routes,
    Route,
    Link
} from "react-router-dom";

import NotificationsPage from "./pages/NotificationsPage";

function App() {
    return (
        <BrowserRouter>

            <nav>
                <Link to="/">Home</Link>
                {" | "}
                <Link to="/notifications">
                    Notifications
                </Link>
            </nav>

            <Routes>

                <Route
                    path="/"
                    element={<h1>Home</h1>}
                />

                <Route
                    path="/notifications"
                    element={<NotificationsPage />}
                />

            </Routes>

        </BrowserRouter>
    );
}

export default App;