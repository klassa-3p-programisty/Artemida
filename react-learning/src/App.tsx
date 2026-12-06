import {
    BrowserRouter,
    Routes,
    Route
} from "react-router-dom";

import Navigation from "./components/Navigation";

import NotificationsPage from "./pages/NotificationsPage";


import NotificationsProvider from "./context/NotificationsProvider";

function App() {

    return (

        <BrowserRouter>

            <NotificationsProvider>

                <Navigation />

                <Routes>

                    <Route
                        path="/"
                        element={<h1>Home</h1>}
                    />

                    

                    <Route
                        path="/notifications"
                        element={<NotificationsPage />}
                    />

                    <Route
                        path="*"
                        element={<h1>404 - Page not found</h1>}
                    />

                </Routes>

            </NotificationsProvider>

        </BrowserRouter>

    );
}

export default App;