import { useState } from "react";
import TaskCard from "../components/TaskCard";
import type { Task } from "../types/task.types";

function TasksPage() {

    const [tasks, setTasks] = useState<Task[]>([
        {
            id: 1,
            title: "Learn React",
            archived: false
        },
        {
            id: 2,
            title: "Learn TypeScript",
            archived: false
        },
        {
            id: 3,
            title: "Learn CSS",
            archived: false
        }
    ]);

    const [tab, setTab] = useState<"active" | "archive">("active");

    function archiveTask(id: number) {
        setTasks(prev =>
            prev.map(task =>
                task.id === id
                    ? { ...task, archived: true }
                    : task
            )
        );
    }

    function restoreTask(id: number) {
        setTasks(prev =>
            prev.map(task =>
                task.id === id
                    ? { ...task, archived: false }
                    : task
            )
        );
    }

    const activeTasks = tasks.filter(task => !task.archived);

    const archivedTasks = tasks.filter(task => task.archived);

    const visibleTasks = tab === "active"
        ? activeTasks
        : archivedTasks;

    return (
        <main className="tasks-page">

            <h1>Task Management</h1>

            <div className="statistics">
                <p>Total: {tasks.length}</p>
                <p>Active: {activeTasks.length}</p>
                <p>Archived: {archivedTasks.length}</p>
            </div>

            <div className="tabs">

                <button onClick={() => setTab("active")}>
                    Active tasks
                </button>

                <button onClick={() => setTab("archive")}>
                    Archive
                </button>

            </div>

            {visibleTasks.length === 0 && (
                <p>No tasks</p>
            )}

            {visibleTasks.map(task => (
                <TaskCard
                    key={task.id}
                    task={task}
                    onArchive={archiveTask}
                    onRestore={restoreTask}
                />
            ))}

        </main>
    );
}

export default TasksPage;