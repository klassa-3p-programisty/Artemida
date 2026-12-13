import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";

import TasksPage from "./pages/TasksPage";

function App() {
    return (
        <BrowserRouter>

            <Routes>

                <Route
                    path="/"
                    element={<Navigate to="/tasks" replace />}
                />

                <Route
                    path="/tasks"
                    element={<TasksPage />}
                />

            </Routes>

        </BrowserRouter>
    );
}

export default App;