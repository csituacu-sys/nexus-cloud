import { Calendar, CheckSquare, Clock, Paperclip } from 'lucide-react';
import { PRIORITIES, LABEL_PRESETS, isOverdue, formatDate } from '../../lib/constants';

export default function TaskCard({ task, users, onClick, onDragStart, onDragEnd }) {
    // Backward compat: support both assignee (string) and assignees (array)
    const assigneeIds = task.assignees || (task.assignee ? [task.assignee] : []);
    const isAll = assigneeIds.includes('__all__');
    const assigneeUsers = isAll ? users : assigneeIds.map((id) => users.find((u) => u.id === id)).filter(Boolean);
    const maxShow = 3;

    const priority = PRIORITIES[task.priority] || PRIORITIES.medium;
    const labels = (task.labels || []).map((lid) => LABEL_PRESETS.find((l) => l.id === lid)).filter(Boolean);
    const subtasks = task.subtasks || [];
    const doneCount = subtasks.filter((s) => s.done).length;
    const overdue = isOverdue(task.dueDate);
    const attachmentCount = (task.attachments || []).length;

    return (
        <div
            draggable
            onDragStart={(e) => {
                e.dataTransfer.setData('taskId', task.id);
                e.currentTarget.style.opacity = '0.5';
                onDragStart?.();
            }}
            onDragEnd={(e) => {
                e.currentTarget.style.opacity = '1';
                onDragEnd?.();
            }}
            onClick={() => onClick(task)}
            className="group bg-white dark:bg-gray-800 rounded-xl p-3.5 shadow-sm border border-gray-200/80 dark:border-gray-700/80 cursor-pointer hover:shadow-md hover:border-blue-300 dark:hover:border-blue-600 transition-all duration-200 active:scale-[0.98]"
        >
            {/* Labels row */}
            {labels.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-2.5">
                    {labels.map((l) => (
                        <span
                            key={l.id}
                            className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider text-white"
                            style={{ backgroundColor: l.color }}
                        >
                            {l.name}
                        </span>
                    ))}
                </div>
            )}

            {/* Title */}
            <h4 className="font-semibold text-sm text-gray-800 dark:text-gray-100 leading-snug mb-2 line-clamp-2">
                {task.title}
            </h4>

            {/* Description preview */}
            {task.description && (
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-2.5 line-clamp-2 leading-relaxed">
                    {task.description}
                </p>
            )}

            {/* Meta row */}
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                    {/* Priority */}
                    <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded ${priority.color}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${priority.dot}`} />
                        {priority.label}
                    </span>

                    {/* Due date */}
                    {task.dueDate && (
                        <span
                            className={`inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded ${overdue
                                ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                                : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'
                                }`}
                        >
                            <Calendar size={10} />
                            {formatDate(task.dueDate)}
                        </span>
                    )}

                    {/* Subtasks progress */}
                    {subtasks.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-gray-500 dark:text-gray-400">
                            <CheckSquare size={10} />
                            {doneCount}/{subtasks.length}
                        </span>
                    )}

                    {/* Time */}
                    {(task.estimated || task.spent) ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-gray-500 dark:text-gray-400">
                            <Clock size={10} />
                            {task.spent || 0}{task.estimated ? `/${task.estimated}h` : 'h'}
                        </span>
                    ) : null}

                    {/* Attachments */}
                    {attachmentCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-gray-500 dark:text-gray-400">
                            <Paperclip size={10} />
                            {attachmentCount}
                        </span>
                    )}
                </div>

                {/* Assignee avatars (stacked) */}
                {assigneeUsers.length > 0 && (
                    <div className="flex -space-x-1.5 flex-shrink-0">
                        {assigneeUsers.slice(0, maxShow).map((u, i) => (
                            <div
                                key={u.id}
                                className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-white text-[10px] font-bold shadow-sm ring-2 ring-white dark:ring-gray-800"
                                title={u.name}
                                style={{ zIndex: maxShow - i }}
                            >
                                {u.photoURL ? (
                                    <img src={u.photoURL} alt="" className="w-full h-full rounded-full object-cover" />
                                ) : (
                                    u.avatar || u.name?.charAt(0)
                                )}
                            </div>
                        ))}
                        {assigneeUsers.length > maxShow && (
                            <div
                                className="w-6 h-6 rounded-full bg-gray-200 dark:bg-gray-600 flex items-center justify-center text-[10px] font-bold text-gray-600 dark:text-gray-300 shadow-sm ring-2 ring-white dark:ring-gray-800"
                                title={`+${assigneeUsers.length - maxShow} mais`}
                            >
                                +{assigneeUsers.length - maxShow}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Subtask progress bar */}
            {subtasks.length > 0 && (
                <div className="mt-2.5 h-1 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                    <div
                        className="h-full bg-green-500 rounded-full transition-all duration-300"
                        style={{ width: `${(doneCount / subtasks.length) * 100}%` }}
                    />
                </div>
            )}
        </div>
    );
}
