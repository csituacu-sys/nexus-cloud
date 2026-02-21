import { useState } from 'react';
import { User, Building, LogOut, Mail, Copy, Shield, ChevronDown, X, ArrowLeft, UserMinus, Crown, Trash2, DoorOpen, Lock, Key, Camera, Eye, EyeOff, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTenant } from '../../contexts/TenantContext';
import { RANKS, RANK_ORDER, getAssignableRanks, canManageMember, getExtraPermissions, PERMISSIONS } from '../../lib/permissions';
import Avatar from '../ui/Avatar';
import AccountSettings from './AccountSettings';

export default function SettingsModule({ onClose }) {
    const { user, logout, updateUser } = useAuth();
    const {
        tenant, myMember, myRank, can, members,
        inviteByEmail, updateMemberRank, removeMember, updateCustomPermissions,
        leaveTenant, leaveGroup, deleteGroup, addToast
    } = useTenant();

    const [activeTab, setActiveTab] = useState('profile');
    const [name, setName] = useState(user?.name || '');
    const [inviteEmail, setInviteEmail] = useState('');
    const [inviteRank, setInviteRank] = useState('member');
    const [expandedMember, setExpandedMember] = useState(null);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    const assignableRanks = getAssignableRanks(myRank);

    const tabs = [
        { id: 'profile', label: 'Perfil', icon: User },
        { id: 'org', label: 'Grupo', icon: Building },
        { id: 'ranks', label: 'Patentes', icon: Shield },
        { id: 'account', label: 'Conta', icon: Key },
    ];

    const handleSaveProfile = async () => {
        try {
            await updateUser({ name, avatar: name.charAt(0).toUpperCase() });
            addToast('Perfil salvo!', 'success');
        } catch {
            addToast('Erro ao salvar', 'error');
        }
    };

    const handleInvite = async () => {
        if (!inviteEmail.trim()) return;
        await inviteByEmail(inviteEmail.trim(), inviteRank);
        setInviteEmail('');
    };

    const copyToClipboard = (text) => {
        navigator.clipboard.writeText(text);
        addToast('Copiado!', 'success');
    };

    const sortedMembers = [...members].sort((a, b) => {
        return (RANKS[b.rank]?.level || 0) - (RANKS[a.rank]?.level || 0);
    });

    const inputClass = "w-full p-3 border border-gray-200 dark:border-[#1a1a1a] rounded-xl bg-gray-50 dark:bg-[#111111] dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition text-sm";

    return (
        <div className="flex h-full card overflow-hidden animate-fade-in relative">
            {/* Close button */}
            {onClose && (
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 z-10 p-2 rounded-xl text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-[#141414] transition"
                    title="Fechar"
                >
                    <X size={20} />
                </button>
            )}

            {/* Sidebar tabs - desktop */}
            <div className="w-56 border-r border-gray-200 dark:border-[#1a1a1a] p-4 space-y-1 hidden md:flex md:flex-col">
                {tabs.map((t) => {
                    const IconComp = t.icon;
                    return (
                        <button
                            key={t.id}
                            onClick={() => setActiveTab(t.id)}
                            className={`w-full flex items-center p-3 rounded-xl text-sm transition ${activeTab === t.id
                                ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400 font-medium'
                                : 'hover:bg-gray-50 dark:hover:bg-[#111111] text-gray-500 dark:text-gray-400'
                                }`}
                        >
                            <IconComp size={16} className="mr-2.5" />
                            {t.label}
                        </button>
                    );
                })}

                <div className="flex-1" />

                <button
                    onClick={leaveTenant}
                    className="w-full flex items-center p-3 rounded-xl text-sm text-gray-400 hover:bg-gray-50 dark:hover:bg-[#111111] transition"
                >
                    <ArrowLeft size={16} className="mr-2.5" />
                    Trocar Grupo
                </button>
                <button
                    onClick={logout}
                    className="w-full flex items-center p-3 rounded-xl text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 transition"
                >
                    <LogOut size={16} className="mr-2.5" />
                    Sair
                </button>
            </div>

            {/* Mobile tab bar */}
            <div className="md:hidden absolute top-0 left-0 right-0 z-10 bg-white dark:bg-[#0a0a0a] border-b border-gray-200 dark:border-[#1a1a1a] flex overflow-x-auto hide-scrollbar">
                {tabs.map((t) => {
                    const IconComp = t.icon;
                    return (
                        <button
                            key={t.id}
                            onClick={() => setActiveTab(t.id)}
                            className={`flex items-center gap-1.5 px-4 py-3 text-xs font-medium whitespace-nowrap border-b-2 transition ${activeTab === t.id
                                ? 'border-blue-600 text-blue-600'
                                : 'border-transparent text-gray-400'
                                }`}
                        >
                            <IconComp size={14} />
                            {t.label}
                        </button>
                    );
                })}
            </div>

            {/* Content */}
            <div className="flex-1 p-6 lg:p-8 overflow-y-auto md:pr-12 pt-16 md:pt-6">
                {/* ====== PROFILE ====== */}
                {activeTab === 'profile' && (
                    <div className="space-y-6 max-w-lg">
                        <h2 className="text-xl font-bold dark:text-white">Perfil</h2>

                        <div className="flex items-center gap-4 p-4 bg-gray-50 dark:bg-[#111111] rounded-2xl">
                            <Avatar src={user?.photoURL} name={user?.name} size="lg" />
                            <div>
                                <p className="font-semibold dark:text-white">{user?.name}</p>
                                <p className="text-sm text-gray-400">{user?.email}</p>
                                <div className="flex items-center gap-1.5 mt-1">
                                    <span style={{ color: RANKS[myRank]?.color }} className="text-xs font-bold">
                                        {RANKS[myRank]?.icon} {RANKS[myRank]?.label}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">Nome</label>
                            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
                        </div>
                        <button
                            onClick={handleSaveProfile}
                            className="bg-blue-600 text-white px-6 py-2.5 rounded-xl hover:bg-blue-700 transition text-sm font-medium shadow-sm"
                        >
                            Salvar
                        </button>
                    </div>
                )}

                {/* ====== GROUP ====== */}
                {activeTab === 'org' && (
                    <div className="space-y-6 max-w-2xl">
                        <h2 className="text-xl font-bold dark:text-white">
                            {tenant?.name || 'Grupo'}
                        </h2>

                        {/* Invite code */}
                        {can('member_invite') && (
                            <div className="bg-blue-50 dark:bg-blue-900/10 p-4 rounded-2xl border border-blue-200 dark:border-blue-900/30">
                                <label className="text-xs uppercase font-bold text-blue-500">Código de Convite</label>
                                <div className="flex items-center gap-2 mt-1">
                                    <code className="text-2xl font-mono font-bold tracking-widest dark:text-white">
                                        {tenant?.inviteCode || '---'}
                                    </code>
                                    <button
                                        onClick={() => copyToClipboard(tenant?.inviteCode)}
                                        className="text-blue-600 p-2 rounded-xl hover:bg-blue-100 dark:hover:bg-blue-900/20 transition"
                                    >
                                        <Copy size={16} />
                                    </button>
                                </div>
                                <p className="text-xs text-blue-500/70 mt-1">
                                    Compartilhe para novos membros.
                                </p>
                            </div>
                        )}

                        {/* Invite by email */}
                        {can('member_invite') && (
                            <div className="border-t border-gray-200 dark:border-[#1a1a1a] pt-6">
                                <h3 className="font-semibold mb-3 dark:text-white flex items-center gap-2 text-sm">
                                    <Mail size={16} />
                                    Convidar por Email
                                </h3>
                                <div className="flex gap-2 flex-wrap">
                                    <input
                                        className={`${inputClass} flex-1 min-w-[200px]`}
                                        placeholder="email@exemplo.com"
                                        type="email"
                                        value={inviteEmail}
                                        onChange={(e) => setInviteEmail(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && handleInvite()}
                                    />
                                    <select
                                        className="p-3 border border-gray-200 dark:border-[#1a1a1a] rounded-xl bg-gray-50 dark:bg-[#111111] dark:text-white focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                                        value={inviteRank}
                                        onChange={(e) => setInviteRank(e.target.value)}
                                    >
                                        {assignableRanks.map((r) => (
                                            <option key={r} value={r}>{RANKS[r]?.icon} {RANKS[r]?.label}</option>
                                        ))}
                                    </select>
                                    <button
                                        onClick={handleInvite}
                                        disabled={!inviteEmail.trim()}
                                        className="bg-blue-600 text-white px-4 py-2.5 rounded-xl flex items-center gap-2 hover:bg-blue-700 transition disabled:opacity-50 text-sm font-medium"
                                    >
                                        <Mail size={16} />
                                        Convidar
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Members list */}
                        <div className="border-t border-gray-200 dark:border-[#1a1a1a] pt-6">
                            <h3 className="font-semibold mb-4 dark:text-white text-sm">
                                Membros ({members.length})
                            </h3>

                            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                                {sortedMembers.map((m) => {
                                    const rank = RANKS[m.rank] || RANKS.viewer;
                                    const canManage = canManageMember(myMember, m);
                                    const isExpanded = expandedMember === m.id;

                                    return (
                                        <div key={m.id} className="bg-gray-50 dark:bg-[#111111] rounded-xl border border-gray-200 dark:border-[#1a1a1a] overflow-hidden">
                                            <div className="flex items-center justify-between p-3">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <Avatar name={m.name} size="sm" />
                                                    <div className="min-w-0">
                                                        <div className="font-medium text-sm dark:text-white truncate flex items-center gap-1.5">
                                                            {m.name}
                                                            {m.id === user?.id && (
                                                                <span className="text-[10px] bg-blue-50 dark:bg-blue-900/20 text-blue-600 px-1.5 py-0.5 rounded-full">
                                                                    você
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="text-xs text-gray-400 truncate">{m.email}</div>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2 flex-shrink-0">
                                                    <span
                                                        className="text-xs font-bold px-2 py-1 rounded-lg"
                                                        style={{ backgroundColor: rank.color + '20', color: rank.color }}
                                                    >
                                                        {rank.icon} {rank.label}
                                                    </span>
                                                    {canManage && (
                                                        <button
                                                            onClick={() => setExpandedMember(isExpanded ? null : m.id)}
                                                            className="p-1.5 rounded-lg hover:bg-gray-200 dark:hover:bg-[#141414] transition"
                                                        >
                                                            <ChevronDown size={14} className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Expanded management */}
                                            {isExpanded && canManage && (
                                                <div className="px-3 pb-3 border-t border-gray-200 dark:border-[#1a1a1a] pt-3 space-y-3">
                                                    {can('member_change_rank') && (
                                                        <div>
                                                            <label className="text-xs font-bold text-gray-400 uppercase">Alterar Patente</label>
                                                            <div className="flex gap-1.5 mt-1 flex-wrap">
                                                                {assignableRanks.map((r) => (
                                                                    <button
                                                                        key={r}
                                                                        onClick={() => updateMemberRank(m.id, r)}
                                                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${m.rank === r
                                                                            ? 'text-white shadow-sm'
                                                                            : 'bg-gray-200 dark:bg-[#141414] text-gray-600 dark:text-gray-300 hover:scale-105'
                                                                            }`}
                                                                        style={m.rank === r ? { backgroundColor: RANKS[r]?.color } : {}}
                                                                    >
                                                                        {RANKS[r]?.icon} {RANKS[r]?.label}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {can('member_remove') && (
                                                        <button
                                                            onClick={() => {
                                                                if (confirm(`Remover ${m.name} do grupo?`)) {
                                                                    removeMember(m.id);
                                                                    setExpandedMember(null);
                                                                }
                                                            }}
                                                            className="flex items-center gap-1.5 text-xs text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 px-3 py-2 rounded-lg transition"
                                                        >
                                                            <UserMinus size={14} />
                                                            Remover do grupo
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Leave / Delete group */}
                        <div className="border-t border-gray-200 dark:border-[#1a1a1a] pt-6 space-y-3">
                            {myRank !== 'founder' && (
                                <button
                                    onClick={() => {
                                        if (confirm('Tem certeza que deseja sair deste grupo?')) {
                                            leaveGroup();
                                        }
                                    }}
                                    className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-orange-200 dark:border-orange-900/30 text-orange-500 hover:bg-orange-50 dark:hover:bg-orange-900/10 font-medium transition text-sm"
                                >
                                    <DoorOpen size={18} />
                                    Sair do Grupo
                                </button>
                            )}

                            {myRank === 'founder' && (
                                <div>
                                    {!showDeleteConfirm ? (
                                        <button
                                            onClick={() => setShowDeleteConfirm(true)}
                                            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-red-200 dark:border-red-900/30 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 font-medium transition text-sm"
                                        >
                                            <Trash2 size={18} />
                                            Excluir Grupo
                                        </button>
                                    ) : (
                                        <div className="p-4 bg-red-50 dark:bg-red-900/5 border border-red-200 dark:border-red-900/30 rounded-2xl space-y-3">
                                            <p className="text-sm text-red-600 dark:text-red-400 font-medium">
                                                ⚠️ Tem certeza? Todos os dados serão excluídos permanentemente.
                                            </p>
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => setShowDeleteConfirm(false)}
                                                    className="flex-1 py-2.5 px-4 rounded-xl bg-gray-100 dark:bg-[#141414] text-gray-600 dark:text-gray-300 text-sm font-medium hover:bg-gray-200 dark:hover:bg-[#1a1a1a] transition"
                                                >
                                                    Cancelar
                                                </button>
                                                <button
                                                    onClick={() => { setShowDeleteConfirm(false); deleteGroup(); }}
                                                    className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-700 transition"
                                                >
                                                    Excluir
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* ====== ACCOUNT ====== */}
                {activeTab === 'account' && (
                    <AccountSettings />
                )}

                {/* ====== RANKS INFO ====== */}
                {activeTab === 'ranks' && (
                    <div className="space-y-6 max-w-2xl">
                        <h2 className="text-xl font-bold dark:text-white flex items-center gap-2">
                            <Shield size={22} />
                            Sistema de Patentes
                        </h2>
                        <p className="text-gray-400 text-sm">
                            Cada patente define as permissões base.
                        </p>

                        <div className="space-y-3">
                            {RANK_ORDER.map((rankKey) => {
                                const r = RANKS[rankKey];
                                const isMyRank = myRank === rankKey;
                                return (
                                    <div
                                        key={rankKey}
                                        className={`p-4 rounded-2xl border transition ${isMyRank
                                            ? 'border-blue-300 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/10'
                                            : 'border-gray-200 dark:border-[#1a1a1a] bg-gray-50 dark:bg-[#111111]'
                                            }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div
                                                className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-lg font-bold shadow-sm"
                                                style={{ backgroundColor: r.color }}
                                            >
                                                {r.icon}
                                            </div>
                                            <div>
                                                <h4 className="font-semibold dark:text-white flex items-center gap-2 text-sm">
                                                    {r.label}
                                                    <span className="text-xs text-gray-400">Nível {r.level}</span>
                                                    {isMyRank && (
                                                        <span className="text-[10px] bg-blue-500 text-white px-1.5 py-0.5 rounded-full">
                                                            sua patente
                                                        </span>
                                                    )}
                                                </h4>
                                                <p className="text-xs text-gray-400">{r.description}</p>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
