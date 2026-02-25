import { useState, useRef, useEffect } from 'react';
import { MoreHorizontal, Edit2, Palette, Gauge, Trash2, Users, Paperclip, Check } from 'lucide-react';
import { COLUMN_COLORS } from '../../lib/constants';

export default function ColumnMenu({ column, onUpdate, onDelete, isAdmin, members = [] }) {
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState(null); // 'title' | 'wip' | 'color' | 'assignees' | null
    const [editVal, setEditVal] = useState('');
    const [colAssignees, setColAssignees] = useState([]);
    const menuRef = useRef(null);

    useEffect(() => {
        const handleClick = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                setOpen(false);
                setEditing(null);
            }
        };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    if (!isAdmin) return null;

    const startEdit = (type) => {
        setEditing(type);
        if (type === 'title') setEditVal(column.title);
        if (type === 'wip') setEditVal(String(column.wipLimit || 0));
        if (type === 'assignees') setColAssignees(column.assignees || []);
    };

    const commitEdit = () => {
        if (editing === 'title' && editVal.trim()) {
            onUpdate(column.id, { title: editVal.trim() });
        }
        if (editing === 'wip') {
            onUpdate(column.id, { wipLimit: Math.max(0, parseInt(editVal) || 0) });
        }
        if (editing === 'assignees') {
            onUpdate(column.id, { assignees: colAssignees });
        }
        setEditing(null);
        setOpen(false);
    };

    const setColor = (color) => {
        onUpdate(column.id, { color });
        setEditing(null);
        setOpen(false);
    };

    const toggleAttachments = () => {
        onUpdate(column.id, { allowAttachments: !column.allowAttachments });
        setOpen(false);
    };

    const toggleColAssignee = (userId) => {
        if (userId === '__all__') {
            setColAssignees((prev) => prev.includes('__all__') ? [] : ['__all__']);
            return;
        }
        setColAssignees((prev) => {
            let next = prev.filter((id) => id !== '__all__');
            if (next.includes(userId)) {
                next = next.filter((id) => id !== userId);
            } else {
                next = [...next, userId];
            }
            return next;
        });
    };

    const isAllCol = colAssignees.includes('__all__');

    return (
        <div className="relative" ref={menuRef}>
            <button
                onClick={() => { setOpen(!open); setEditing(null); }}
                className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 transition opacity-0 group-hover:opacity-100"
            >
                <MoreHorizontal size={16} />
            </button>

            {open && (
                <div className="absolute right-0 top-8 z-50 w-60 bg-white dark:bg-[#111111] rounded-xl shadow-xl border border-gray-200 dark:border-[#1a1a1a] overflow-hidden animate-fade-in">
                    {!editing && (
                        <>
                            <button
                                onClick={() => startEdit('title')}
                                className="w-full flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition text-left"
                            >
                                <Edit2 size={14} /> Renomear
                            </button>
                            <button
                                onClick={() => startEdit('color')}
                                className="w-full flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition text-left"
                            >
                                <Palette size={14} /> Cor
                            </button>
                            <button
                                onClick={() => startEdit('wip')}
                                className="w-full flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition text-left"
                            >
                                <Gauge size={14} /> Limite WIP
                            </button>
                            <button
                                onClick={() => startEdit('assignees')}
                                className="w-full flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition text-left"
                            >
                                <Users size={14} /> Responsáveis
                                {(column.assignees || []).length > 0 && (
                                    <span className="ml-auto text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-600 px-1.5 rounded-full font-bold">
                                        {column.assignees.includes('__all__') ? '∞' : column.assignees.length}
                                    </span>
                                )}
                            </button>
                            <button
                                onClick={toggleAttachments}
                                className="w-full flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition text-left"
                            >
                                <Paperclip size={14} />
                                Permitir Anexos
                                {column.allowAttachments && (
                                    <Check size={14} className="ml-auto text-green-500" />
                                )}
                            </button>
                            <div className="border-t border-gray-200 dark:border-[#1a1a1a]" />
                            <button
                                onClick={() => { onDelete(column.id); setOpen(false); }}
                                className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition text-left"
                            >
                                <Trash2 size={14} /> Excluir
                            </button>
                        </>
                    )}

                    {/* Edit title */}
                    {editing === 'title' && (
                        <div className="p-3 space-y-2">
                            <label className="text-xs font-bold text-gray-500 uppercase">Nome da coluna</label>
                            <input
                                autoFocus
                                className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm dark:bg-[#0a0a0a] dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                                value={editVal}
                                onChange={(e) => setEditVal(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && commitEdit()}
                            />
                            <button onClick={commitEdit} className="w-full bg-blue-600 text-white text-sm py-1.5 rounded-lg hover:bg-blue-700 transition">
                                Salvar
                            </button>
                        </div>
                    )}

                    {/* Edit WIP */}
                    {editing === 'wip' && (
                        <div className="p-3 space-y-2">
                            <label className="text-xs font-bold text-gray-500 uppercase">Limite (0 = sem limite)</label>
                            <input
                                autoFocus
                                type="number"
                                min="0"
                                className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm dark:bg-[#0a0a0a] dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                                value={editVal}
                                onChange={(e) => setEditVal(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && commitEdit()}
                            />
                            <button onClick={commitEdit} className="w-full bg-blue-600 text-white text-sm py-1.5 rounded-lg hover:bg-blue-700 transition">
                                Salvar
                            </button>
                        </div>
                    )}

                    {/* Color picker */}
                    {editing === 'color' && (
                        <div className="p-3">
                            <label className="text-xs font-bold text-gray-500 uppercase mb-2 block">Cor da coluna</label>
                            <div className="grid grid-cols-6 gap-1.5">
                                {COLUMN_COLORS.map((c, i) => (
                                    <button
                                        key={i}
                                        onClick={() => setColor(c)}
                                        className={`w-7 h-7 rounded-lg ${c} border-2 transition hover:scale-110 ${column.color === c ? 'border-blue-600 ring-2 ring-blue-300' : 'border-transparent'
                                            }`}
                                    />
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Assignees */}
                    {editing === 'assignees' && (
                        <div className="p-3 space-y-2">
                            <label className="text-xs font-bold text-gray-500 uppercase">Responsáveis da coluna</label>
                            <p className="text-[10px] text-gray-400">Colunas sem responsáveis são visíveis para todos.</p>
                            <div className="max-h-40 overflow-y-auto space-y-0.5">
                                {/* Todos */}
                                <label className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer transition">
                                    <input type="checkbox" checked={isAllCol} onChange={() => toggleColAssignee('__all__')} className="rounded text-blue-600 focus:ring-blue-500" />
                                    <span className="text-sm font-medium text-blue-600">Todos</span>
                                </label>
                                {members.map((u) => (
                                    <label key={u.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer transition">
                                        <input
                                            type="checkbox"
                                            checked={isAllCol || colAssignees.includes(u.id)}
                                            disabled={isAllCol}
                                            onChange={() => toggleColAssignee(u.id)}
                                            className="rounded text-blue-600 focus:ring-blue-500"
                                        />
                                        <div className="w-5 h-5 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-white text-[9px] font-bold flex-shrink-0">
                                            {u.avatar || u.name?.charAt(0)}
                                        </div>
                                        <span className="text-sm text-gray-700 dark:text-gray-200 truncate">{u.name}</span>
                                    </label>
                                ))}
                            </div>
                            <button onClick={commitEdit} className="w-full bg-blue-600 text-white text-sm py-1.5 rounded-lg hover:bg-blue-700 transition">
                                Salvar
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
