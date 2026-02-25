import { useState, useEffect, useRef, useCallback } from 'react';
import { Trash2, Plus, X, Send, CheckSquare, Square, MessageCircle, Tag, Calendar, Clock, Timer, Paperclip, UploadCloud, Download, Users } from 'lucide-react';
import Modal from '../ui/Modal';
import { useAuth } from '../../contexts/AuthContext';
import { useTenant } from '../../contexts/TenantContext';
import { PRIORITIES, LABEL_PRESETS, formatBytes } from '../../lib/constants';
import { uploadFile, deleteStorageFile } from '../../lib/storage';
import TaskTimer from './TaskTimer';

export default function TaskModal({ isOpen, onClose, task, users, columns, onSave, onDelete, userRole, defaultColumnId }) {
    const { user } = useAuth();
    const { subscribeComments, addComment, activeTenantId, addToast } = useTenant();

    const [formData, setFormData] = useState({
        title: '', description: '', priority: 'medium', assignees: [], status: '',
        labels: [], dueDate: '', subtasks: [], estimated: 0, spent: 0, attachments: [],
    });
    const [activeTab, setActiveTab] = useState('details');
    const [comments, setComments] = useState([]);
    const [commentText, setCommentText] = useState('');
    const [newSubtask, setNewSubtask] = useState('');
    const [showAssigneeDropdown, setShowAssigneeDropdown] = useState(false);
    const [uploading, setUploading] = useState(false);
    const assigneeRef = useRef(null);
    const commentsEndRef = useRef(null);
    const fileInputRef = useRef(null);

    const isViewer = userRole === 'viewer';

    // Current column
    const currentColumn = columns.find((c) => c.id === formData.status);
    const showAttachments = currentColumn?.allowAttachments || (formData.attachments || []).length > 0;

    // Initialize form
    useEffect(() => {
        if (isOpen) {
            if (task) {
                setFormData({
                    title: task.title || '',
                    description: task.description || '',
                    priority: task.priority || 'medium',
                    assignees: task.assignees || (task.assignee ? [task.assignee] : []),
                    status: task.status || '',
                    labels: task.labels || [],
                    dueDate: task.dueDate || '',
                    subtasks: task.subtasks || [],
                    estimated: task.estimated || 0,
                    spent: task.spent || 0,
                    attachments: task.attachments || [],
                });
            } else {
                setFormData({
                    title: '', description: '', priority: 'medium',
                    assignees: [],
                    status: defaultColumnId || columns[0]?.id || '',
                    labels: [], dueDate: '', subtasks: [], estimated: 0, spent: 0,
                    attachments: [],
                });
            }
            setActiveTab('details');
            setComments([]);
            setCommentText('');
            setNewSubtask('');
            setShowAssigneeDropdown(false);
        }
    }, [isOpen, task, users, columns, defaultColumnId]);

    // Subscribe to comments when viewing a task
    useEffect(() => {
        if (!isOpen || !task?.id) return;
        const unsub = subscribeComments(task.id, setComments);
        return () => unsub();
    }, [isOpen, task?.id, subscribeComments]);

    // Auto scroll comments
    useEffect(() => {
        commentsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [comments]);

    // Close assignee dropdown on outside click
    useEffect(() => {
        const handler = (e) => {
            if (assigneeRef.current && !assigneeRef.current.contains(e.target)) {
                setShowAssigneeDropdown(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const set = (field) => (e) => setFormData((prev) => ({ ...prev, [field]: e.target.value }));

    // --- Multi-assignee ---
    const isAllAssigned = formData.assignees.includes('__all__');

    const toggleAssignee = (userId) => {
        if (isViewer) return;
        setFormData((prev) => {
            if (userId === '__all__') {
                return { ...prev, assignees: prev.assignees.includes('__all__') ? [] : ['__all__'] };
            }
            // Remove __all__ if picking individual
            let next = prev.assignees.filter((id) => id !== '__all__');
            if (next.includes(userId)) {
                next = next.filter((id) => id !== userId);
            } else {
                next = [...next, userId];
            }
            return { ...prev, assignees: next };
        });
    };

    const assigneeLabel = isAllAssigned
        ? 'Todos'
        : formData.assignees.length === 0
            ? 'Ninguém'
            : formData.assignees.length === 1
                ? users.find((u) => u.id === formData.assignees[0])?.name || '1 pessoa'
                : `${formData.assignees.length} pessoas`;

    // --- Label toggle ---
    const toggleLabel = (labelId) => {
        setFormData((prev) => ({
            ...prev,
            labels: prev.labels.includes(labelId)
                ? prev.labels.filter((l) => l !== labelId)
                : [...prev.labels, labelId],
        }));
    };

    // --- Subtask functions ---
    const addSubtask = () => {
        if (!newSubtask.trim()) return;
        setFormData((prev) => ({
            ...prev,
            subtasks: [...prev.subtasks, { id: `st_${Date.now()}`, text: newSubtask.trim(), done: false }],
        }));
        setNewSubtask('');
    };

    const toggleSubtask = (id) => {
        setFormData((prev) => ({
            ...prev,
            subtasks: prev.subtasks.map((s) => s.id === id ? { ...s, done: !s.done } : s),
        }));
    };

    const removeSubtask = (id) => {
        setFormData((prev) => ({
            ...prev,
            subtasks: prev.subtasks.filter((s) => s.id !== id),
        }));
    };

    // --- Attachments ---
    const handleAttachmentUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 100 * 1024 * 1024) {
            addToast('Arquivo muito grande (máx 100MB)', 'error');
            return;
        }
        setUploading(true);
        try {
            const fileId = `${Date.now()}-${Math.random().toString(36).substring(7)}`;
            const path = `tasks/${task?.id || 'new'}/attachments/${fileId}`;
            const { url, fullPath } = await uploadFile(activeTenantId, path, file);
            setFormData((prev) => ({
                ...prev,
                attachments: [...(prev.attachments || []), {
                    id: fileId, name: file.name, size: file.size, type: file.type,
                    url, storagePath: fullPath, uploadedAt: new Date().toISOString(),
                    uploaderId: user.id, uploaderName: user.name,
                }],
            }));
            addToast('Anexo adicionado!', 'success');
        } catch (err) {
            console.error('Attachment upload error:', err);
            addToast(`Erro ao anexar: ${err.code || err.message}`, 'error');
        } finally {
            setUploading(false);
            e.target.value = '';
        }
    };

    const removeAttachment = async (att) => {
        if (!confirm(`Remover "${att.name}"?`)) return;
        try {
            if (att.storagePath) await deleteStorageFile(att.storagePath);
        } catch (err) {
            console.warn('Could not delete from storage:', err);
        }
        setFormData((prev) => ({
            ...prev,
            attachments: (prev.attachments || []).filter((a) => a.id !== att.id),
        }));
        addToast('Anexo removido', 'success');
    };

    // --- Comments ---
    const handleAddComment = useCallback(async () => {
        if (!commentText.trim() || !task?.id) return;
        await addComment(task.id, {
            text: commentText.trim(),
            authorId: user.id,
            authorName: user.name,
            authorAvatar: user.avatar || user.name?.charAt(0).toUpperCase(),
        });
        setCommentText('');
    }, [commentText, task?.id, addComment, user]);

    const tabs = [
        { id: 'details', label: 'Detalhes', icon: Tag },
        { id: 'subtasks', label: 'Subtasks', icon: CheckSquare, count: formData.subtasks.length },
        ...(showAttachments ? [{ id: 'attachments', label: 'Anexos', icon: Paperclip, count: (formData.attachments || []).length }] : []),
        ...(task?.id ? [{ id: 'timer', label: 'Timer', icon: Timer }] : []),
        ...(task?.id ? [{ id: 'comments', label: 'Comentários', icon: MessageCircle, count: comments.length }] : []),
    ];

    const footer = (
        <>
            <div>
                {task && !isViewer && (
                    <button
                        onClick={() => { if (confirm('Excluir esta tarefa?')) onDelete(task.id); }}
                        className="px-4 py-2 bg-red-100 hover:bg-red-200 text-red-600 rounded-lg transition flex items-center gap-2 text-sm font-medium"
                    >
                        <Trash2 size={16} />
                        Excluir
                    </button>
                )}
            </div>
            <div className="flex gap-3">
                <button onClick={onClose} className="px-4 py-2 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition text-sm font-medium">
                    Cancelar
                </button>
                {!isViewer && (
                    <button
                        onClick={() => onSave({ ...task, ...formData })}
                        disabled={!formData.title.trim()}
                        className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg shadow-lg shadow-blue-500/30 transition active:scale-95 text-sm disabled:opacity-50"
                    >
                        Salvar
                    </button>
                )}
            </div>
        </>
    );

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={task ? 'Editar Tarefa' : 'Nova Tarefa'} footer={footer} wide>
            {/* Tabs */}
            <div className="flex gap-1 mb-5 bg-gray-100 dark:bg-gray-800 p-1 rounded-lg overflow-x-auto">
                {tabs.map((t) => {
                    const Icon = t.icon;
                    return (
                        <button
                            key={t.id}
                            onClick={() => setActiveTab(t.id)}
                            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition flex-1 justify-center whitespace-nowrap ${activeTab === t.id
                                ? 'bg-white dark:bg-gray-700 shadow-sm text-blue-600 dark:text-blue-400'
                                : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                                }`}
                        >
                            <Icon size={14} />
                            {t.label}
                            {t.count > 0 && (
                                <span className="bg-blue-100 dark:bg-blue-900/30 text-blue-600 text-[10px] font-bold px-1.5 rounded-full">
                                    {t.count}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            {/* ====== TAB: Details ====== */}
            {activeTab === 'details' && (
                <div className="space-y-4">
                    {/* Title */}
                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Título</label>
                        <input
                            className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-gray-900 dark:text-white dark:bg-gray-800 focus:ring-2 focus:ring-blue-500 outline-none transition text-sm"
                            value={formData.title}
                            onChange={set('title')}
                            placeholder="Ex: Atualizar Documentação"
                            disabled={isViewer}
                            autoFocus
                        />
                    </div>

                    {/* Priority + Assignee + Status */}
                    <div className="grid grid-cols-3 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Prioridade</label>
                            <select
                                className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm text-gray-900 dark:text-white dark:bg-gray-800 focus:ring-2 focus:ring-blue-500 outline-none"
                                value={formData.priority}
                                onChange={set('priority')}
                                disabled={isViewer}
                            >
                                {Object.entries(PRIORITIES).map(([k, v]) => (
                                    <option key={k} value={k}>{v.label}</option>
                                ))}
                            </select>
                        </div>

                        {/* Multi-assignee dropdown */}
                        <div ref={assigneeRef} className="relative">
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Responsável</label>
                            <button
                                type="button"
                                onClick={() => !isViewer && setShowAssigneeDropdown((v) => !v)}
                                disabled={isViewer}
                                className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm text-left text-gray-900 dark:text-white dark:bg-gray-800 focus:ring-2 focus:ring-blue-500 outline-none flex items-center justify-between"
                            >
                                <span className="truncate flex items-center gap-1.5">
                                    <Users size={14} className="text-gray-400 flex-shrink-0" />
                                    {assigneeLabel}
                                </span>
                                <svg className={`w-4 h-4 text-gray-400 transition ${showAssigneeDropdown ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                            </button>

                            {showAssigneeDropdown && (
                                <div className="absolute z-50 top-full mt-1 left-0 right-0 bg-white dark:bg-[#111111] border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl max-h-52 overflow-y-auto animate-fade-in">
                                    {/* Todos */}
                                    <label className="flex items-center gap-2 px-3 py-2 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer transition border-b border-gray-100 dark:border-gray-800">
                                        <input type="checkbox" checked={isAllAssigned} onChange={() => toggleAssignee('__all__')} className="rounded text-blue-600 focus:ring-blue-500" />
                                        <span className="text-sm font-medium text-blue-600">Todos</span>
                                    </label>
                                    {users.map((u) => (
                                        <label key={u.id} className="flex items-center gap-2 px-3 py-2 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer transition">
                                            <input
                                                type="checkbox"
                                                checked={isAllAssigned || formData.assignees.includes(u.id)}
                                                disabled={isAllAssigned}
                                                onChange={() => toggleAssignee(u.id)}
                                                className="rounded text-blue-600 focus:ring-blue-500"
                                            />
                                            <div className="w-5 h-5 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-white text-[9px] font-bold flex-shrink-0">
                                                {u.avatar || u.name?.charAt(0)}
                                            </div>
                                            <span className="text-sm text-gray-700 dark:text-gray-200 truncate">{u.name}</span>
                                        </label>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Coluna</label>
                            <select
                                className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm text-gray-900 dark:text-white dark:bg-gray-800 focus:ring-2 focus:ring-blue-500 outline-none"
                                value={formData.status}
                                onChange={set('status')}
                                disabled={isViewer}
                            >
                                {columns.map((c) => (
                                    <option key={c.id} value={c.id}>{c.title}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Due date + Time */}
                    <div className="grid grid-cols-3 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                                <Calendar size={10} className="inline mr-1" />
                                Prazo
                            </label>
                            <input
                                type="date"
                                className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm text-gray-900 dark:text-white dark:bg-gray-800 focus:ring-2 focus:ring-blue-500 outline-none"
                                value={formData.dueDate}
                                onChange={set('dueDate')}
                                disabled={isViewer}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                                <Clock size={10} className="inline mr-1" />
                                Estimativa (h)
                            </label>
                            <input
                                type="number"
                                min="0"
                                className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm text-gray-900 dark:text-white dark:bg-gray-800 focus:ring-2 focus:ring-blue-500 outline-none"
                                value={formData.estimated}
                                onChange={(e) => setFormData((prev) => ({ ...prev, estimated: Number(e.target.value) || 0 }))}
                                disabled={isViewer}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                                <Clock size={10} className="inline mr-1" />
                                Gasto (h)
                            </label>
                            <input
                                type="number"
                                min="0"
                                className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm text-gray-900 dark:text-white dark:bg-gray-800 focus:ring-2 focus:ring-blue-500 outline-none"
                                value={formData.spent}
                                onChange={(e) => setFormData((prev) => ({ ...prev, spent: Number(e.target.value) || 0 }))}
                                disabled={isViewer}
                            />
                        </div>
                    </div>

                    {/* Labels */}
                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Labels</label>
                        <div className="flex flex-wrap gap-2">
                            {LABEL_PRESETS.map((l) => {
                                const active = formData.labels.includes(l.id);
                                return (
                                    <button
                                        key={l.id}
                                        onClick={() => !isViewer && toggleLabel(l.id)}
                                        disabled={isViewer}
                                        className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${active
                                            ? 'text-white shadow-md scale-105'
                                            : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:scale-105'
                                            }`}
                                        style={active ? { backgroundColor: l.color } : {}}
                                    >
                                        {l.name}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Description */}
                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Descrição</label>
                        <textarea
                            className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm text-gray-900 dark:text-white dark:bg-gray-800 focus:ring-2 focus:ring-blue-500 outline-none h-24 resize-none"
                            value={formData.description}
                            onChange={set('description')}
                            placeholder="Detalhes adicionais..."
                            disabled={isViewer}
                        />
                    </div>
                </div>
            )}

            {/* ====== TAB: Timer ====== */}
            {activeTab === 'timer' && task?.id && (
                <div className="space-y-4">
                    <TaskTimer
                        spent={formData.spent}
                        onTimeUpdate={(newSpent) => setFormData((prev) => ({ ...prev, spent: newSpent }))}
                        disabled={isViewer}
                    />
                    <div className="grid grid-cols-2 gap-3">
                        <div className="bg-white dark:bg-gray-800 rounded-lg p-3 border border-gray-200 dark:border-gray-700">
                            <div className="text-xs font-bold text-gray-400 uppercase mb-1">Estimado</div>
                            <div className="text-xl font-bold text-gray-800 dark:text-white">{formData.estimated || 0}h</div>
                        </div>
                        <div className="bg-white dark:bg-gray-800 rounded-lg p-3 border border-gray-200 dark:border-gray-700">
                            <div className="text-xs font-bold text-gray-400 uppercase mb-1">Gasto</div>
                            <div className={`text-xl font-bold ${formData.spent > formData.estimated && formData.estimated > 0 ? 'text-red-500' : 'text-emerald-500'}`}>
                                {(formData.spent || 0).toFixed(2)}h
                            </div>
                        </div>
                    </div>
                    {formData.estimated > 0 && (
                        <div>
                            <div className="flex justify-between text-xs text-gray-500 mb-1">
                                <span>Progresso de tempo</span>
                                <span>{Math.min(100, Math.round((formData.spent / formData.estimated) * 100))}%</span>
                            </div>
                            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                                <div
                                    className={`h-2 rounded-full transition-all ${formData.spent > formData.estimated ? 'bg-red-500' : 'bg-emerald-500'}`}
                                    style={{ width: `${Math.min(100, (formData.spent / formData.estimated) * 100)}%` }}
                                />
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* ====== TAB: Subtasks ====== */}
            {activeTab === 'subtasks' && (
                <div className="space-y-3">
                    {/* Add subtask */}
                    {!isViewer && (
                        <div className="flex gap-2">
                            <input
                                className="flex-1 border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm dark:bg-gray-800 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                                placeholder="Nova subtarefa..."
                                value={newSubtask}
                                onChange={(e) => setNewSubtask(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && addSubtask()}
                            />
                            <button
                                onClick={addSubtask}
                                disabled={!newSubtask.trim()}
                                className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
                            >
                                <Plus size={16} />
                            </button>
                        </div>
                    )}

                    {/* Subtask list */}
                    {formData.subtasks.length === 0 ? (
                        <p className="text-sm text-gray-400 text-center py-6">Nenhuma subtarefa.</p>
                    ) : (
                        <div className="space-y-1 max-h-64 overflow-y-auto">
                            {formData.subtasks.map((st) => (
                                <div
                                    key={st.id}
                                    className={`flex items-center gap-2 p-2.5 rounded-lg transition group ${st.done ? 'bg-green-50 dark:bg-green-900/10' : 'bg-gray-50 dark:bg-gray-800'
                                        }`}
                                >
                                    <button onClick={() => !isViewer && toggleSubtask(st.id)} disabled={isViewer}>
                                        {st.done ? (
                                            <CheckSquare size={18} className="text-green-500" />
                                        ) : (
                                            <Square size={18} className="text-gray-400" />
                                        )}
                                    </button>
                                    <span className={`flex-1 text-sm ${st.done ? 'line-through text-gray-400' : 'text-gray-800 dark:text-white'}`}>
                                        {st.text}
                                    </span>
                                    {!isViewer && (
                                        <button
                                            onClick={() => removeSubtask(st.id)}
                                            className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-600 transition"
                                        >
                                            <X size={14} />
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Progress */}
                    {formData.subtasks.length > 0 && (
                        <div className="flex items-center gap-3 pt-2">
                            <div className="flex-1 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-green-500 rounded-full transition-all duration-300"
                                    style={{ width: `${(formData.subtasks.filter((s) => s.done).length / formData.subtasks.length) * 100}%` }}
                                />
                            </div>
                            <span className="text-xs font-bold text-gray-500">
                                {formData.subtasks.filter((s) => s.done).length}/{formData.subtasks.length}
                            </span>
                        </div>
                    )}
                </div>
            )}

            {/* ====== TAB: Attachments ====== */}
            {activeTab === 'attachments' && (
                <div className="space-y-3">
                    {!isViewer && (
                        <div>
                            <input type="file" className="hidden" ref={fileInputRef} onChange={handleAttachmentUpload} />
                            <button
                                onClick={() => fileInputRef.current?.click()}
                                disabled={uploading}
                                className="w-full flex items-center justify-center gap-2 py-3 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl text-sm font-medium text-gray-500 hover:text-blue-600 hover:border-blue-400 transition disabled:opacity-50"
                            >
                                <UploadCloud size={18} />
                                {uploading ? 'Enviando...' : 'Anexar arquivo (máx 100MB)'}
                            </button>
                        </div>
                    )}

                    {(formData.attachments || []).length === 0 ? (
                        <p className="text-sm text-gray-400 text-center py-6">Nenhum anexo.</p>
                    ) : (
                        <div className="space-y-2 max-h-64 overflow-y-auto">
                            {(formData.attachments || []).map((att) => (
                                <div key={att.id} className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-xl group">
                                    <Paperclip size={16} className="text-blue-500 flex-shrink-0" />
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-gray-800 dark:text-white truncate">{att.name}</p>
                                        <p className="text-[10px] text-gray-400">{formatBytes(att.size)} · {att.uploaderName}</p>
                                    </div>
                                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition">
                                        <a
                                            href={att.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition"
                                        >
                                            <Download size={14} />
                                        </a>
                                        {!isViewer && (
                                            <button
                                                onClick={() => removeAttachment(att)}
                                                className="p-1.5 hover:bg-red-100 dark:hover:bg-red-900/30 text-red-500 rounded-lg transition"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* ====== TAB: Comments ====== */}
            {activeTab === 'comments' && task?.id && (
                <div className="flex flex-col h-72">
                    {/* Comments list */}
                    <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                        {comments.length === 0 && (
                            <p className="text-sm text-gray-400 text-center py-6">Nenhum comentário ainda.</p>
                        )}
                        {comments.map((c) => (
                            <div key={c.id} className="flex gap-2.5">
                                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0 mt-0.5">
                                    {c.authorAvatar || '?'}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-baseline gap-2">
                                        <span className="text-sm font-bold text-gray-800 dark:text-white">{c.authorName}</span>
                                        <span className="text-[10px] text-gray-400">
                                            {new Date(c.createdAt).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                    </div>
                                    <p className="text-sm text-gray-600 dark:text-gray-300 mt-0.5 leading-relaxed">{c.text}</p>
                                </div>
                            </div>
                        ))}
                        <div ref={commentsEndRef} />
                    </div>

                    {/* Comment input */}
                    {!isViewer && (
                        <div className="flex gap-2 mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
                            <input
                                className="flex-1 border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm dark:bg-gray-800 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                                placeholder="Escrever comentário..."
                                value={commentText}
                                onChange={(e) => setCommentText(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleAddComment()}
                            />
                            <button
                                onClick={handleAddComment}
                                disabled={!commentText.trim()}
                                className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
                            >
                                <Send size={16} />
                            </button>
                        </div>
                    )}
                </div>
            )}
        </Modal>
    );
}
