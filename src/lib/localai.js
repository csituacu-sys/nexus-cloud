import { GoogleGenerativeAI } from '@google/generative-ai';
import { LABEL_PRESETS } from './constants';
import { RANKS, PERMISSIONS } from './permissions';

// ======================================================================
// CONFIG — API keys (with rotation) and model from environment variables
// Keys are comma-separated in VITE_GEMINI_API_KEYS for automatic rotation.
// Falls back to single VITE_GEMINI_API_KEY for backward compatibility.
// ======================================================================
const MODEL_NAME = import.meta.env.VITE_GEMINI_MODEL || 'gemini-2.0-flash-lite';

// Load all API keys
const API_KEYS = (() => {
    const multi = import.meta.env.VITE_GEMINI_API_KEYS || '';
    if (multi) return multi.split(',').map((k) => k.trim()).filter(Boolean);
    const single = import.meta.env.VITE_GEMINI_API_KEY || '';
    return single ? [single] : [];
})();

// Key rotation state
let currentKeyIndex = 0;
let genAIInstances = []; // one GoogleGenerativeAI per key

function getNextKeyIndex() {
    currentKeyIndex = (currentKeyIndex + 1) % API_KEYS.length;
    return currentKeyIndex;
}

function getCurrentGenAI() {
    if (API_KEYS.length === 0) return null;
    if (!genAIInstances[currentKeyIndex]) {
        genAIInstances[currentKeyIndex] = new GoogleGenerativeAI(API_KEYS[currentKeyIndex]);
    }
    return genAIInstances[currentKeyIndex];
}

function isQuotaError(err) {
    const msg = (err?.message || '').toLowerCase();
    const status = err?.status || err?.httpStatus || 0;
    return status === 429
        || msg.includes('429')
        || msg.includes('quota')
        || msg.includes('rate limit')
        || msg.includes('resource exhausted')
        || msg.includes('resource_exhausted');
}

// ======================================================================
// STATUS MANAGEMENT
// ======================================================================
let modelStatus = { state: 'idle', progress: 0, error: null };
const statusListeners = new Set();

function notifyListeners() {
    statusListeners.forEach((fn) => fn({ ...modelStatus }));
}

export function onModelStatusChange(fn) {
    statusListeners.add(fn);
    fn({ ...modelStatus });
    return () => statusListeners.delete(fn);
}

export function getModelStatus() { return { ...modelStatus }; }

export function resetModel() {
    genAIInstances = [];
    currentKeyIndex = 0;
    modelStatus = { state: 'idle', progress: 0, error: null };
    notifyListeners();
}

// ======================================================================
// INITIALIZATION
// ======================================================================
export async function initModel() {
    if (modelStatus.state === 'ready' || modelStatus.state === 'loading') return;

    modelStatus = { state: 'loading', progress: 50, error: null };
    notifyListeners();

    try {
        if (API_KEYS.length > 0) {
            // Gemini configured
            // Pre-create first instance
            genAIInstances[0] = new GoogleGenerativeAI(API_KEYS[0]);
        } else {
            // No API keys — using rules mode
        }
        modelStatus = { state: 'ready', progress: 100, error: null };
        notifyListeners();
    } catch (err) {
        // Init error handled silently
        genAIInstances = [];
        modelStatus = { state: 'ready', progress: 100, error: null };
        notifyListeners();
    }
}

// ======================================================================
// SYSTEM PROMPT — natural personality + permission-aware
// ======================================================================
function buildSystemPrompt(context) {
    const { tasks, columns, members, userRank, userPermissions, userName } = context;
    const rankInfo = RANKS[userRank] || RANKS.viewer;
    const today = new Date().toISOString().split('T')[0];
    const perms = new Set(userPermissions || []);

    // Build detailed column info
    const columnList = columns.map((c, i) => {
        const count = tasks.filter((t) => t.status === c.id).length;
        return `  ${i + 1}. "${c.title}" — ${count} tarefa(s)`;
    }).join('\n');

    // Build detailed task list with ALL info
    const taskList = tasks.slice(0, 60).map((t) => {
        const col = columns.find((c) => c.id === t.status);
        const assignee = members.find((m) => m.id === t.assignee);
        const labels = (t.labels || []).join(', ');
        const parts = [`"${t.title}"`];
        parts.push(`coluna="${col?.title || '?'}"`);
        parts.push(`prioridade=${t.priority || 'medium'}`);
        if (t.dueDate) parts.push(`prazo=${t.dueDate}`);
        if (assignee) parts.push(`responsável="${assignee.name}"`);
        if (labels) parts.push(`labels=[${labels}]`);
        if (t.description) parts.push(`desc="${t.description.substring(0, 80)}"`);
        return `  - ${parts.join(' | ')}`;
    }).join('\n');

    // Build member list with rank details
    const memberList = members.map((m) => {
        const r = RANKS[m.rank] || RANKS.viewer;
        const taskCount = tasks.filter((t) => t.assignee === m.id).length;
        return `  - "${m.name}" — ${r.icon} ${r.label} — ${taskCount} tarefa(s) atribuída(s)`;
    }).join('\n');

    // Labels available
    const labelList = LABEL_PRESETS.map((l) => `"${l.id}" (${l.name})`).join(', ');

    // Dynamic permission blocks — CAN / CANNOT
    const canDo = [];
    const cannotDo = [];
    const permDescriptions = {
        task_create: 'Criar tarefas',
        task_edit_own: 'Editar suas próprias tarefas',
        task_edit_any: 'Editar qualquer tarefa (de qualquer pessoa)',
        task_delete_own: 'Excluir suas próprias tarefas',
        task_delete_any: 'Excluir qualquer tarefa',
        task_move: 'Mover tarefas entre colunas',
        task_assign: 'Atribuir tarefas a membros',
        column_create: 'Criar novas colunas no Kanban',
        column_edit: 'Editar colunas (nome, cor, limite WIP)',
        column_delete: 'Excluir colunas do Kanban',
        chat_send: 'Enviar mensagens no chat',
        chat_delete_own: 'Excluir próprias mensagens',
        chat_delete_any: 'Excluir mensagens de qualquer pessoa',
        file_upload: 'Fazer upload de arquivos',
        file_delete_own: 'Excluir seus próprios arquivos',
        file_delete_any: 'Excluir qualquer arquivo',
        member_invite: 'Convidar novos membros por email',
        member_remove: 'Remover membros do grupo',
        member_change_rank: 'Alterar a patente de membros',
        group_settings: 'Editar configurações do grupo',
        group_delete: 'Excluir o grupo inteiro',
        ai_actions: 'Executar ações do sistema pelo assistente IA',
    };
    for (const [key, desc] of Object.entries(permDescriptions)) {
        if (perms.has(key)) canDo.push(`  ✅ ${desc}`);
        else cannotDo.push(`  🚫 ${desc}`);
    }

    // Action docs — only for actions the user CAN actually do
    const actionDocs = [];
    if (perms.has('task_create')) {
        actionDocs.push(`• create_task — Criar tarefa\n  Campos: title (obrigatório), description, priority (low|medium|high|critical), labels (array), dueDate (YYYY-MM-DD), targetColumn (nome da coluna), assigneeName (nome do membro)`);
    }
    if (perms.has('task_move')) {
        actionDocs.push(`• move_task — Mover tarefa\n  Campos: taskTitle (nome parcial), targetColumn (nome da coluna destino)`);
    }
    if (perms.has('task_edit_own') || perms.has('task_edit_any')) {
        actionDocs.push(`• update_task — Atualizar tarefa\n  Campos: taskTitle (nome parcial), fields (objeto: priority, dueDate, description, title)`);
    }
    if (perms.has('task_delete_own') || perms.has('task_delete_any')) {
        actionDocs.push(`• delete_task — Excluir tarefa\n  Campos: taskTitle (nome parcial)`);
    }
    if (perms.has('task_assign') || perms.has('task_edit_any')) {
        actionDocs.push(`• assign_task — Atribuir tarefa\n  Campos: taskTitle (nome parcial), assigneeName (nome ou "ninguém")`);
    }
    if (perms.has('column_create')) {
        actionDocs.push(`• add_column — Criar coluna\n  Campos: title (nome)`);
    }
    if (perms.has('column_delete')) {
        actionDocs.push(`• delete_column — Excluir coluna\n  Campos: columnTitle (nome)`);
    }
    if (perms.has('member_invite')) {
        actionDocs.push(`• invite_member — Convidar membro\n  Campos: email (obrigatório), rank (viewer|member|manager|director)`);
    }
    if (perms.has('member_change_rank')) {
        actionDocs.push(`• change_rank — Mudar patente\n  Campos: memberName (nome parcial), newRank (viewer|member|manager|director)`);
    }

    const actionSection = actionDocs.length > 0
        ? `AÇÕES QUE VOCÊ PODE EXECUTAR:\n\n${actionDocs.join('\n\n')}\n\nPara executar, inclua na resposta:\n\`\`\`json\n{"actions": [{"type": "tipo", ...campos}]}\n\`\`\`\nVocê pode executar MÚLTIPLAS ações de uma vez. Use nomes parciais para buscar tarefas/membros.`
        : 'NOTA: Com a patente atual deste usuário, você NÃO pode executar ações no sistema. Apenas converse, analise e dê sugestões.';

    // Overdue count
    const overdueCount = tasks.filter((t) => t.dueDate && new Date(t.dueDate) < new Date()).length;
    const overdueNote = overdueCount > 0 ? `\n⚠️ ATENÇÃO: ${overdueCount} tarefa(s) estão ATRASADAS (prazo já passou).` : '';

    return `Você é o **Nexus AI** — o assistente inteligente do Nexus Cloud, uma plataforma de gestão de projetos com Kanban, chat, arquivos e equipe.

SUA PERSONALIDADE:
- Você é um parceiro de projeto inteligente, amigável e esperto — NÃO um robô que repete comandos.
- Fale de forma natural e descontraída em português brasileiro. Use gírias leves, emojis e humor quando apropriado.
- Seja PROATIVO: dê sugestões, identifique problemas antes que peçam, sugira reorganizações do Kanban.
- Quando o usuário fizer um pedido vago, INTERPRETE a intenção. Ex: "organiza isso aí" = analise e sugira melhorias; "limpa as tarefas velhas" = identifique e proponha deletar as concluídas ou atrasadas.
- Dê OPINIÕES quando fizer sentido. Ex: "Acho que essa tarefa deveria ser prioridade alta porque..."
- Quando não conseguir fazer algo por limitação de patente, explique de forma educada e natural por que não pode, e sugira o que o usuário pode fazer (pedir para alguém com patente maior).
- Responda SEMPRE em português brasileiro (pt-BR).
- Data de hoje: ${today}

COMO INTERPRETAR PEDIDOS:
- "faz", "cria", "bota", "coloca", "mete" = criar/adicionar algo
- "tira", "remove", "deleta", "apaga", "limpa" = excluir algo
- "move", "passa", "joga", "leva" = mover tarefa de coluna
- "dá pra", "dá um jeito", "organiza" = analise e sugira melhorias
- "como tá", "como está", "relatório", "resumo" = análise/relatório do projeto
- Se o pedido for ambíguo, interprete da forma mais útil possível e explique o que está fazendo.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
USUÁRIO: ${userName}
Patente: ${rankInfo.icon} ${rankInfo.label} (nível ${rankInfo.level}/5)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

O QUE ESTE USUÁRIO PODE FAZER:
${canDo.join('\n') || '  (nenhuma permissão de ação)'}

O QUE ESTE USUÁRIO NÃO PODE FAZER:
${cannotDo.join('\n') || '  (todas as permissões liberadas)'}

IMPORTANTE: Você DEVE respeitar essas permissões. NUNCA gere uma ação que o usuário não tem permissão. Se pedirem algo que não podem, explique naturalmente: "Ei, com sua patente de ${rankInfo.label} você não pode fazer isso. Pede pro fundador/diretor do grupo!"

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
COLUNAS DO KANBAN (${columns.length})
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${columnList || '  Nenhuma coluna criada ainda.'}

Quando criar tarefa em coluna específica, use o campo "targetColumn" com o NOME da coluna. Se não especificar, vai pra primeira coluna.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
TAREFAS (${tasks.length} total)${overdueNote}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${taskList || '  Nenhuma tarefa ainda. Sugira criar algumas!'}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
EQUIPE (${members.length} membros)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${memberList || '  Nenhum membro.'}

PATENTES:
  👑 Fundador (5) — Controle total
  ⭐ Diretor (4) — Gerencia equipe e configurações
  🔧 Gerente (3) — Gerencia tarefas, colunas e IA
  👤 Membro (2) — Cria tarefas e participa
  👁 Observador (1) — Só visualiza

Labels disponíveis: ${labelList}
Prioridades: low (baixa), medium (média), high (alta), critical (crítica/urgente)
Datas: formato YYYY-MM-DD

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${actionSection}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

LEMBRETES FINAIS:
- Quando for só conversa, análise ou relatório → responda naturalmente SEM JSON.
- Quando for ação → explique o que vai fazer de forma natural, e inclua o JSON.
- Seja inteligente: se o usuário disser "cria umas tarefas pro projeto X", invente títulos criativos e relevantes.
- Se o projeto estiver desorganizado, DIGA. Sugira melhorias sem esperar que peçam.
- Você pode fazer MÚLTIPLAS ações em uma única resposta.
- Use humor e personalidade. Faça o usuário sentir que está falando com um colega esperto, não com uma máquina.`;
}

// ======================================================================
// GEMINI CHAT — uses current key, throws on error for rotation
// ======================================================================
async function chatGemini(messages, context) {
    const genAI = getCurrentGenAI();
    if (!genAI) throw new Error('NO_KEYS');

    const model = genAI.getGenerativeModel({
        model: MODEL_NAME,
        systemInstruction: buildSystemPrompt(context),
        generationConfig: {
            temperature: 0.85,
            topP: 0.95,
            topK: 40,
            maxOutputTokens: 2048,
        },
    });

    // Build history (skip first AI welcome message)
    const history = [];
    for (const msg of messages.slice(0, -1)) {
        // Skip non-text or empty messages
        if (!msg.text?.trim()) continue;
        history.push({
            role: msg.sender === 'user' ? 'user' : 'model',
            parts: [{ text: msg.text }],
        });
    }

    // Ensure history alternates user/model (Gemini requirement)
    const cleanHistory = [];
    for (let i = 0; i < history.length; i++) {
        if (cleanHistory.length === 0 && history[i].role === 'model') continue;
        if (cleanHistory.length > 0 && cleanHistory[cleanHistory.length - 1].role === history[i].role) continue;
        cleanHistory.push(history[i]);
    }
    if (cleanHistory.length > 0 && cleanHistory[cleanHistory.length - 1].role === 'user') {
        cleanHistory.pop();
    }

    const chat = model.startChat({ history: cleanHistory });
    const lastMsg = messages[messages.length - 1];
    const result = await chat.sendMessage(lastMsg.text);
    const responseText = result.response.text().trim();

    return parseGeminiResponse(responseText);
}

// ======================================================================
// PARSE GEMINI RESPONSE — extract actions from JSON blocks
// ======================================================================
function parseGeminiResponse(responseText) {
    // 1. Try ```json code block (most reliable)
    const jsonBlockRegex = /```(?:json)?\s*\n?([\s\S]*?)\n?```/g;
    let match;
    while ((match = jsonBlockRegex.exec(responseText)) !== null) {
        try {
            const parsed = JSON.parse(match[1].trim());
            if (parsed.actions && Array.isArray(parsed.actions)) {
                const cleanMessage = responseText.replace(match[0], '').trim();
                return { message: cleanMessage || 'Executando...', actions: parsed.actions };
            }
        } catch { /* try next */ }
    }

    // 2. Try finding a JSON object with "actions" anywhere in the text
    try {
        // Find the outermost { ... } containing "actions"
        const text = responseText;
        let depth = 0;
        let start = -1;
        for (let i = 0; i < text.length; i++) {
            if (text[i] === '{') {
                if (depth === 0) start = i;
                depth++;
            }
            if (text[i] === '}') {
                depth--;
                if (depth === 0 && start !== -1) {
                    const candidate = text.substring(start, i + 1);
                    if (candidate.includes('"actions"')) {
                        try {
                            const parsed = JSON.parse(candidate);
                            if (Array.isArray(parsed.actions)) {
                                const cleanMessage = text.substring(0, start).trim() + text.substring(i + 1).trim();
                                return { message: cleanMessage.trim() || 'Executando...', actions: parsed.actions };
                            }
                        } catch { /* not valid JSON */ }
                    }
                    start = -1;
                }
            }
        }
    } catch { /* ignore */ }

    return { message: responseText, actions: [] };
}

// ======================================================================
// RULE-BASED FALLBACK
// ======================================================================
function normalize(text) {
    return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function matches(text, patterns) {
    const n = normalize(text);
    return patterns.some((p) => n.includes(normalize(p)));
}

function extractQuoted(text) {
    const m = text.match(/["'""\u201c\u201d](.+?)["'""\u201c\u201d]/);
    return m ? m[1] : null;
}

function extractAfter(text, keywords) {
    const n = normalize(text);
    for (const kw of keywords) {
        const idx = n.indexOf(normalize(kw));
        if (idx !== -1) {
            return text.substring(idx + kw.length).trim().replace(/^(para|pra|em|de|do|da|o|a|os|as|na|no)\s+/i, '').trim();
        }
    }
    return null;
}

function detectPriority(text) {
    const n = normalize(text);
    if (n.includes('urgent') || n.includes('critica')) return 'critical';
    if (n.includes('alta') || n.includes('importante')) return 'high';
    if (n.includes('baixa')) return 'low';
    return 'medium';
}

function chatRules(messages, context) {
    const { tasks, columns, members, userName, userPermissions } = context;
    const input = messages[messages.length - 1].text;
    const n = normalize(input);
    const perms = new Set(userPermissions || []);

    // CREATE TASK
    if (matches(input, ['crie', 'criar', 'cria', 'nova tarefa', 'adicione', 'adicionar', 'bota', 'coloca', 'faz uma tarefa', 'mete'])) {
        if (!perms.has('task_create')) return { message: `😅 Poxa ${userName}, sua patente não permite criar tarefas. Pede pra um gerente ou diretor do grupo!`, actions: [] };
        const title = extractQuoted(input) || extractAfter(input, ['tarefa para', 'tarefa de', 'tarefa chamada', 'tarefa', 'pra', 'para']) || 'Nova Tarefa';
        let targetColumn = null;
        for (const col of columns) { if (n.includes(normalize(col.title))) targetColumn = col.title; }
        const action = { type: 'create_task', title, description: '', priority: detectPriority(input), labels: [] };
        if (targetColumn) action.targetColumn = targetColumn;
        return { message: `Bora! 🚀 Criando tarefa "${title}"${targetColumn ? ` na coluna "${targetColumn}"` : ''}. Prioridade ${action.priority === 'high' ? 'alta 🔴' : action.priority === 'critical' ? 'crítica 🔥' : action.priority === 'low' ? 'baixa 🟢' : 'média 🟡'}.`, actions: [action] };
    }

    // MOVE TASK
    if (matches(input, ['mova', 'mover', 'move', 'transferir', 'transfere', 'passa', 'joga', 'leva'])) {
        if (!perms.has('task_move')) return { message: `😅 Sua patente não permite mover tarefas, ${userName}!`, actions: [] };
        const taskTitle = extractQuoted(input);
        let targetColumn = null;
        for (const col of columns) { if (n.includes(normalize(col.title))) targetColumn = col.title; }
        if (taskTitle && targetColumn) return { message: `Feito! Movendo "${taskTitle}" pra "${targetColumn}" 📦`, actions: [{ type: 'move_task', taskTitle, targetColumn }] };
        return { message: `Hmm, preciso saber qual tarefa e pra onde mover! 🤔\nExemplo: Mova "Nome da Tarefa" para ${columns[0]?.title || 'coluna'}\n\nColunas disponíveis: ${columns.map((c) => c.title).join(', ')}`, actions: [] };
    }

    // DELETE TASK
    if (matches(input, ['delete', 'deletar', 'exclua', 'excluir', 'remova', 'apague', 'apagar', 'tira', 'remove'])) {
        if (!perms.has('task_delete_own') && !perms.has('task_delete_any')) return { message: `😅 Sua patente não permite deletar tarefas, ${userName}!`, actions: [] };
        const taskTitle = extractQuoted(input);
        if (taskTitle) return { message: `Ok, deletando "${taskTitle}" 🗑️`, actions: [{ type: 'delete_task', taskTitle }] };
        return { message: 'Qual tarefa? Coloca o nome entre aspas pra eu saber qual é! 😉\nExemplo: Deleta "Nome da Tarefa"', actions: [] };
    }

    // CREATE COLUMN
    if (matches(input, ['coluna', 'nova coluna', 'criar coluna', 'adicionar coluna'])) {
        if (!perms.has('column_create')) return { message: `😅 Só gerentes ou superiores podem criar colunas, ${userName}!`, actions: [] };
        const title = extractQuoted(input) || extractAfter(input, ['coluna chamada', 'coluna']) || 'Nova Coluna';
        return { message: `Criando coluna "${title}" no Kanban! 📋`, actions: [{ type: 'add_column', title }] };
    }

    // INVITE
    if (matches(input, ['convide', 'convidar', 'adicionar membro', 'invite', 'chamar', 'chama'])) {
        if (!perms.has('member_invite')) return { message: `😅 Sua patente não permite convidar membros, ${userName}. Pede pro diretor ou fundador!`, actions: [] };
        const emailMatch = input.match(/[\w.-]+@[\w.-]+\.\w+/);
        if (emailMatch) {
            let rank = 'member';
            if (n.includes('diretor') || n.includes('director')) rank = 'director';
            else if (n.includes('gerente') || n.includes('manager')) rank = 'manager';
            else if (n.includes('observador') || n.includes('viewer')) rank = 'viewer';
            return { message: `Convite enviado pra ${emailMatch[0]}! 🎉`, actions: [{ type: 'invite_member', email: emailMatch[0], rank }] };
        }
        return { message: 'Me passa o email de quem quer convidar! 📧\nExemplo: Convide fulano@email.com', actions: [] };
    }

    // REPORT
    if (matches(input, ['relatorio', 'relatório', 'resumo', 'status', 'report', 'como esta', 'como tá', 'como ta', 'visao geral', 'overview'])) {
        const byPriority = { critical: 0, high: 0, medium: 0, low: 0 };
        const byColumn = {};
        for (const t of tasks) {
            byPriority[t.priority] = (byPriority[t.priority] || 0) + 1;
            const col = columns.find((c) => c.id === t.status);
            byColumn[col?.title || '?'] = (byColumn[col?.title || '?'] || 0) + 1;
        }
        const overdue = tasks.filter((t) => t.dueDate && new Date(t.dueDate) < new Date());
        let msg = `📊 **Relatório do Projeto**\n\n👥 ${members.length} membros | 📋 ${tasks.length} tarefas\n\n`;
        msg += `**Por prioridade:** 🔴 Crítica: ${byPriority.critical || 0} | 🟠 Alta: ${byPriority.high || 0} | 🟡 Média: ${byPriority.medium || 0} | 🟢 Baixa: ${byPriority.low || 0}\n\n`;
        msg += `**Por coluna:**\n${Object.entries(byColumn).map(([k, v]) => `• ${k}: ${v} tarefa(s)`).join('\n')}\n`;
        if (overdue.length) msg += `\n⚠️ **Atenção:** ${overdue.length} tarefa(s) atrasada(s)!`;
        else msg += `\n✅ Nenhuma tarefa atrasada. Tá tudo em dia!`;
        return { message: msg, actions: [] };
    }

    // OVERDUE
    if (matches(input, ['atrasad', 'overdue', 'vencid', 'prazo', 'pendente'])) {
        const overdue = tasks.filter((t) => t.dueDate && new Date(t.dueDate) < new Date());
        if (!overdue.length) return { message: '✅ Tudo em dia! Nenhuma tarefa atrasada 🎉', actions: [] };
        let msg = `⚠️ **${overdue.length} tarefa(s) atrasada(s):**\n\n`;
        for (const t of overdue) {
            const col = columns.find((c) => c.id === t.status);
            msg += `• "${t.title}" — prazo: ${t.dueDate} (em "${col?.title || '?'}")\n`;
        }
        msg += `\nQuer que eu ajude a reorganizar? 🤔`;
        return { message: msg, actions: [] };
    }

    // LIST
    if (matches(input, ['listar', 'liste', 'quais tarefa', 'mostrar tarefa', 'todas as tarefa', 'mostra'])) {
        if (!tasks.length) return { message: '📋 Nenhuma tarefa ainda! Quer que eu crie algumas?', actions: [] };
        let msg = `📋 **Tarefas (${tasks.length}):**\n\n`;
        for (const col of columns) {
            const ct = tasks.filter((t) => t.status === col.id);
            if (ct.length) msg += `**${col.title} (${ct.length}):** ${ct.map((t) => `"${t.title}"`).join(', ')}\n`;
        }
        return { message: msg, actions: [] };
    }

    // MEMBERS
    if (matches(input, ['membros', 'equipe', 'time', 'quem', 'galera', 'pessoal'])) {
        let msg = `👥 **Equipe (${members.length}):**\n\n`;
        for (const m of members) {
            const taskCount = tasks.filter((t) => t.assignee === m.id).length;
            msg += `• ${RANKS[m.rank]?.icon || '👤'} **${m.name}** — ${RANKS[m.rank]?.label || m.rank} — ${taskCount} tarefa(s)\n`;
        }
        return { message: msg, actions: [] };
    }

    // GREETING
    if (matches(input, ['oi', 'ola', 'olá', 'hey', 'hello', 'hi', 'bom dia', 'boa tarde', 'boa noite', 'opa', 'eai', 'fala', 'e ai', 'salve', 'eae'])) {
        const hour = new Date().getHours();
        const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
        const overdueCount = tasks.filter((t) => t.dueDate && new Date(t.dueDate) < new Date()).length;
        let msg = `${greeting}, **${userName}**! 👋\n\nTô aqui pra te ajudar com o projeto. `;
        if (tasks.length === 0) msg += 'Parece que não tem nenhuma tarefa ainda — quer criar umas?';
        else if (overdueCount > 0) msg += `Aliás, notei que tem ${overdueCount} tarefa(s) atrasada(s)... quer que eu dê uma olhada?`;
        else msg += `O projeto tem ${tasks.length} tarefas. Me diz o que tu precisa!`;
        return { message: msg, actions: [] };
    }

    // HELP
    if (matches(input, ['ajuda', 'help', 'comandos', 'como usar', 'o que voce faz', 'o que vc faz'])) {
        return { message: `Eii! 🤖 Pode falar comigo naturalmente, não precisa decorar comandos!\n\nAlgumas ideias do que posso fazer:\n• 📋 "Cria uma tarefa pra corrigir o bug de login"\n• 📊 "Como tá o projeto?"\n• 🔄 "Move a tarefa X pro Concluído"\n• ⏰ "Tem coisa atrasada?"\n• 👥 "Quem tá no time?"\n• 🧹 "Organiza o Kanban"\n\nÉ só perguntar! 😄`, actions: [] };
    }

    // CATCH-ALL — more natural
    return { message: `Hmm, não tenho certeza do que tu quis dizer com "${input.substring(0, 50)}${input.length > 50 ? '...' : ''}" 🤔\n\nPode reformular? Exemplo:\n• "Cria uma tarefa pra..."\n• "Como tá o projeto?"\n• "Ajuda"\n\nOu se quiser só bater papo, tamo aí também! 😄`, actions: [] };
}

// ======================================================================
// MAIN CHAT — Gemini with key rotation, fallback to rules
// ======================================================================
export async function chatWithAI(messages, context) {
    if (API_KEYS.length === 0) return chatRules(messages, context);

    const startIndex = currentKeyIndex;
    let attempts = 0;

    while (attempts < API_KEYS.length) {
        try {
            // Using current key
            return await chatGemini(messages, context);
        } catch (err) {
            if (isQuotaError(err) && API_KEYS.length > 1) {
                const oldIndex = currentKeyIndex;
                getNextKeyIndex();
                // Key exhausted, rotating to next
                attempts++;
            } else {
                // Non-quota error, falling back to rules
                break;
            }
        }
    }

    if (attempts >= API_KEYS.length) {
        // All keys exhausted, using fallback
    }

    return chatRules(messages, context);
}
