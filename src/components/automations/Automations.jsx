import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { Zap, Plus, Trash2, Play, Pause, ChevronDown, AlertTriangle, CheckCircle2, ArrowRight, Clock, Bell } from 'lucide-react';
import { useTenant } from '../../contexts/TenantContext';
import { PRIORITIES } from '../../lib/constants';

const TRIGGER_TYPES = [
    { id: 'task_moved', label: 'Tarefa movida para coluna', icon: '📋' },
    { id: 'task_overdue', label: 'Tarefa ficou atrasada', icon: '⏰' },
    { id: 'task_created', label: 'Nova tarefa criada', icon: '✨' },
    { id: 'task_assigned', label: 'Tarefa atribuída', icon: '👤' },
];

const ACTION_TYPES = [
    { id: 'set_priority', label: 'Alterar prioridade', icon: '🔴' },
    { id: 'assign_to', label: 'Atribuir para', icon: '👤' },
    { id: 'add_label', label: 'Adicionar label', icon: '🏷️' },
    { id: 'notify', label: 'Enviar notificação', icon: '🔔' },
    { id: 'move_column', label: 'Mover para coluna', icon: '📋' },
];

export default function Automations() {
    const { tasks, columns, members, updateItem, addNotification, addToast, can } = useTenant();

    const [automations, setAutomations] = useState(() => {
        try {
            const saved = localStorage.getItem('nexus_automations');
            return saved ? JSON.parse(saved) : [];
        } catch { return []; }
    });

    const [showCreate, setShowCreate] = useState(false);
    const [newRule, setNewRule] = useState({
        name: '',
        trigger: 'task_moved',
        triggerValue: '',
        action: 'set_priority',
        actionValue: '',
        enabled: true,
    });

    // Persist automations
    useEffect(() => {
        localStorage.setItem('nexus_automations', JSON.stringify(automations));
    }, [automations]);

    // Run automations engine
    const prevTasksRef = useRef(null);
    useEffect(() => {
        if (!prevTasksRef.current) {
            prevTasksRef.current = tasks;
            return;
        }
        const prevTasks = prevTasksRef.current;
        prevTasksRef.current = tasks;

        const enabledRules = automations.filter((a) => a.enabled);
        if (enabledRules.length === 0) return;

        for (const rule of enabledRules) {
            for (const task of tasks) {
                const prev = prevTasks.find((t) => t.id === task.id);

                // Trigger: task_moved
                if (rule.trigger === 'task_moved' && prev && prev.status !== task.status && task.status === rule.triggerValue) {
                    executeAction(rule, task);
                }

                // Trigger: task_overdue
                if (rule.trigger === 'task_overdue' && task.dueDate) {
                    const now = new Date();
                    const due = new Date(task.dueDate);
                    const lastCol = columns[columns.length - 1];
                    if (due < now && task.status !== lastCol?.id) {
                        // Only fire if task just became overdue (within last 30 sec)
                        const diff = now.getTime() - due.getTime();
                        if (diff > 0 && diff < 30000) {
                            executeAction(rule, task);
                        }
                    }
                }

                // Trigger: task_created (new task not in prev)
                if (rule.trigger === 'task_created' && !prev) {
                    executeAction(rule, task);
                }

                // Trigger: task_assigned
                if (rule.trigger === 'task_assigned' && prev && !prev.assignee && task.assignee) {
                    executeAction(rule, task);
                }
            }
        }
    }, [tasks]);

    const executeAction = useCallback(async (rule, task) => {
        try {
            switch (rule.action) {
                case 'set_priority':
                    if (rule.actionValue && task.priority !== rule.actionValue) {
                        await updateItem('tasks', task.id, { priority: rule.actionValue });
                    }
                    break;
                case 'assign_to':
                    if (rule.actionValue && task.assignee !== rule.actionValue) {
                        await updateItem('tasks', task.id, { assignee: rule.actionValue });
                    }
                    break;
                case 'add_label':
                    if (rule.actionValue && !(task.labels || []).includes(rule.actionValue)) {
                        await updateItem('tasks', task.id, { labels: [...(task.labels || []), rule.actionValue] });
                    }
                    break;
                case 'notify':
                    addNotification(`⚡ Automação "${rule.name}": ${task.title}`);
                    break;
                case 'move_column':
                    if (rule.actionValue && task.status !== rule.actionValue) {
                        await updateItem('tasks', task.id, { status: rule.actionValue });
                    }
                    break;
            }
        } catch (err) {
            console.error('Automation error:', err);
        }
    }, [updateItem, addNotification]);

    const addAutomation = () => {
        if (!newRule.name.trim()) {
            addToast('Dê um nome à automação', 'error');
            return;
        }
        setAutomations((prev) => [...prev, { ...newRule, id: Date.now().toString() }]);
        setNewRule({ name: '', trigger: 'task_moved', triggerValue: '', action: 'set_priority', actionValue: '', enabled: true });
        setShowCreate(false);
        addToast('Automação criada!', 'success');
    };

    const deleteAutomation = (id) => {
        if (confirm('Excluir automação?')) {
            setAutomations((prev) => prev.filter((a) => a.id !== id));
        }
    };

    const toggleAutomation = (id) => {
        setAutomations((prev) => prev.map((a) => a.id === id ? { ...a, enabled: !a.enabled } : a));
    };

    const getTriggerLabel = (id) => TRIGGER_TYPES.find((t) => t.id === id)?.label || id;
    const getActionLabel = (id) => ACTION_TYPES.find((a) => a.id === id)?.label || id;

    return (
        <div className="max-w-4xl mx-auto space-y-6 animate-fade-in pb-10">
            {/* Hero */}
            <div className="bg-gradient-to-r from-amber-500 to-orange-500 rounded-xl p-6 text-white">
                <div className="flex items-center gap-3 mb-2">
                    <Zap size={24} />
                    <h2 className="text-2xl font-bold">Automações</h2>
                </div>
                <p className="opacity-90 text-sm">Crie regras para automatizar ações no seu projeto. As automações rodam automaticamente quando as condições são atendidas.</p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4">
                <div className="bg-white dark:bg-[#0a0a0a] rounded-xl p-4 border border-gray-200 dark:border-[#1a1a1a]">
                    <div className="text-2xl font-bold dark:text-white">{automations.length}</div>
                    <div className="text-xs text-gray-500">Total</div>
                </div>
                <div className="bg-white dark:bg-[#0a0a0a] rounded-xl p-4 border border-gray-200 dark:border-[#1a1a1a]">
                    <div className="text-2xl font-bold text-green-500">{automations.filter((a) => a.enabled).length}</div>
                    <div className="text-xs text-gray-500">Ativas</div>
                </div>
                <div className="bg-white dark:bg-[#0a0a0a] rounded-xl p-4 border border-gray-200 dark:border-[#1a1a1a]">
                    <div className="text-2xl font-bold text-gray-400">{automations.filter((a) => !a.enabled).length}</div>
                    <div className="text-xs text-gray-500">Pausadas</div>
                </div>
            </div>

            {/* Create button */}
            {can('task_create') && (
                <button
                    onClick={() => setShowCreate(!showCreate)}
                    className="w-full flex items-center justify-center gap-2 p-3 bg-white dark:bg-[#0a0a0a] border-2 border-dashed border-gray-300 dark:border-[#1a1a1a] rounded-xl hover:border-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/10 transition text-gray-500 hover:text-amber-600 font-medium text-sm"
                >
                    <Plus size={16} />
                    Nova Automação
                </button>
            )}

            {/* Create form */}
            {showCreate && (
                <div className="bg-white dark:bg-[#0a0a0a] rounded-xl p-6 border border-gray-200 dark:border-[#1a1a1a] shadow-lg space-y-4 animate-fade-in">
                    <h3 className="font-bold dark:text-white text-sm">Criar Automação</h3>

                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Nome</label>
                        <input
                            className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm dark:text-white dark:bg-[#111111] focus:ring-2 focus:ring-amber-500 outline-none"
                            placeholder="Ex: Auto-priorizar urgentes"
                            value={newRule.name}
                            onChange={(e) => setNewRule({ ...newRule, name: e.target.value })}
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Trigger */}
                        <div className="space-y-3">
                            <div className="flex items-center gap-2 text-xs font-bold text-amber-500 uppercase">
                                <Zap size={12} /> Quando...
                            </div>
                            <select
                                className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm dark:text-white dark:bg-[#111111]"
                                value={newRule.trigger}
                                onChange={(e) => setNewRule({ ...newRule, trigger: e.target.value, triggerValue: '' })}
                            >
                                {TRIGGER_TYPES.map((t) => (
                                    <option key={t.id} value={t.id}>{t.icon} {t.label}</option>
                                ))}
                            </select>
                            {newRule.trigger === 'task_moved' && (
                                <select
                                    className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm dark:text-white dark:bg-[#111111]"
                                    value={newRule.triggerValue}
                                    onChange={(e) => setNewRule({ ...newRule, triggerValue: e.target.value })}
                                >
                                    <option value="">Selecione a coluna...</option>
                                    {columns.map((c) => (
                                        <option key={c.id} value={c.id}>{c.title}</option>
                                    ))}
                                </select>
                            )}
                        </div>

                        {/* Action */}
                        <div className="space-y-3">
                            <div className="flex items-center gap-2 text-xs font-bold text-blue-500 uppercase">
                                <ArrowRight size={12} /> Então...
                            </div>
                            <select
                                className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm dark:text-white dark:bg-[#111111]"
                                value={newRule.action}
                                onChange={(e) => setNewRule({ ...newRule, action: e.target.value, actionValue: '' })}
                            >
                                {ACTION_TYPES.map((a) => (
                                    <option key={a.id} value={a.id}>{a.icon} {a.label}</option>
                                ))}
                            </select>
                            {newRule.action === 'set_priority' && (
                                <select
                                    className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm dark:text-white dark:bg-[#111111]"
                                    value={newRule.actionValue}
                                    onChange={(e) => setNewRule({ ...newRule, actionValue: e.target.value })}
                                >
                                    <option value="">Selecione a prioridade...</option>
                                    {Object.entries(PRIORITIES).map(([k, v]) => (
                                        <option key={k} value={k}>{v.label}</option>
                                    ))}
                                </select>
                            )}
                            {newRule.action === 'assign_to' && (
                                <select
                                    className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm dark:text-white dark:bg-[#111111]"
                                    value={newRule.actionValue}
                                    onChange={(e) => setNewRule({ ...newRule, actionValue: e.target.value })}
                                >
                                    <option value="">Selecione o membro...</option>
                                    {members.map((m) => (
                                        <option key={m.id} value={m.id}>{m.name}</option>
                                    ))}
                                </select>
                            )}
                            {newRule.action === 'move_column' && (
                                <select
                                    className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm dark:text-white dark:bg-[#111111]"
                                    value={newRule.actionValue}
                                    onChange={(e) => setNewRule({ ...newRule, actionValue: e.target.value })}
                                >
                                    <option value="">Selecione a coluna...</option>
                                    {columns.map((c) => (
                                        <option key={c.id} value={c.id}>{c.title}</option>
                                    ))}
                                </select>
                            )}
                            {newRule.action === 'add_label' && (
                                <input
                                    className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm dark:text-white dark:bg-[#111111]"
                                    placeholder="Nome da label"
                                    value={newRule.actionValue}
                                    onChange={(e) => setNewRule({ ...newRule, actionValue: e.target.value })}
                                />
                            )}
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            onClick={() => setShowCreate(false)}
                            className="px-4 py-2 text-sm text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition"
                        >
                            Cancelar
                        </button>
                        <button
                            onClick={addAutomation}
                            className="px-4 py-2 text-sm bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-lg transition shadow-md"
                        >
                            Criar Automação
                        </button>
                    </div>
                </div>
            )}

            {/* Automations list */}
            <div className="space-y-3">
                {automations.length === 0 && (
                    <div className="text-center py-12 text-gray-400">
                        <Zap size={40} className="mx-auto mb-3 opacity-30" />
                        <p className="font-medium">Nenhuma automação criada</p>
                        <p className="text-sm">Crie regras para automatizar tarefas repetitivas</p>
                    </div>
                )}
                {automations.map((auto) => (
                    <div
                        key={auto.id}
                        className={`bg-white dark:bg-[#0a0a0a] rounded-xl p-4 border transition ${auto.enabled
                            ? 'border-amber-200 dark:border-amber-800/50'
                            : 'border-gray-200 dark:border-[#1a1a1a] opacity-60'
                            }`}
                    >
                        <div className="flex items-start justify-between">
                            <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                    <Zap size={14} className={auto.enabled ? 'text-amber-500' : 'text-gray-400'} />
                                    <span className="font-bold dark:text-white text-sm">{auto.name}</span>
                                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${auto.enabled ? 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-500 dark:bg-[#141414]'}`}>
                                        {auto.enabled ? 'Ativa' : 'Pausada'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2 text-xs text-gray-500 flex-wrap">
                                    <span className="bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 px-2 py-1 rounded font-medium">
                                        Quando: {getTriggerLabel(auto.trigger)}
                                        {auto.triggerValue && (
                                            <span className="ml-1 opacity-70">
                                                → {columns.find((c) => c.id === auto.triggerValue)?.title || auto.triggerValue}
                                            </span>
                                        )}
                                    </span>
                                    <ArrowRight size={12} className="text-gray-400" />
                                    <span className="bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 px-2 py-1 rounded font-medium">
                                        Então: {getActionLabel(auto.action)}
                                        {auto.actionValue && (
                                            <span className="ml-1 opacity-70">
                                                → {members.find((m) => m.id === auto.actionValue)?.name ||
                                                    columns.find((c) => c.id === auto.actionValue)?.title ||
                                                    PRIORITIES[auto.actionValue]?.label ||
                                                    auto.actionValue}
                                            </span>
                                        )}
                                    </span>
                                </div>
                            </div>
                            <div className="flex items-center gap-1 ml-3">
                                <button
                                    onClick={() => toggleAutomation(auto.id)}
                                    className={`p-2 rounded-lg transition ${auto.enabled ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-900/20' : 'text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'}`}
                                    title={auto.enabled ? 'Pausar' : 'Ativar'}
                                >
                                    {auto.enabled ? <Pause size={14} /> : <Play size={14} />}
                                </button>
                                <button
                                    onClick={() => deleteAutomation(auto.id)}
                                    className="p-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition"
                                    title="Excluir"
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
