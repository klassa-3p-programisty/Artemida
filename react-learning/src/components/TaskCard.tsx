import type { Task } from "../types/task.types";
import "./TaskCard.css";

interface TaskProps {
    task: Task;
    onArchive: (id: number) => void;
    onRestore: (id: number) => void;
}

function TaskCard({ task, onArchive, onRestore }: TaskProps) {
    return (
        <div className={`task-card ${task.archived ? "archived" : "active"}`}>

            <div>
                <h2>{task.title}</h2>

                <p>
                    {task.archived ? "Archived" : "Active task"}
                </p>
            </div>

            {task.archived ? (
                <button onClick={() => onRestore(task.id)}>
                    Restore
                </button>
            ) : (
                <button onClick={() => onArchive(task.id)}>
                    Archive
                </button>
            )}

        </div>
    );
}

export default TaskCard;