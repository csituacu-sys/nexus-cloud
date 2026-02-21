import { useState } from 'react';
import { Plus, LogOut, Users, ChevronRight, Hexagon, Sparkles, Sun, Moon } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTenant } from '../../contexts/TenantContext';
import { useTheme } from '../../contexts/ThemeContext';

export default function GroupSelector() {
    const { user, groups, logout, refreshGroups, addTenantToUser } = useAuth();
    const { selectTenant, createGroup } = useTenant();
    const { isDark, toggleTheme } = useTheme();

    const [creating, setCreating] = useState(false);
    const [groupName, setGroupName] = useState('');
    const [loading, setLoading] = useState(false);
    const [inviteCode, setInviteCode] = useState('');
    const [joinMode, setJoinMode] = useState('create');
    const [errorMsg, setErrorMsg] = useState('');

    const handleCreateGroup = async () => {
        if (!groupName.trim()) return;
        setLoading(true);
        try {
            const tenantId = await createGroup(groupName.trim());
            selectTenant(tenantId);
        } catch (err) {
            console.error(err);
            showError('Erro ao criar grupo. Tente novamente.');
        } finally {
            setLoading(false);
        }
    };

    const showError = (msg) => {
        setErrorMsg(msg);
        setTimeout(() => setErrorMsg(''), 5000);
    };

    const handleJoinByCode = async () => {
        if (!inviteCode.trim()) return;
        setLoading(true);
        try {
            const { collection, query, where, getDocs, doc, setDoc, getDoc } = await import('firebase/firestore');
            const { db } = await import('../../lib/firebase');

            const tenantsRef = collection(db, 'tenants');
            const q = query(tenantsRef, where('inviteCode', '==', inviteCode.trim().toUpperCase()));
            const snap = await getDocs(q);

            if (snap.empty) {
                showError('Código inválido. Verifique e tente novamente.');
                setLoading(false);
                return;
            }

            const tenantDoc_ = snap.docs[0];
            const tenantId = tenantDoc_.id;

            const memberRef = doc(db, 'tenants', tenantId, 'members', user.id);
            const memberSnap = await getDoc(memberRef);
            if (memberSnap.exists()) {
                showError('Você já faz parte deste grupo!');
                await refreshGroups();
                selectTenant(tenantId);
                setLoading(false);
                return;
            }

            await setDoc(memberRef, {
                userId: user.id,
                name: user.name,
                email: user.email,
                rank: 'member',
                customPermissions: [],
                avatar: user.avatar || user.name?.charAt(0).toUpperCase(),
                joinedAt: new Date().toISOString(),
            });

            await addTenantToUser(user.id, tenantId);
            await refreshGroups();
            selectTenant(tenantId);
        } catch (err) {
            console.error(err);
            showError('Erro ao entrar no grupo. Tente novamente.');
        } finally {
            setLoading(false);
        }
    };

    const RANK_LABELS = {
        founder: '👑 Fundador',
        director: '⭐ Diretor',
        manager: '🔧 Gerente',
        member: '👤 Membro',
        viewer: '👁 Observador',
    };

    const inputClass = "w-full p-3 bg-gray-50 dark:bg-[#111111] border border-gray-200 dark:border-[#1a1a1a] rounded-xl text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition text-sm placeholder-gray-400 dark:placeholder-gray-500";

    return (
        <div className="min-h-screen bg-[#f5f5f7] dark:bg-black flex flex-col transition-colors">
            {/* Header */}
            <header className="flex items-center justify-between p-6 max-w-6xl mx-auto w-full">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-600/20">
                        <Hexagon size={20} strokeWidth={2.5} />
                    </div>
                    <span className="text-lg font-bold text-gray-900 dark:text-white">WL Nexus</span>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={toggleTheme}
                        className="p-2.5 rounded-xl bg-white dark:bg-[#0a0a0a] text-gray-500 dark:text-gray-400 hover:scale-105 transition-all border border-gray-200 dark:border-[#1a1a1a] shadow-sm">
                        {isDark ? <Sun size={16} /> : <Moon size={16} />}
                    </button>
                    <span className="text-sm text-gray-400 hidden sm:block">
                        Olá, <strong className="text-gray-700 dark:text-white">{user?.name}</strong>
                    </span>
                    <button onClick={logout}
                        className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-red-500 transition px-3 py-2 rounded-xl hover:bg-gray-100 dark:hover:bg-[#0a0a0a]">
                        <LogOut size={16} /> Sair
                    </button>
                </div>
            </header>

            {/* Main */}
            <main className="flex-1 flex flex-col items-center justify-center px-6 pb-12 -mt-8">
                <div className="text-center mb-10 animate-fade-in">
                    <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-2 tracking-tight">
                        Seus Grupos
                    </h1>
                    <p className="text-gray-400 text-sm max-w-md mx-auto">
                        Selecione um grupo para acessar ou crie um novo
                    </p>
                </div>

                {errorMsg && (
                    <div className="w-full max-w-4xl mb-4 animate-fade-in">
                        <div className="card bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-900/30 text-red-600 dark:text-red-400 px-4 py-3 text-sm font-medium flex items-center justify-between">
                            <span>⚠️ {errorMsg}</span>
                            <button onClick={() => setErrorMsg('')} className="text-red-400 hover:text-red-600 ml-3">&times;</button>
                        </div>
                    </div>
                )}

                {/* Groups grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 max-w-4xl w-full mb-8">
                    {groups.map((g, i) => (
                        <button
                            key={g.id}
                            onClick={() => selectTenant(g.id)}
                            className="group card hover:scale-[1.02] p-6 text-left transition-all duration-200 animate-fade-in relative"
                            style={{ animationDelay: `${i * 60}ms` }}
                        >
                            <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white text-xl font-bold mb-4 shadow-sm"
                                style={{ backgroundColor: g.color || '#3b82f6' }}>
                                {g.icon || g.name?.charAt(0)}
                            </div>
                            <h3 className="text-gray-900 dark:text-white font-semibold text-sm mb-1 truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition">
                                {g.name}
                            </h3>
                            <p className="text-gray-400 text-xs">{RANK_LABELS[g.myRank] || g.myRank}</p>
                            <ChevronRight size={16} className="absolute top-1/2 right-4 -translate-y-1/2 text-gray-300 dark:text-gray-600 opacity-0 group-hover:opacity-100 transition-all" />
                        </button>
                    ))}

                    {!creating && (
                        <button onClick={() => setCreating(true)}
                            className="card border-2 border-dashed !border-gray-200 dark:!border-[#1a1a1a] hover:!border-blue-400 dark:hover:!border-blue-500/50 p-6 flex flex-col items-center justify-center min-h-[160px] transition-all duration-200 hover:scale-[1.02] group !bg-transparent">
                            <div className="w-12 h-12 rounded-xl bg-gray-100 dark:bg-[#111111] group-hover:bg-blue-50 dark:group-hover:bg-blue-900/20 flex items-center justify-center mb-4 transition">
                                <Plus size={24} className="text-gray-400 group-hover:text-blue-500 transition" />
                            </div>
                            <span className="text-gray-400 group-hover:text-blue-500 font-medium text-sm transition">Novo Grupo</span>
                        </button>
                    )}
                </div>

                {/* Create/Join form */}
                {creating && (
                    <div className="card p-6 w-full max-w-md animate-scale-in">
                        <div className="flex gap-1 bg-gray-100 dark:bg-[#111111] p-1 rounded-xl mb-5">
                            <button onClick={() => setJoinMode('create')}
                                className={`flex-1 py-2 text-sm font-medium rounded-lg transition ${joinMode === 'create' ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}>
                                Criar Grupo
                            </button>
                            <button onClick={() => setJoinMode('join')}
                                className={`flex-1 py-2 text-sm font-medium rounded-lg transition ${joinMode === 'join' ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}>
                                Entrar com Código
                            </button>
                        </div>

                        {joinMode === 'create' ? (
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">Nome do Grupo</label>
                                    <input autoFocus className={inputClass} value={groupName} onChange={(e) => setGroupName(e.target.value)}
                                        placeholder="Ex: Equipe Marketing" onKeyDown={(e) => e.key === 'Enter' && handleCreateGroup()} />
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={() => { setCreating(false); setGroupName(''); }}
                                        className="px-4 py-2.5 text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#111111] rounded-xl transition text-sm">
                                        Cancelar
                                    </button>
                                    <button onClick={handleCreateGroup} disabled={!groupName.trim() || loading}
                                        className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold shadow-sm transition disabled:opacity-50 active:scale-[0.98] text-sm">
                                        {loading ? 'Criando...' : 'Criar Grupo'}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">Código de Convite</label>
                                    <input autoFocus className={`${inputClass} font-mono uppercase tracking-widest text-center text-lg`}
                                        value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} placeholder="A1B2C3"
                                        onKeyDown={(e) => e.key === 'Enter' && handleJoinByCode()} />
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={() => { setCreating(false); setInviteCode(''); }}
                                        className="px-4 py-2.5 text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#111111] rounded-xl transition text-sm">
                                        Cancelar
                                    </button>
                                    <button onClick={handleJoinByCode} disabled={!inviteCode.trim() || loading}
                                        className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold shadow-sm transition disabled:opacity-50 active:scale-[0.98] text-sm">
                                        {loading ? 'Entrando...' : 'Entrar no Grupo'}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {groups.length === 0 && !creating && (
                    <div className="text-center text-gray-400 animate-fade-in mt-4">
                        <Sparkles size={32} className="mx-auto mb-3 text-gray-300 dark:text-gray-600" />
                        <p className="text-sm">Você ainda não faz parte de nenhum grupo.</p>
                        <p className="text-sm">Crie um novo ou entre com um código!</p>
                    </div>
                )}
            </main>
        </div>
    );
}
