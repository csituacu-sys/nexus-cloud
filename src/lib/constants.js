// Column background colors
export const COLUMN_COLORS = [
    'bg-gray-100 dark:bg-gray-800',
    'bg-red-100 dark:bg-red-900/30',
    'bg-orange-100 dark:bg-orange-900/30',
    'bg-amber-100 dark:bg-amber-900/30',
    'bg-yellow-100 dark:bg-yellow-900/30',
    'bg-lime-100 dark:bg-lime-900/30',
    'bg-green-100 dark:bg-green-900/30',
    'bg-emerald-100 dark:bg-emerald-900/30',
    'bg-teal-100 dark:bg-teal-900/30',
    'bg-cyan-100 dark:bg-cyan-900/30',
    'bg-sky-100 dark:bg-sky-900/30',
    'bg-blue-100 dark:bg-blue-900/30',
    'bg-indigo-100 dark:bg-indigo-900/30',
    'bg-violet-100 dark:bg-violet-900/30',
    'bg-purple-100 dark:bg-purple-900/30',
    'bg-fuchsia-100 dark:bg-fuchsia-900/30',
    'bg-pink-100 dark:bg-pink-900/30',
    'bg-rose-100 dark:bg-rose-900/30',
];

// Chat channels
export const CHANNELS = [
    { id: 'general', name: 'Geral', type: 'public' },
    { id: 'projects', name: 'Projetos', type: 'public' },
];

// Sidebar navigation items
export const NAV_ITEMS = [
    { id: 'dashboard', icon: 'LayoutDashboard', label: 'Dashboard' },
    { id: 'kanban', icon: 'Trello', label: 'Kanban' },
    { id: 'calendar', icon: 'Calendar', label: 'Calendário' },
    { id: 'list', icon: 'List', label: 'Lista' },
    { id: 'chat', icon: 'MessageSquare', label: 'Chat' },
    { id: 'files', icon: 'Folder', label: 'Arquivos' },
    { id: 'ai', icon: 'Bot', label: 'Nexus AI' },
    { id: 'automations', icon: 'Zap', label: 'Automações' },
    { id: 'settings', icon: 'Settings', label: 'Configurações' },
];

// Priority labels
export const PRIORITIES = {
    low: { label: 'Baixa', color: 'bg-blue-100 text-blue-600', dot: 'bg-blue-500' },
    medium: { label: 'Média', color: 'bg-yellow-100 text-yellow-700', dot: 'bg-yellow-500' },
    high: { label: 'Alta', color: 'bg-red-100 text-red-600', dot: 'bg-red-500' },
    critical: { label: 'Crítica', color: 'bg-red-200 text-red-800', dot: 'bg-red-700' },
};

// Label presets for tasks
export const LABEL_PRESETS = [
    { id: 'bug', name: 'Bug', color: '#ef4444' },
    { id: 'feature', name: 'Feature', color: '#8b5cf6' },
    { id: 'improvement', name: 'Melhoria', color: '#3b82f6' },
    { id: 'design', name: 'Design', color: '#ec4899' },
    { id: 'docs', name: 'Docs', color: '#14b8a6' },
    { id: 'urgent', name: 'Urgente', color: '#f97316' },
    { id: 'backend', name: 'Backend', color: '#6366f1' },
    { id: 'frontend', name: 'Frontend', color: '#06b6d4' },
];

/**
 * Format bytes to human-readable string.
 */
export function formatBytes(bytes) {
    if (!+bytes) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

/**
 * Check if a date is overdue (past today).
 */
export function isOverdue(dateStr) {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return d < today;
}

/**
 * Format date to short readable string.
 */
export function formatDate(dateStr) {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}
