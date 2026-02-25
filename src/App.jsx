import { useState, useCallback, useEffect } from 'react';
import { useAuth } from './contexts/AuthContext';
import { useTenant } from './contexts/TenantContext';
import { COLUMN_COLORS } from './lib/constants';

import AuthScreen from './components/auth/AuthScreen';
import GroupSelector from './components/groups/GroupSelector';
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import Toast from './components/ui/Toast';
import Dashboard from './components/dashboard/Dashboard';
import KanbanBoard from './components/kanban/KanbanBoard';
import TaskModal from './components/kanban/TaskModal';
import ChatModule from './components/chat/ChatModule';
import FileModule from './components/files/FileModule';
import SettingsModule from './components/settings/SettingsModule';
import AIAssistant from './components/ai/AIAssistant';
import FloatingAI from './components/ai/FloatingAI';
import CalendarView from './components/calendar/CalendarView';
import ListView from './components/list/ListView';
import Automations from './components/automations/Automations';

export default function App() {
    const { user, loading } = useAuth();
    const tenantCtx = useTenant();
    const { activeTenantId, can, myRank } = tenantCtx;

    const [view, setView] = useState('dashboard');
    const [modalConfig, setModalConfig] = useState({ isOpen: false, task: null, defaultColumnId: null });
    const [sidebarOpen, setSidebarOpen] = useState(false);

    // Auto-detect mobile
    const [isMobile, setIsMobile] = useState(() => window.innerWidth < 1024);
    useEffect(() => {
        const mq = window.matchMedia('(max-width: 1023px)');
        const handler = (e) => setIsMobile(e.matches);
        mq.addEventListener('change', handler);
        return () => mq.removeEventListener('change', handler);
    }, []);

    // Close sidebar when navigating on mobile
    const handleSetView = useCallback((v) => {
        setView(v);
        setSidebarOpen(false);
    }, []);

    // --- Kanban actions ---
    const openTaskModal = useCallback((task = null, defaultColumnId = null) => {
        setModalConfig({ isOpen: true, task, defaultColumnId });
    }, []);

    const closeTaskModal = useCallback(() => {
        setModalConfig({ isOpen: false, task: null, defaultColumnId: null });
    }, []);

    const saveTask = useCallback(async (taskData) => {
        if (!tenantCtx || !user) return;
        if (!can('task_create') && !taskData.id) {
            tenantCtx.addToast('Sem permissão para criar tarefas', 'error');
            return;
        }
        if (taskData.id && !can('task_edit_any')) {
            // Check if editing own task
            const existing = tenantCtx.tasks.find((t) => t.id === taskData.id);
            const isOwnTask = existing && (existing.createdBy === user.id || existing.assignee === user.id);
            if (!isOwnTask || !can('task_edit_own')) {
                tenantCtx.addToast('Sem permissão para editar esta tarefa', 'error');
                return;
            }
        }

        try {
            if (taskData.id) {
                const { id, ...rest } = taskData;
                await tenantCtx.updateItem('tasks', id, { ...rest, updatedAt: new Date().toISOString() });
                tenantCtx.logActivity(`editou a tarefa "${taskData.title}"`);
            } else {
                await tenantCtx.addItem('tasks', {
                    ...taskData,
                    createdBy: user.id,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                });
                tenantCtx.logActivity(`criou a tarefa "${taskData.title}"`);
            }
            closeTaskModal();
            tenantCtx.addToast('Salvo!', 'success');
        } catch (err) {
            console.error(err);
            tenantCtx.addToast('Erro ao salvar', 'error');
        }
    }, [tenantCtx, user, closeTaskModal, can]);

    const deleteTask = useCallback(async (id) => {
        const task = tenantCtx.tasks.find((t) => t.id === id);
        if (task?.createdBy === user?.id ? !can('task_delete_own') : !can('task_delete_any')) {
            tenantCtx.addToast('Sem permissão', 'error');
            return;
        }
        await tenantCtx.deleteItem('tasks', id);
        closeTaskModal();
        tenantCtx.logActivity('deletou uma tarefa');
        tenantCtx.addToast('Tarefa excluída', 'success');
    }, [tenantCtx, user, closeTaskModal, can]);

    const moveTask = useCallback(async (taskId, newStatus) => {
        if (!can('task_move')) return;
        await tenantCtx.updateItem('tasks', taskId, { status: newStatus });
    }, [tenantCtx, can]);

    const addColumn = useCallback(async (afterColumnId = null) => {
        if (!can('column_create')) {
            tenantCtx.addToast('Sem permissão', 'error');
            return;
        }
        const nextColor = COLUMN_COLORS[tenantCtx.columns.length % COLUMN_COLORS.length];
        let newOrder;
        if (afterColumnId) {
            const sorted = [...tenantCtx.columns].sort((a, b) => (a.order || 0) - (b.order || 0));
            const idx = sorted.findIndex((c) => c.id === afterColumnId);
            if (idx >= 0 && idx < sorted.length - 1) {
                newOrder = ((sorted[idx].order || 0) + (sorted[idx + 1].order || 0)) / 2;
            } else {
                newOrder = (sorted[sorted.length - 1]?.order || 0) + 1000;
            }
        } else {
            newOrder = tenantCtx.columns.length * 1000;
        }
        await tenantCtx.addItem('columns', {
            title: 'Nova Coluna', color: nextColor, wipLimit: 0, order: newOrder,
            assignees: [], allowAttachments: false,
        });
        tenantCtx.logActivity('criou uma coluna');
    }, [tenantCtx, can]);

    const updateColumn = useCallback(async (id, data) => {
        if (!can('column_edit')) return;
        await tenantCtx.updateItem('columns', id, data);
    }, [tenantCtx, can]);

    const deleteColumn = useCallback(async (id) => {
        if (!can('column_delete')) return;
        const tasksInColumn = tenantCtx.tasks.filter((t) => t.status === id);
        const remainingColumns = tenantCtx.columns.filter((c) => c.id !== id);

        const msg = tasksInColumn.length > 0
            ? `Esta coluna tem ${tasksInColumn.length} tarefa(s). Elas serão movidas para "${remainingColumns[0]?.title || '?'}". Continuar?`
            : 'Excluir coluna?';

        if (confirm(msg)) {
            // Migrate orphan tasks to first remaining column
            if (tasksInColumn.length > 0 && remainingColumns.length > 0) {
                for (const task of tasksInColumn) {
                    await tenantCtx.updateItem('tasks', task.id, { status: remainingColumns[0].id });
                }
            }
            await tenantCtx.deleteItem('columns', id);
            tenantCtx.logActivity('deletou uma coluna');
        }
    }, [tenantCtx, can]);

    const kanbanActions = { openTaskModal, moveTask, addColumn, updateColumn, deleteColumn, currentUserId: user?.id };

    // Derive isAdmin for components that still use a simple boolean
    const isAdmin = myRank === 'founder' || myRank === 'director';
    const userRole = myRank === 'founder' ? 'owner' : (myRank === 'director' ? 'admin' : myRank);

    // --- Loading ---
    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#f5f5f7] dark:bg-black">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                    <p className="text-gray-400">Conectando...</p>
                </div>
            </div>
        );
    }

    // --- Not logged in ---
    if (!user) return <AuthScreen />;

    // --- No group selected → Netflix screen ---
    if (!activeTenantId) return <GroupSelector />;

    // --- Main app ---
    return (
        <div className="flex h-screen overflow-hidden bg-[#f5f5f7] dark:bg-black text-gray-900 dark:text-gray-100 font-sans">
            {/* Toasts */}
            <div className="fixed top-4 right-4 z-[9999] pointer-events-none space-y-2">
                {tenantCtx?.toasts.map((t) => (
                    <div key={t.id} className="pointer-events-auto">
                        <Toast
                            message={t.message}
                            type={t.type}
                            onClose={() => tenantCtx.removeToast(t.id)}
                        />
                    </div>
                ))}
            </div>

            {/* Sidebar: desktop = icon rail, mobile = bottom tab bar */}
            {isMobile ? (
                <Sidebar view={view} setView={handleSetView} isMobile={true} />
            ) : (
                <>
                    {sidebarOpen && (
                        <div
                            className="fixed inset-0 bg-black/50 z-30 lg:hidden"
                            onClick={() => setSidebarOpen(false)}
                        />
                    )}
                    <div className={`fixed inset-y-0 left-0 z-40 lg:relative lg:z-auto transform transition-transform duration-200 ease-in-out ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
                        }`}>
                        <Sidebar view={view} setView={handleSetView} isMobile={false} />
                    </div>
                </>
            )}

            <main className="flex-1 flex flex-col h-full overflow-hidden relative">
                <Header
                    currentView={view}
                    onAddTask={can('task_create') ? () => openTaskModal() : undefined}
                    onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
                    onNavigate={handleSetView}
                    isMobile={isMobile}
                />

                <div className={`flex-1 overflow-y-auto p-4 lg:p-6 ${isMobile ? 'pb-24' : ''}`} key={view}>
                    {view === 'dashboard' && <Dashboard />}
                    {view === 'kanban' && (
                        <KanbanBoard
                            tasks={tenantCtx.tasks}
                            users={tenantCtx.members}
                            columns={tenantCtx.columns}
                            actions={kanbanActions}
                            userRole={userRole}
                        />
                    )}
                    {view === 'calendar' && <CalendarView onOpenTask={(t) => openTaskModal(t)} />}
                    {view === 'list' && <ListView onOpenTask={(t) => openTaskModal(t)} />}
                    {view === 'chat' && <ChatModule />}
                    {view === 'files' && <FileModule />}
                    {view === 'ai' && <AIAssistant />}
                    {view === 'automations' && <Automations />}
                    {view === 'settings' && <SettingsModule onClose={() => handleSetView('dashboard')} />}
                </div>
            </main>

            <TaskModal
                isOpen={modalConfig.isOpen}
                task={modalConfig.task}
                defaultColumnId={modalConfig.defaultColumnId}
                users={tenantCtx?.members || []}
                columns={tenantCtx?.columns || []}
                onClose={closeTaskModal}
                onSave={saveTask}
                onDelete={deleteTask}
                userRole={userRole}
            />

            {/* Floating AI Button (hidden on AI view) */}
            {view !== 'ai' && <FloatingAI />}
        </div>
    );
}
