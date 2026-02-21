import { useState, useRef, useEffect, useCallback } from 'react';
import { Sparkles, Send, Zap, FileText, AlertTriangle, Shield, Loader, RefreshCw, Trash2 } from 'lucide-react';
import { useTenant } from '../../contexts/TenantContext';
import { useAuth } from '../../contexts/AuthContext';
import { chatWithAI, initModel, onModelStatusChange, resetModel } from '../../lib/localai';
import { LABEL_PRESETS, COLUMN_COLORS } from '../../lib/constants';
import { RANKS } from '../../lib/permissions';
import { sanitizeMessage } from '../../lib/sanitize';

export default function AIAssistant({ mini = false }) {
    const { user } = useAuth();
    const tenantCtx = useTenant();
    const {
        tasks, columns, members, myRank, myPermissions, can,
        addItem, updateItem, deleteItem, addToast, logActivity,
        inviteByEmail, updateMemberRank,
    } = tenantCtx;

    // Session storage key scoped to tenant
    const sessionKey = `nexus_ai_chat_${tenantCtx.activeTenantId || 'global'}`;

    const [msgs, setMsgs] = useState(() => {
        try {
            const saved = sessionStorage.getItem(sessionKey);
            return saved ? JSON.parse(saved) : [];
        } catch { return []; }
    });
    const [input, setInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [aiStatus, setAiStatus] = useState({ state: 'idle', progress: 0, error: null });
    const [pendingActions, setPendingActions] = useState(null); // { actions, response, safeActions, destructiveActions }
    const scrollRef = useRef(null);

    useEffect(() => {
        const unsub = onModelStatusChange((status) => setAiStatus(status));
        return unsub;
    }, []);

    useEffect(() => { initModel(); }, []);

    // Welcome message — only if no saved session
    useEffect(() => {
        if (msgs.length > 0) return;
        const rankInfo = RANKS[myRank];
        if (aiStatus.state === 'ready') {
            setMsgs([{
                sender: 'ai',
                text: `🤖 **Nexus AI Online!**\n\n${rankInfo?.icon} Você é **${rankInfo?.label}**. Posso te ajudar com qualquer coisa sobre o projeto!\n\nExemplos:\n• "Quais tarefas estão atrasadas?"\n• "Crie uma tarefa para corrigir o bug de login"\n• "Faça um relatório do projeto"\n• "Mova a tarefa X para Concluído"`,
            }]);
        }
    }, [aiStatus.state, myRank]);

    // Persist messages to sessionStorage
    useEffect(() => {
        try {
            sessionStorage.setItem(sessionKey, JSON.stringify(msgs));
        } catch { /* storage full, ignore */ }
    }, [msgs, sessionKey]);

    useEffect(() => {
        scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [msgs, isTyping]);

    // Execute actions
    const executeActions = useCallback(async (actions) => {
        const results = [];

        // Global permission check: ai_actions
        if (!can('ai_actions') && !can('task_create')) {
            // At minimum allow basic task ops for members
        }

        for (const action of actions) {
            try {
                if (action.type === 'create_task') {
                    if (!can('task_create')) { results.push('⛔ Sem permissão para criar tarefas'); continue; }
                    // Resolve column: targetColumn name → id, or columnId, or first column
                    let colId = columns[0]?.id;
                    if (action.targetColumn) {
                        const col = columns.find((c) => c.title.toLowerCase().includes(action.targetColumn.toLowerCase()));
                        if (col) colId = col.id;
                    } else if (action.columnId) {
                        const col = columns.find((c) => c.id === action.columnId);
                        if (col) colId = col.id;
                    }
                    // Resolve assignee name → id
                    let assigneeId = action.assignee || '';
                    if (action.assigneeName) {
                        const member = members.find((m) => m.name.toLowerCase().includes(action.assigneeName.toLowerCase()));
                        if (member) assigneeId = member.id;
                    }
                    await addItem('tasks', {
                        title: action.title || 'Nova Tarefa', description: action.description || '',
                        priority: action.priority || 'medium',
                        labels: (action.labels || []).filter((l) => LABEL_PRESETS.some((p) => p.id === l)),
                        dueDate: action.dueDate || '', assignee: assigneeId,
                        status: colId, subtasks: [], estimated: 0, spent: 0,
                        createdBy: user?.id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
                    });
                    const colName = columns.find((c) => c.id === colId)?.title || '';
                    logActivity(`IA criou tarefa "${action.title}"${colName ? ` em "${colName}"` : ''}`);
                    results.push(`✅ Tarefa "${action.title}" criada${colName ? ` em "${colName}"` : ''}`);
                }
                else if (action.type === 'move_task') {
                    if (!can('task_move')) { results.push('⛔ Sem permissão para mover tarefas'); continue; }
                    if (!action.taskTitle) { results.push('⚠️ Nome da tarefa não especificado'); continue; }
                    const task = tasks.find((t) => t.title.toLowerCase().includes(action.taskTitle.toLowerCase()));
                    const col = action.targetColumn ? columns.find((c) => c.title.toLowerCase().includes(action.targetColumn.toLowerCase())) : null;
                    if (task && col) {
                        await updateItem('tasks', task.id, { status: col.id });
                        logActivity(`IA moveu "${task.title}" para "${col.title}"`);
                        results.push(`✅ "${task.title}" → ${col.title}`);
                    } else if (!task) { results.push(`⚠️ Tarefa "${action.taskTitle}" não encontrada`); }
                    else { results.push(`⚠️ Coluna "${action.targetColumn}" não encontrada`); }
                }
                else if (action.type === 'update_task') {
                    if (!can('task_edit_any') && !can('task_edit_own')) { results.push('⛔ Sem permissão para editar tarefas'); continue; }
                    if (!action.taskTitle) { results.push('⚠️ Nome da tarefa não especificado'); continue; }
                    const task = tasks.find((t) => t.title.toLowerCase().includes(action.taskTitle.toLowerCase()));
                    if (task && action.fields) {
                        // Sanitize fields
                        const safe = {};
                        if (action.fields.priority) safe.priority = action.fields.priority;
                        if (action.fields.dueDate) safe.dueDate = action.fields.dueDate;
                        if (action.fields.description !== undefined) safe.description = action.fields.description;
                        if (action.fields.title) safe.title = action.fields.title;
                        safe.updatedAt = new Date().toISOString();
                        await updateItem('tasks', task.id, safe);
                        logActivity(`IA atualizou "${task.title}"`);
                        results.push(`✅ "${task.title}" atualizada`);
                    } else if (!task) { results.push(`⚠️ Tarefa "${action.taskTitle}" não encontrada`); }
                    else { results.push('⚠️ Nenhum campo para atualizar'); }
                }
                else if (action.type === 'delete_task') {
                    if (!can('task_delete_any') && !can('task_delete_own')) { results.push('⛔ Sem permissão para deletar tarefas'); continue; }
                    if (!action.taskTitle) { results.push('⚠️ Nome da tarefa não especificado'); continue; }
                    const task = tasks.find((t) => t.title.toLowerCase().includes(action.taskTitle.toLowerCase()));
                    if (task) {
                        await deleteItem('tasks', task.id);
                        logActivity(`IA deletou "${task.title}"`);
                        results.push(`✅ "${task.title}" deletada`);
                    } else { results.push(`⚠️ Tarefa "${action.taskTitle}" não encontrada`); }
                }
                else if (action.type === 'assign_task') {
                    if (!can('task_assign') && !can('task_edit_any')) { results.push('⛔ Sem permissão para atribuir tarefas'); continue; }
                    if (!action.taskTitle) { results.push('⚠️ Nome da tarefa não especificado'); continue; }
                    const task = tasks.find((t) => t.title.toLowerCase().includes(action.taskTitle.toLowerCase()));
                    if (!task) { results.push(`⚠️ Tarefa "${action.taskTitle}" não encontrada`); continue; }
                    if (!action.assigneeName || action.assigneeName.toLowerCase() === 'ninguém' || action.assigneeName.toLowerCase() === 'ninguem') {
                        await updateItem('tasks', task.id, { assignee: '', updatedAt: new Date().toISOString() });
                        results.push(`✅ "${task.title}" — responsável removido`);
                    } else {
                        const member = members.find((m) => m.name.toLowerCase().includes(action.assigneeName.toLowerCase()));
                        if (member) {
                            await updateItem('tasks', task.id, { assignee: member.id, updatedAt: new Date().toISOString() });
                            logActivity(`IA atribuiu "${task.title}" a ${member.name}`);
                            results.push(`✅ "${task.title}" → ${member.name}`);
                        } else { results.push(`⚠️ Membro "${action.assigneeName}" não encontrado`); }
                    }
                }
                else if (action.type === 'add_column') {
                    if (!can('column_create')) { results.push('⛔ Sem permissão para criar colunas'); continue; }
                    const color = COLUMN_COLORS[columns.length % COLUMN_COLORS.length];
                    await addItem('columns', { title: action.title || 'Nova Coluna', color, wipLimit: 0, order: columns.length * 1000 });
                    logActivity(`IA criou coluna "${action.title}"`);
                    results.push(`✅ Coluna "${action.title}" criada`);
                }
                else if (action.type === 'delete_column') {
                    if (!can('column_delete')) { results.push('⛔ Sem permissão para deletar colunas'); continue; }
                    if (!action.columnTitle) { results.push('⚠️ Nome da coluna não especificado'); continue; }
                    const col = columns.find((c) => c.title.toLowerCase().includes(action.columnTitle.toLowerCase()));
                    if (col) {
                        await deleteItem('columns', col.id);
                        results.push(`✅ Coluna "${col.title}" deletada`);
                    } else { results.push(`⚠️ Coluna "${action.columnTitle}" não encontrada`); }
                }
                else if (action.type === 'invite_member') {
                    if (!can('member_invite')) { results.push('⛔ Sem permissão para convidar'); continue; }
                    if (!action.email) { results.push('⚠️ Email não especificado'); continue; }
                    await inviteByEmail(action.email, action.rank || 'member');
                    results.push(`✅ Convite para ${action.email}`);
                }
                else if (action.type === 'change_rank') {
                    if (!can('member_change_rank')) { results.push('⛔ Sem permissão para alterar patentes'); continue; }
                    if (!action.memberName) { results.push('⚠️ Nome do membro não especificado'); continue; }
                    const member = members.find((m) => m.name.toLowerCase().includes(action.memberName.toLowerCase()));
                    if (member) {
                        await updateMemberRank(member.id, action.newRank);
                        results.push(`✅ ${member.name} → ${RANKS[action.newRank]?.label || action.newRank}`);
                    } else { results.push(`⚠️ Membro "${action.memberName}" não encontrado`); }
                }
                else {
                    results.push(`⚠️ Ação desconhecida: ${action.type}`);
                }
            } catch (err) {
                console.error('[Nexus AI] Action error:', err);
                results.push(`❌ Erro: ${err.message}`);
            }
        }
        return results;
    }, [tasks, columns, members, can, addItem, updateItem, deleteItem, logActivity, inviteByEmail, updateMemberRank, user]);

    const DESTRUCTIVE_TYPES = ['delete_task', 'delete_column'];

    const handleSend = useCallback(async () => {
        if (!input.trim() || isTyping) return;
        const sanitizedInput = sanitizeMessage(input);
        const userMsg = { sender: 'user', text: sanitizedInput };
        const newMsgs = [...msgs, userMsg];
        setMsgs(newMsgs);
        setInput('');
        setIsTyping(true);

        try {
            const context = {
                tasks, columns, members,
                userRank: myRank, userPermissions: myPermissions,
                userName: user?.name || 'Usuário',
            };
            const response = await chatWithAI(newMsgs, context);

            if (response.actions?.length > 0) {
                const destructive = response.actions.filter((a) => DESTRUCTIVE_TYPES.includes(a.type));
                const safe = response.actions.filter((a) => !DESTRUCTIVE_TYPES.includes(a.type));

                // Execute safe actions immediately
                let safeResults = [];
                if (safe.length > 0) safeResults = await executeActions(safe);

                if (destructive.length > 0) {
                    // Show confirmation for destructive actions
                    const labels = destructive.map((a) =>
                        a.type === 'delete_task' ? `🗑️ Deletar tarefa "${a.taskTitle}"`
                            : `🗑️ Deletar coluna "${a.columnTitle}"`
                    );
                    const confirmMsg = `${response.message}\n\n---\n⚠️ **Ações destrutivas pendentes:**\n${labels.join('\n')}\n\n_Clique em **Confirmar** para executar ou **Cancelar** para ignorar._`;

                    if (safeResults.length > 0) {
                        setMsgs((prev) => [...prev, { sender: 'ai', text: `**Ações executadas:**\n${safeResults.join('\n')}` }]);
                    }
                    setMsgs((prev) => [...prev, { sender: 'ai', text: confirmMsg }]);
                    setPendingActions(destructive);
                } else {
                    const fullMessage = safeResults.length > 0
                        ? `${response.message}\n\n---\n**Ações executadas:**\n${safeResults.join('\n')}`
                        : response.message;
                    setMsgs((prev) => [...prev, { sender: 'ai', text: fullMessage }]);
                }
            } else {
                setMsgs((prev) => [...prev, { sender: 'ai', text: response.message }]);
            }
        } catch (err) {
            setMsgs((prev) => [...prev, { sender: 'ai', text: `❌ ${err.message}` }]);
        } finally {
            setIsTyping(false);
        }
    }, [input, isTyping, msgs, tasks, columns, members, myRank, myPermissions, user, executeActions]);

    const handleConfirmPending = useCallback(async () => {
        if (!pendingActions) return;
        const results = await executeActions(pendingActions);
        setMsgs((prev) => [...prev, { sender: 'ai', text: `**Ações executadas:**\n${results.join('\n')}` }]);
        setPendingActions(null);
    }, [pendingActions, executeActions]);

    const handleCancelPending = useCallback(() => {
        setMsgs((prev) => [...prev, { sender: 'ai', text: '↩️ Ações destrutivas canceladas pelo usuário.' }]);
        setPendingActions(null);
    }, []);

    const handleClearChat = useCallback(() => {
        setMsgs([]);
        setPendingActions(null);
        try { sessionStorage.removeItem(sessionKey); } catch { }
    }, [sessionKey]);

    const quickActions = [
        { label: 'Relatório', icon: FileText, prompt: 'Faça um relatório completo do projeto' },
        { label: 'Atrasadas', icon: AlertTriangle, prompt: 'Quais tarefas estão atrasadas?' },
        { label: 'Priorizar', icon: Zap, prompt: 'Analise o backlog e sugira prioridades' },
    ];

    const rankInfo = RANKS[myRank];
    const isReady = aiStatus.state === 'ready';
    const isLoading = aiStatus.state === 'loading';

    return (
        <div className={`flex flex-col h-full bg-white dark:bg-[#0a0a0a] ${mini ? '' : 'rounded-xl shadow-lg border border-gray-200 dark:border-[#1a1a1a]'} overflow-hidden ${mini ? '' : 'animate-fade-in'}`}>
            {/* Header */}
            <div className="p-3 bg-gradient-to-r from-indigo-600 via-purple-600 to-fuchsia-600 text-white flex items-center gap-3">
                <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center">
                    <Sparkles size={16} />
                </div>
                <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-sm">Nexus AI</h3>
                    <p className="text-[10px] opacity-70">Assistente Inteligente</p>
                </div>
                <div className="flex items-center gap-1.5 text-[10px]">
                    {!mini && (
                        <span className="flex items-center gap-1 bg-white/10 px-2 py-1 rounded-full">
                            <Shield size={10} />
                            {rankInfo?.icon} {rankInfo?.label}
                        </span>
                    )}
                    {isLoading && (
                        <span className="flex items-center gap-1 bg-yellow-500/30 px-2 py-1 rounded-full">
                            <Loader size={10} className="animate-spin" />
                            Conectando...
                        </span>
                    )}
                    {isReady && (
                        <span className="flex items-center gap-1 bg-emerald-500/30 px-2 py-1 rounded-full">
                            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full" />
                            Online
                        </span>
                    )}
                    {msgs.length > 1 && (
                        <button
                            onClick={handleClearChat}
                            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition"
                            title="Limpar conversa"
                        >
                            <Trash2 size={12} />
                        </button>
                    )}
                </div>
            </div>

            {/* Loading bar */}
            {isLoading && (
                <div className="h-1 bg-gray-200 dark:bg-[#141414]">
                    <div className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-300 animate-pulse" style={{ width: '80%' }} />
                </div>
            )}

            {/* Quick Actions */}
            {isReady && msgs.length <= 1 && !mini && (
                <div className="p-3 border-b border-gray-200 dark:border-[#1a1a1a] flex gap-2 overflow-x-auto">
                    {quickActions.map((qa) => {
                        const Icon = qa.icon;
                        return (
                            <button key={qa.label} onClick={() => setInput(qa.prompt)}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-full text-xs font-medium hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition whitespace-nowrap">
                                <Icon size={12} /> {qa.label}
                            </button>
                        );
                    })}
                </div>
            )}

            {/* Messages */}
            <div className="flex-1 p-3 space-y-3 overflow-y-auto">
                {msgs.map((m, i) => (
                    <div key={i} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[85%] rounded-2xl p-3 text-sm shadow-sm whitespace-pre-wrap leading-relaxed ${m.sender === 'user'
                            ? 'bg-indigo-600 text-white rounded-tr-sm'
                            : 'bg-gray-50 dark:bg-[#111111] dark:text-gray-200 border border-gray-200 dark:border-[#1a1a1a] rounded-tl-sm'}`}>
                            {m.text}
                        </div>
                    </div>
                ))}
                {isTyping && (
                    <div className="flex items-center gap-2 text-gray-400 text-xs ml-2">
                        <div className="flex gap-1">
                            <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                            <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                            <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                        Pensando...
                    </div>
                )}
                {/* Destructive action confirmation */}
                {pendingActions && (
                    <div className="mx-1 mb-2 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl animate-fade-in">
                        <div className="flex gap-2">
                            <button
                                onClick={handleConfirmPending}
                                className="flex-1 py-2 bg-red-600 text-white text-xs font-bold rounded-lg hover:bg-red-700 transition"
                            >
                                Confirmar Exclusão
                            </button>
                            <button
                                onClick={handleCancelPending}
                                className="flex-1 py-2 bg-gray-200 dark:bg-[#141414] text-gray-700 dark:text-gray-300 text-xs font-bold rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition"
                            >
                                Cancelar
                            </button>
                        </div>
                    </div>
                )}
                <div ref={scrollRef} />
            </div>

            {/* Input */}
            <div className="p-2 border-t border-gray-200 dark:border-[#1a1a1a] bg-white dark:bg-[#0a0a0a]">
                <div className="flex gap-2 items-end bg-gray-50 dark:bg-[#111111] rounded-xl p-1.5 border border-transparent focus-within:border-indigo-500 transition">
                    <textarea
                        className="flex-1 bg-transparent outline-none dark:text-white text-sm resize-none max-h-20 py-1.5 px-2"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                        placeholder={isReady ? 'Pergunte qualquer coisa...' : 'Conectando...'}
                        rows={1}
                        disabled={!isReady || isTyping}
                    />
                    <button onClick={handleSend} disabled={!input.trim() || isTyping || !isReady}
                        className={`p-2 rounded-lg transition-all ${input.trim() && !isTyping && isReady
                            ? 'bg-indigo-600 text-white shadow-md hover:bg-indigo-700'
                            : 'bg-gray-200 dark:bg-[#141414] text-gray-400 cursor-not-allowed'}`}>
                        <Send size={16} />
                    </button>
                </div>
            </div>
        </div>
    );
}
