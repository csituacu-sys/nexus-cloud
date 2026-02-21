import { useState, useMemo } from 'react';
import { ArrowUpDown, Search, Filter } from 'lucide-react';
import { useTenant } from '../../contexts/TenantContext';
import { PRIORITIES } from '../../lib/constants';

export default function ListView({ onOpenTask }) {
    const { tasks, columns, members } = useTenant();
    const [sortField, setSortField] = useState('title');
    const [sortDir, setSortDir] = useState('asc');
    const [filterPriority, setFilterPriority] = useState('');
    const [filterColumn, setFilterColumn] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    const toggleSort = (field) => {
        if (sortField === field) {
            setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortField(field);
            setSortDir('asc');
        }
    };

    const filteredTasks = useMemo(() => {
        let result = [...tasks];

        // Search filter
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            result = result.filter((t) =>
                t.title?.toLowerCase().includes(q) || t.description?.toLowerCase().includes(q)
            );
        }

        // Priority filter
        if (filterPriority) {
            result = result.filter((t) => t.priority === filterPriority);
        }

        // Column filter
        if (filterColumn) {
            result = result.filter((t) => t.status === filterColumn);
        }

        // Sort
        result.sort((a, b) => {
            let va = a[sortField] || '';
            let vb = b[sortField] || '';
            if (typeof va === 'string') va = va.toLowerCase();
            if (typeof vb === 'string') vb = vb.toLowerCase();
            if (va < vb) return sortDir === 'asc' ? -1 : 1;
            if (va > vb) return sortDir === 'asc' ? 1 : -1;
            return 0;
        });

        return result;
    }, [tasks, searchQuery, filterPriority, filterColumn, sortField, sortDir]);

    const SortHeader = ({ field, children }) => (
        <button
            onClick={() => toggleSort(field)}
            className="flex items-center gap-1 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase hover:text-gray-800 dark:hover:text-gray-200 transition"
        >
            {children}
            <ArrowUpDown size={12} className={sortField === field ? 'text-blue-500' : 'opacity-30'} />
        </button>
    );

    return (
        <div className="h-full flex flex-col animate-fade-in">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center gap-3 mb-4">
                <div className="relative flex-1 min-w-[200px]">
                    <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
                    <input
                        className="w-full bg-white dark:bg-[#111111] border border-gray-200 dark:border-[#1a1a1a] rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
                        placeholder="Buscar tarefas..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
                <select
                    value={filterPriority}
                    onChange={(e) => setFilterPriority(e.target.value)}
                    className="bg-white dark:bg-[#111111] border border-gray-200 dark:border-[#1a1a1a] rounded-lg px-3 py-2 text-sm dark:text-white"
                >
                    <option value="">Todas prioridades</option>
                    {Object.entries(PRIORITIES).map(([k, v]) => (
                        <option key={k} value={k}>{v.label}</option>
                    ))}
                </select>
                <select
                    value={filterColumn}
                    onChange={(e) => setFilterColumn(e.target.value)}
                    className="bg-white dark:bg-[#111111] border border-gray-200 dark:border-[#1a1a1a] rounded-lg px-3 py-2 text-sm dark:text-white"
                >
                    <option value="">Todas colunas</option>
                    {columns.map((c) => (
                        <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                </select>
                <span className="text-xs text-gray-400">{filteredTasks.length} tarefa(s)</span>
            </div>

            {/* Table */}
            <div className="flex-1 overflow-auto bg-white dark:bg-[#0a0a0a] rounded-xl shadow-sm border border-gray-200 dark:border-[#1a1a1a]">
                <table className="w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-[#111111] sticky top-0">
                        <tr className="border-b border-gray-200 dark:border-[#1a1a1a]">
                            <th className="text-left px-4 py-3"><SortHeader field="title">Título</SortHeader></th>
                            <th className="text-left px-4 py-3 hidden md:table-cell"><SortHeader field="priority">Prioridade</SortHeader></th>
                            <th className="text-left px-4 py-3 hidden lg:table-cell"><SortHeader field="status">Coluna</SortHeader></th>
                            <th className="text-left px-4 py-3 hidden lg:table-cell">Responsável</th>
                            <th className="text-left px-4 py-3 hidden md:table-cell"><SortHeader field="dueDate">Prazo</SortHeader></th>
                            <th className="text-left px-4 py-3 hidden xl:table-cell">Labels</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                        {filteredTasks.length === 0 && (
                            <tr><td colSpan={6} className="text-center text-gray-400 py-10">Nenhuma tarefa encontrada</td></tr>
                        )}
                        {filteredTasks.map((t) => {
                            const col = columns.find((c) => c.id === t.status);
                            const assignee = members.find((m) => m.id === t.assignee);
                            const isOverdue = t.dueDate && new Date(t.dueDate) < new Date() && t.status !== columns[columns.length - 1]?.id;

                            return (
                                <tr
                                    key={t.id}
                                    onClick={() => onOpenTask?.(t)}
                                    className="hover:bg-gray-50 dark:hover:bg-gray-800/50 cursor-pointer transition"
                                >
                                    <td className="px-4 py-3">
                                        <div className="font-medium dark:text-white truncate max-w-[250px]">{t.title}</div>
                                        {t.description && (
                                            <div className="text-xs text-gray-400 truncate max-w-[250px] mt-0.5">{t.description}</div>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 hidden md:table-cell">
                                        {t.priority && (
                                            <span className={`text-xs px-2 py-1 rounded font-bold ${PRIORITIES[t.priority]?.color || ''}`}>
                                                {PRIORITIES[t.priority]?.label || t.priority}
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 hidden lg:table-cell">
                                        <span className="text-xs px-2 py-1 rounded bg-gray-100 dark:bg-[#141414] text-gray-600 dark:text-gray-300">
                                            {col?.title || '?'}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 hidden lg:table-cell">
                                        {assignee ? (
                                            <div className="flex items-center gap-2">
                                                <span className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-xs font-bold text-blue-600">
                                                    {assignee.avatar}
                                                </span>
                                                <span className="text-xs dark:text-gray-300">{assignee.name?.split(' ')[0]}</span>
                                            </div>
                                        ) : (
                                            <span className="text-xs text-gray-400">—</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 hidden md:table-cell">
                                        {t.dueDate ? (
                                            <span className={`text-xs ${isOverdue ? 'text-red-500 font-bold' : 'text-gray-500 dark:text-gray-400'}`}>
                                                {new Date(t.dueDate).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                                                {isOverdue && ' ⚠️'}
                                            </span>
                                        ) : (
                                            <span className="text-xs text-gray-400">—</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 hidden xl:table-cell">
                                        <div className="flex gap-1 flex-wrap">
                                            {(t.labels || []).slice(0, 2).map((l, i) => (
                                                <span key={i} className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300">
                                                    {l}
                                                </span>
                                            ))}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
