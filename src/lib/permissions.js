/**
 * Professional rank & permission system.
 *
 * Ranks are hierarchical (higher level = more power).
 * Each rank has base permissions. Admins can grant extra permissions per-member.
 */

// --- Rank definitions ---
export const RANKS = {
    founder: { level: 5, label: 'Fundador', color: '#f59e0b', icon: '👑', description: 'Controle total do grupo' },
    director: { level: 4, label: 'Diretor', color: '#8b5cf6', icon: '⭐', description: 'Gerencia membros e configurações' },
    manager: { level: 3, label: 'Gerente', color: '#3b82f6', icon: '🔧', description: 'Gerencia tarefas e colunas' },
    member: { level: 2, label: 'Membro', color: '#22c55e', icon: '👤', description: 'Cria tarefas e participa' },
    viewer: { level: 1, label: 'Observador', color: '#6b7280', icon: '👁', description: 'Somente visualização' },
};

export const RANK_ORDER = ['founder', 'director', 'manager', 'member', 'viewer'];

// --- Permission definitions ---
export const PERMISSIONS = {
    // Tasks
    task_create: 'Criar tarefas',
    task_edit_own: 'Editar próprias tarefas',
    task_edit_any: 'Editar qualquer tarefa',
    task_delete_own: 'Excluir próprias tarefas',
    task_delete_any: 'Excluir qualquer tarefa',
    task_move: 'Mover tarefas entre colunas',
    task_assign: 'Atribuir tarefas a membros',

    // Columns
    column_create: 'Criar colunas',
    column_edit: 'Editar colunas (nome, cor, WIP)',
    column_delete: 'Excluir colunas',

    // Chat
    chat_send: 'Enviar mensagens',
    chat_delete_own: 'Excluir próprias mensagens',
    chat_delete_any: 'Excluir qualquer mensagem',

    // Files
    file_upload: 'Upload de arquivos',
    file_delete_own: 'Excluir próprios arquivos',
    file_delete_any: 'Excluir qualquer arquivo',

    // Members
    member_invite: 'Convidar membros (por email)',
    member_remove: 'Remover membros',
    member_change_rank: 'Alterar patente de membros',

    // Group
    group_settings: 'Editar configurações do grupo',
    group_delete: 'Excluir o grupo',

    // AI
    ai_use: 'Usar assistente IA',
    ai_actions: 'IA executa ações (criar, mover, etc)',
};

// --- Base permissions per rank ---
const RANK_PERMISSIONS = {
    viewer: [
        'ai_use',
    ],
    member: [
        'task_create', 'task_edit_own', 'task_delete_own', 'task_move',
        'chat_send', 'chat_delete_own',
        'file_upload', 'file_delete_own',
        'ai_use',
    ],
    manager: [
        'task_create', 'task_edit_own', 'task_edit_any', 'task_delete_own', 'task_delete_any',
        'task_move', 'task_assign',
        'column_create', 'column_edit', 'column_delete',
        'chat_send', 'chat_delete_own', 'chat_delete_any',
        'file_upload', 'file_delete_own', 'file_delete_any',
        'ai_use', 'ai_actions',
    ],
    director: [
        'task_create', 'task_edit_own', 'task_edit_any', 'task_delete_own', 'task_delete_any',
        'task_move', 'task_assign',
        'column_create', 'column_edit', 'column_delete',
        'chat_send', 'chat_delete_own', 'chat_delete_any',
        'file_upload', 'file_delete_own', 'file_delete_any',
        'member_invite', 'member_remove', 'member_change_rank',
        'group_settings',
        'ai_use', 'ai_actions',
    ],
    founder: Object.keys(PERMISSIONS), // all permissions
};

/**
 * Get all effective permissions for a member.
 * Combines rank base permissions + any custom extras.
 */
export function getEffectivePermissions(member) {
    if (!member) return [];
    const rank = member.rank || 'viewer';
    const base = RANK_PERMISSIONS[rank] || [];
    const custom = member.customPermissions || [];
    return [...new Set([...base, ...custom])];
}

/**
 * Check if a member has a specific permission.
 */
export function hasPermission(member, permission) {
    return getEffectivePermissions(member).includes(permission);
}

/**
 * Check if user can manage another member (based on rank hierarchy).
 */
export function canManageMember(actor, target) {
    if (!actor || !target) return false;
    const actorLevel = RANKS[actor.rank]?.level || 0;
    const targetLevel = RANKS[target.rank]?.level || 0;
    return actorLevel > targetLevel;
}

/**
 * Get the list of ranks that an actor can assign to others.
 */
export function getAssignableRanks(actorRank) {
    const actorLevel = RANKS[actorRank]?.level || 0;
    return RANK_ORDER.filter((r) => RANKS[r].level < actorLevel);
}

/**
 * Get permission labels for display in UI.
 */
export function getPermissionLabel(perm) {
    return PERMISSIONS[perm] || perm;
}

/**
 * Get all permissions NOT included in a rank's base set (for custom overrides).
 */
export function getExtraPermissions(rank) {
    const base = new Set(RANK_PERMISSIONS[rank] || []);
    return Object.keys(PERMISSIONS).filter((p) => !base.has(p));
}
