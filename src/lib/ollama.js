/**
 * Ollama local AI client — rank-aware.
 */

const OLLAMA_URL = import.meta.env.VITE_OLLAMA_URL || 'http://localhost:11434';
const MODEL = import.meta.env.VITE_OLLAMA_MODEL || 'phi3.5';

/**
 * Build a system prompt that injects project context AND user permissions.
 */
export function buildSystemPrompt(context) {
    const { tasks, columns, members, userRank, userPermissions, userName } = context;

    const colSummary = columns
        .map((c) => `  - "${c.title}" (id: ${c.id}) → ${tasks.filter((t) => t.status === c.id).length} tarefas`)
        .join('\n');

    const memberList = members.map((m) => `  - ${m.name} (id: ${m.id}, patente: ${m.rank}, email: ${m.email})`).join('\n');

    const taskList = tasks.slice(0, 30).map((t) => {
        const col = columns.find((c) => c.id === t.status);
        const assignee = members.find((m) => m.id === t.assignee);
        const labels = (t.labels || []).join(', ');
        return `  - "${t.title}" | prioridade: ${t.priority} | coluna: ${col?.title || '?'} | responsável: ${assignee?.name || 'ninguém'} | labels: ${labels || 'nenhuma'} | prazo: ${t.dueDate || 'sem prazo'}`;
    }).join('\n');

    const actionTypes = [];
    if (userPermissions.includes('task_create')) {
        actionTypes.push('- { "type": "create_task", "title": "...", "description": "...", "priority": "low|medium|high", "labels": ["bug","feature",...], "dueDate": "YYYY-MM-DD", "columnId": "id_da_coluna", "assignee": "id_do_membro" }');
    }
    if (userPermissions.includes('task_move')) {
        actionTypes.push('- { "type": "move_task", "taskTitle": "título exato", "targetColumn": "nome da coluna" }');
    }
    if (userPermissions.includes('task_edit_any')) {
        actionTypes.push('- { "type": "update_task", "taskTitle": "título exato", "fields": { "priority": "high", "labels": [...], "dueDate": "...", "assignee": "..." } }');
    }
    if (userPermissions.includes('task_delete_any')) {
        actionTypes.push('- { "type": "delete_task", "taskTitle": "título exato" }');
    }
    if (userPermissions.includes('column_create')) {
        actionTypes.push('- { "type": "add_column", "title": "nome da coluna" }');
    }
    if (userPermissions.includes('column_delete')) {
        actionTypes.push('- { "type": "delete_column", "columnTitle": "nome da coluna" }');
    }
    if (userPermissions.includes('member_invite')) {
        actionTypes.push('- { "type": "invite_member", "email": "email@ex.com", "rank": "member|manager|director" }');
    }
    if (userPermissions.includes('member_change_rank')) {
        actionTypes.push('- { "type": "change_rank", "memberName": "nome", "newRank": "member|manager|director|viewer" }');
    }

    return `Você é o Nexus AI, assistente inteligente de gestão de projetos.
Responda SEMPRE em português brasileiro.
Responda SEMPRE com um JSON válido com esta estrutura:
{
  "message": "sua resposta ao usuário em texto",
  "actions": []
}

O campo "actions" é um array de ações a executar. Se não precisa, use [].

=== QUEM ESTÁ FALANDO ===
Usuário: ${userName}
Patente: ${userRank}
Permissões: ${userPermissions.join(', ')}

IMPORTANTE: Só execute ações que estejam nas permissões do usuário.
Se o usuário pedir algo que não tem permissão, explique educadamente.

=== AÇÕES DISPONÍVEIS ===
${actionTypes.length > 0 ? actionTypes.join('\n') : '(nenhuma ação disponível — patente de observador)'}

Labels válidas: bug, feature, improvement, design, docs, urgent, backend, frontend.
Prioridades: low, medium, high.
Patentes: founder, director, manager, member, viewer.

=== CONTEXTO DO PROJETO ===

Colunas:
${colSummary || '  (nenhuma)'}

Membros:
${memberList || '  (nenhum)'}

Tarefas (até 30):
${taskList || '  (nenhuma)'}

=== FIM DO CONTEXTO ===

Sempre responda baseado nos dados reais acima. Seja conciso e útil.
Quando criar tarefas, sugira valores inteligentes (prioridade, labels, prazo).
Quando o usuário perguntar sobre o projeto, analise os dados e dê insights.`;
}

/**
 * Check if Ollama is available.
 */
export async function checkOllamaStatus() {
    try {
        const res = await fetch(`${OLLAMA_URL}/api/tags`, { signal: AbortSignal.timeout(3000) });
        if (!res.ok) return { online: false, models: [] };
        const data = await res.json();
        const models = (data.models || []).map((m) => m.name);
        return { online: true, models };
    } catch {
        return { online: false, models: [] };
    }
}

/**
 * Send a chat message to Ollama.
 */
export async function chatWithOllama(messages, context) {
    const systemPrompt = buildSystemPrompt(context);

    const ollamaMessages = [
        { role: 'system', content: systemPrompt },
        ...messages.map((m) => ({
            role: m.sender === 'user' ? 'user' : 'assistant',
            content: m.text,
        })),
    ];

    const res = await fetch(`${OLLAMA_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            model: MODEL,
            messages: ollamaMessages,
            stream: false,
            format: 'json',
            options: {
                temperature: 0.3,
                num_predict: 1024,
            },
        }),
    });

    if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Ollama error ${res.status}: ${errText}`);
    }

    const data = await res.json();
    const rawContent = data.message?.content || '{}';

    try {
        const parsed = JSON.parse(rawContent);
        return {
            message: parsed.message || 'Sem resposta.',
            actions: Array.isArray(parsed.actions) ? parsed.actions : [],
        };
    } catch {
        return { message: rawContent, actions: [] };
    }
}
