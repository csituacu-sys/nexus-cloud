import { Search, X } from 'lucide-react';
import { PRIORITIES, LABEL_PRESETS } from '../../lib/constants';

export default function KanbanFilters({ filters, setFilters, members }) {
    const hasFilters = filters.search || filters.priority || filters.label || filters.assignee;

    const update = (key, val) => setFilters((prev) => ({ ...prev, [key]: val }));
    const clearAll = () => setFilters({ search: '', priority: '', label: '', assignee: '' });

    return (
        <div className="flex items-center gap-2 flex-wrap">
            {/* Search */}
            <div className="relative">
                <Search size={14} className="absolute left-2.5 top-2.5 text-gray-400" />
                <input
                    className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg pl-8 pr-3 py-2 text-sm w-48 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white transition"
                    placeholder="Buscar tarefa..."
                    value={filters.search}
                    onChange={(e) => update('search', e.target.value)}
                />
            </div>

            {/* Priority */}
            <select
                className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
                value={filters.priority}
                onChange={(e) => update('priority', e.target.value)}
            >
                <option value="">Prioridade</option>
                {Object.entries(PRIORITIES).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                ))}
            </select>

            {/* Label */}
            <select
                className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
                value={filters.label}
                onChange={(e) => update('label', e.target.value)}
            >
                <option value="">Label</option>
                {LABEL_PRESETS.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                ))}
            </select>

            {/* Assignee */}
            <select
                className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
                value={filters.assignee}
                onChange={(e) => update('assignee', e.target.value)}
            >
                <option value="">Membro</option>
                {members.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                ))}
            </select>

            {/* Clear filters */}
            {hasFilters && (
                <button
                    onClick={clearAll}
                    className="text-xs text-gray-500 hover:text-red-500 flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition"
                >
                    <X size={12} />
                    Limpar
                </button>
            )}
        </div>
    );
}
