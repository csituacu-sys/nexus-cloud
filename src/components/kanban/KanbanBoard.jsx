import { useState, useCallback, useEffect } from 'react';
import { Plus, ChevronLeft, ChevronRight, Paperclip } from 'lucide-react';
import { COLUMN_COLORS } from '../../lib/constants';
import TaskCard from './TaskCard';
import KanbanFilters from './KanbanFilters';
import ColumnMenu from './ColumnMenu';

export default function KanbanBoard({ tasks, users, columns, actions, userRole }) {
    const [filters, setFilters] = useState({ search: '', priority: '', label: '', assignee: '' });
    const [dragOverCol, setDragOverCol] = useState(null);
    const [activeColumnIndex, setActiveColumnIndex] = useState(0);

    // Detect mobile
    const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);
    useEffect(() => {
        const mq = window.matchMedia('(max-width: 767px)');
        const handler = (e) => setIsMobile(e.matches);
        mq.addEventListener('change', handler);
        return () => mq.removeEventListener('change', handler);
    }, []);

    const isAdmin = userRole === 'admin' || userRole === 'owner';
    const canEdit = userRole !== 'viewer';
    const currentUserId = actions.currentUserId;

    // Filter columns by visibility (assignees) — admins see all
    const visibleColumns = columns.filter((col) => {
        if (isAdmin) return true;
        if (!col.assignees || col.assignees.length === 0) return true;
        if (col.assignees.includes('__all__')) return true;
        return currentUserId && col.assignees.includes(currentUserId);
    });

    // Sort columns by order
    const sortedColumns = [...visibleColumns].sort((a, b) => (a.order || 0) - (b.order || 0));

    // Apply filters (support multi-assignee)
    const filteredTasks = tasks.filter((t) => {
        if (filters.search && !t.title.toLowerCase().includes(filters.search.toLowerCase())) return false;
        if (filters.priority && t.priority !== filters.priority) return false;
        if (filters.label && !(t.labels || []).includes(filters.label)) return false;
        if (filters.assignee) {
            const assignees = t.assignees || (t.assignee ? [t.assignee] : []);
            if (!assignees.includes('__all__') && !assignees.includes(filters.assignee)) return false;
        }
        return true;
    });

    const handleDrop = useCallback((e, columnId) => {
        e.preventDefault();
        setDragOverCol(null);
        const taskId = e.dataTransfer.getData('taskId');
        if (taskId && canEdit) {
            actions.moveTask(taskId, columnId);
        }
    }, [actions, canEdit]);

    const handleDragOver = useCallback((e, columnId) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setDragOverCol(columnId);
    }, []);

    // Clamp active column index
    const clampedIndex = Math.min(activeColumnIndex, sortedColumns.length - 1);
    const activeColumn = sortedColumns[clampedIndex >= 0 ? clampedIndex : 0];

    // Mobile: navigate columns
    const goToPrevColumn = () => setActiveColumnIndex((i) => Math.max(0, i - 1));
    const goToNextColumn = () => setActiveColumnIndex((i) => Math.min(sortedColumns.length - 1, i + 1));

    // Insert column button component
    const InsertColumnBtn = ({ afterColumnId, className = '' }) => {
        if (!isAdmin) return null;
        return (
            <button
                onClick={() => actions.addColumn(afterColumnId)}
                className={`group/ins flex items-center justify-center transition-all ${className}`}
                title="Inserir coluna aqui"
            >
                <div className="w-6 h-6 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-400 group-hover/ins:bg-blue-500 group-hover/ins:text-white flex items-center justify-center transition-all scale-75 group-hover/ins:scale-100">
                    <Plus size={12} />
                </div>
            </button>
        );
    };

    // Mobile layout
    if (isMobile && sortedColumns.length > 0 && activeColumn) {
        const colTasks = filteredTasks
            .filter((t) => t.status === activeColumn.id)
            .sort((a, b) => (a.order || 0) - (b.order || 0));
        const wipLimit = activeColumn.wipLimit || 0;
        const overWip = wipLimit > 0 && colTasks.length > wipLimit;

        return (
            <div className="flex flex-col h-full gap-3 animate-fade-in">
                {/* Filters */}
                <KanbanFilters filters={filters} setFilters={setFilters} members={users} />

                {/* Column tabs (scrollable) */}
                <div className="flex gap-1.5 overflow-x-auto hide-scrollbar px-1 -mx-1">
                    {sortedColumns.map((col, i) => {
                        const count = filteredTasks.filter((t) => t.status === col.id).length;
                        const isActive = i === clampedIndex;
                        return (
                            <button
                                key={col.id}
                                onClick={() => setActiveColumnIndex(i)}
                                className={`flex-shrink-0 px-3 py-2 rounded-xl text-xs font-medium transition-all whitespace-nowrap flex items-center gap-1 ${isActive
                                    ? 'bg-blue-600 text-white shadow-sm'
                                    : 'bg-gray-100 dark:bg-[#111111] text-gray-500 dark:text-gray-400'
                                    }`}
                            >
                                {col.allowAttachments && <Paperclip size={10} />}
                                {col.title} <span className="opacity-70">({count})</span>
                            </button>
                        );
                    })}
                    {isAdmin && (
                        <button
                            onClick={() => actions.addColumn()}
                            className="flex-shrink-0 px-3 py-2 rounded-xl text-xs font-medium bg-gray-100 dark:bg-[#111111] text-blue-600 transition hover:bg-blue-50 dark:hover:bg-blue-900/10"
                        >
                            <Plus size={14} className="inline mr-0.5" />
                            Coluna
                        </button>
                    )}
                </div>

                {/* Column header with navigation */}
                <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                        <button
                            onClick={goToPrevColumn}
                            disabled={clampedIndex === 0}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 disabled:opacity-30 transition"
                        >
                            <ChevronLeft size={18} />
                        </button>
                        <h3 className="font-semibold text-sm dark:text-white flex items-center gap-1.5">
                            {activeColumn.allowAttachments && <Paperclip size={12} className="text-blue-500" />}
                            {activeColumn.title}
                        </h3>
                        <span className={`text-xs font-bold px-1.5 py-0.5 rounded-md ${overWip
                            ? 'bg-red-200 text-red-700 dark:bg-red-900/50 dark:text-red-400'
                            : 'bg-black/10 dark:bg-white/10 text-gray-500 dark:text-gray-400'
                            }`}>
                            {colTasks.length}{wipLimit > 0 ? `/${wipLimit}` : ''}
                        </span>
                        <button
                            onClick={goToNextColumn}
                            disabled={clampedIndex >= sortedColumns.length - 1}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 disabled:opacity-30 transition"
                        >
                            <ChevronRight size={18} />
                        </button>
                    </div>
                    <ColumnMenu
                        column={activeColumn}
                        onUpdate={actions.updateColumn}
                        onDelete={actions.deleteColumn}
                        isAdmin={isAdmin}
                        members={users}
                    />
                </div>

                {/* Tasks list (vertical, full-width) */}
                <div className="flex-1 overflow-y-auto space-y-2 pb-4">
                    {colTasks.map((task) => (
                        <TaskCard
                            key={task.id}
                            task={task}
                            users={users}
                            onClick={actions.openTaskModal}
                        />
                    ))}

                    {colTasks.length === 0 && (
                        <div className="border-2 border-dashed rounded-2xl p-8 text-center text-sm text-gray-400">
                            Sem tarefas nesta coluna
                        </div>
                    )}

                    {/* Quick add */}
                    {canEdit && (
                        <button
                            onClick={() => actions.openTaskModal(null, activeColumn.id)}
                            className="w-full flex items-center justify-center gap-2 py-3 text-sm font-medium text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/10 rounded-xl transition"
                        >
                            <Plus size={16} />
                            Nova tarefa
                        </button>
                    )}
                </div>
            </div>
        );
    }

    // Desktop layout
    return (
        <div className="flex flex-col h-full gap-4 animate-fade-in">
            {/* Toolbar */}
            <div className="flex items-center justify-between flex-wrap gap-3">
                <KanbanFilters filters={filters} setFilters={setFilters} members={users} />
                {isAdmin && (
                    <button
                        onClick={() => actions.addColumn()}
                        className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition"
                    >
                        <Plus size={16} />
                        Coluna
                    </button>
                )}
            </div>

            {/* Board */}
            <div className="flex-1 flex gap-0 overflow-x-auto pb-4 min-h-0 items-stretch">
                {/* Insert before first column */}
                <InsertColumnBtn afterColumnId={null} className="px-1 opacity-0 hover:opacity-100 flex-shrink-0" />

                {sortedColumns.map((col, colIndex) => {
                    const colTasks = filteredTasks
                        .filter((t) => t.status === col.id)
                        .sort((a, b) => (a.order || 0) - (b.order || 0));
                    const wipLimit = col.wipLimit || 0;
                    const overWip = wipLimit > 0 && colTasks.length > wipLimit;
                    const atWip = wipLimit > 0 && colTasks.length === wipLimit;
                    const isDragOver = dragOverCol === col.id;

                    return (
                        <div key={col.id} className="flex items-stretch flex-shrink-0">
                            <div
                                className={`w-72 lg:w-80 flex flex-col rounded-2xl transition-all duration-200 ${col.color || 'bg-gray-100 dark:bg-[#111111]'} ${isDragOver ? 'ring-2 ring-blue-500 ring-offset-2 dark:ring-offset-gray-950 scale-[1.01]' : ''
                                    } ${overWip ? 'ring-2 ring-red-400' : ''}`}
                                onDragOver={(e) => handleDragOver(e, col.id)}
                                onDragLeave={() => setDragOverCol(null)}
                                onDrop={(e) => handleDrop(e, col.id)}
                            >
                                {/* Column header */}
                                <div className="group flex items-center justify-between p-3.5 pb-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                        {col.allowAttachments && <Paperclip size={13} className="text-blue-500 flex-shrink-0" />}
                                        <h3 className="font-bold text-sm text-gray-700 dark:text-gray-200 truncate">
                                            {col.title}
                                        </h3>
                                        <span className={`text-xs font-bold px-1.5 py-0.5 rounded-md ${overWip
                                            ? 'bg-red-200 text-red-700 dark:bg-red-900/50 dark:text-red-400'
                                            : atWip
                                                ? 'bg-yellow-200 text-yellow-700 dark:bg-yellow-900/50 dark:text-yellow-400'
                                                : 'bg-black/10 dark:bg-white/10 text-gray-600 dark:text-gray-400'
                                            }`}>
                                            {colTasks.length}{wipLimit > 0 ? `/${wipLimit}` : ''}
                                        </span>
                                    </div>
                                    <ColumnMenu
                                        column={col}
                                        onUpdate={actions.updateColumn}
                                        onDelete={actions.deleteColumn}
                                        isAdmin={isAdmin}
                                        members={users}
                                    />
                                </div>

                                {/* Cards */}
                                <div className="flex-1 overflow-y-auto p-2 pt-0 space-y-2 min-h-[60px]">
                                    {colTasks.map((task) => (
                                        <TaskCard
                                            key={task.id}
                                            task={task}
                                            users={users}
                                            onClick={actions.openTaskModal}
                                        />
                                    ))}

                                    {/* Empty state / drop target */}
                                    {colTasks.length === 0 && (
                                        <div className={`border-2 border-dashed rounded-xl p-6 text-center text-xs transition-all ${isDragOver
                                            ? 'border-blue-400 bg-blue-50/50 dark:bg-blue-900/10 text-blue-500'
                                            : 'border-gray-300/50 dark:border-gray-600/50 text-gray-400'
                                            }`}>
                                            {isDragOver ? 'Solte aqui' : 'Sem tarefas'}
                                        </div>
                                    )}
                                </div>

                                {/* Quick add */}
                                {canEdit && (
                                    <button
                                        onClick={() => actions.openTaskModal(null, col.id)}
                                        className="m-2 mt-0 flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-gray-500 hover:text-blue-600 hover:bg-white/50 dark:hover:bg-[#111111]/50 rounded-lg transition"
                                    >
                                        <Plus size={14} />
                                        Nova tarefa
                                    </button>
                                )}
                            </div>

                            {/* Insert column button AFTER this column */}
                            <InsertColumnBtn afterColumnId={col.id} className="px-1 opacity-0 hover:opacity-100 flex-shrink-0" />
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
