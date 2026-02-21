import { useState, useRef, useEffect, useMemo } from 'react';
import { Menu, Plus, Settings, LogOut, ArrowLeft, ChevronDown, Bell, X, Trash2, Search } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTenant } from '../../contexts/TenantContext';
import Avatar from '../ui/Avatar';
import { RANKS } from '../../lib/permissions';

export default function Header({ currentView, onAddTask, onToggleSidebar, onNavigate, isMobile }) {
    const { user, logout } = useAuth();
    const { leaveTenant, myRank, notifications, markNotificationRead, clearNotifications, tasks, messages, files, members, columns } = useTenant();
    const [showDropdown, setShowDropdown] = useState(false);
    const [showNotifications, setShowNotifications] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [showSearch, setShowSearch] = useState(false);
    const dropdownRef = useRef(null);
    const notifRef = useRef(null);
    const searchRef = useRef(null);

    const VIEW_LABELS = {
        dashboard: 'Dashboard',
        kanban: 'Kanban Board',
        calendar: 'Calendário',
        list: 'Lista de Tarefas',
        chat: 'Bate-papo',
        files: 'Arquivos',
        ai: 'WL Nexus AI',
        automations: 'Automações',
        settings: 'Configurações',
        account: 'Conta',
    };

    const VIEW_SUBTITLES = {
        dashboard: 'Visão geral do projeto',
        kanban: 'Gerencie suas tarefas',
        calendar: 'Visualize prazos',
        list: 'Todas as tarefas',
        chat: 'Comunicação da equipe',
        files: 'Documentos e arquivos',
        ai: 'Assistente inteligente',
        automations: 'Regras automáticas',
        settings: 'Configurações do grupo',
        account: 'Configurações da conta',
    };

    const unreadCount = notifications.filter((n) => !n.read).length;

    useEffect(() => {
        if (!showDropdown && !showNotifications && !showSearch) return;
        const handleClick = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setShowDropdown(false);
            if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotifications(false);
            if (searchRef.current && !searchRef.current.contains(e.target)) setShowSearch(false);
        };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, [showDropdown, showNotifications, showSearch]);

    const searchResults = useMemo(() => {
        if (!searchQuery.trim() || searchQuery.length < 2) return null;
        const q = searchQuery.toLowerCase();
        return {
            tasks: (tasks || []).filter(t => t.title?.toLowerCase().includes(q) || t.description?.toLowerCase().includes(q)).slice(0, 5),
            messages: (messages || []).filter(m => m.text?.toLowerCase().includes(q)).slice(0, 3),
            files: (files || []).filter(f => f.name?.toLowerCase().includes(q)).slice(0, 3),
            members: (members || []).filter(m => m.name?.toLowerCase().includes(q) || m.email?.toLowerCase().includes(q)).slice(0, 3),
        };
    }, [searchQuery, tasks, messages, files, members]);

    const formatTimeAgo = (isoStr) => {
        const diff = Date.now() - new Date(isoStr).getTime();
        const mins = Math.floor(diff / 60000);
        if (mins < 1) return 'agora';
        if (mins < 60) return `${mins}min`;
        const hrs = Math.floor(mins / 60);
        if (hrs < 24) return `${hrs}h`;
        return `${Math.floor(hrs / 24)}d`;
    };

    const rankInfo = RANKS[myRank];

    return (
        <header className="h-16 bg-white dark:bg-[#0a0a0a] border-b border-gray-200 dark:border-[#1a1a1a] flex items-center justify-between px-4 lg:px-6 transition-colors">
            {/* Left: Title */}
            <div className="flex items-center gap-3">
                {!isMobile && (
                    <button
                        onClick={onToggleSidebar}
                        className="lg:hidden text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-[#141414] transition"
                    >
                        <Menu size={20} />
                    </button>
                )}
                <div>
                    <h1 className="text-lg font-semibold dark:text-white leading-tight">
                        {VIEW_LABELS[currentView] || currentView}
                    </h1>
                    <p className="text-xs text-gray-400 hidden sm:block">
                        {VIEW_SUBTITLES[currentView] || ''}
                    </p>
                </div>
            </div>

            {/* Right: Actions */}
            <div className="flex items-center gap-1.5">
                {/* Search */}
                <div className="relative" ref={searchRef}>
                    <button
                        onClick={() => setShowSearch(!showSearch)}
                        className="p-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-[#141414] transition text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                    >
                        <Search size={18} />
                    </button>
                    {showSearch && (
                        <div className="absolute right-0 top-12 z-50 w-80 bg-white dark:bg-[#0a0a0a] rounded-2xl shadow-xl border border-gray-200 dark:border-[#1a1a1a] overflow-hidden animate-scale-in">
                            <div className="p-3 border-b border-gray-100 dark:border-[#1a1a1a]">
                                <input
                                    autoFocus
                                    className="w-full bg-gray-50 dark:bg-[#111111] rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:text-white border border-gray-200 dark:border-[#1a1a1a]"
                                    placeholder="Buscar tarefas, msgs, arquivos..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>
                            {searchResults && (
                                <div className="max-h-72 overflow-y-auto divide-y divide-gray-100 dark:divide-[#1a1a1a]">
                                    {searchResults.tasks.length > 0 && (
                                        <div className="p-2">
                                            <p className="text-[10px] font-semibold text-gray-400 uppercase px-2 mb-1">Tarefas</p>
                                            {searchResults.tasks.map((t) => (
                                                <button key={t.id} onClick={() => { onNavigate('kanban'); setShowSearch(false); setSearchQuery(''); }}
                                                    className="w-full text-left px-3 py-2 text-sm rounded-xl hover:bg-gray-50 dark:hover:bg-[#141414] dark:text-white truncate transition">
                                                    📋 {t.title}
                                                    <span className="text-xs text-gray-400 ml-2">{columns?.find((c) => c.id === t.status)?.title}</span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                    {searchResults.messages.length > 0 && (
                                        <div className="p-2">
                                            <p className="text-[10px] font-semibold text-gray-400 uppercase px-2 mb-1">Mensagens</p>
                                            {searchResults.messages.map((m) => (
                                                <button key={m.id} onClick={() => { onNavigate('chat'); setShowSearch(false); setSearchQuery(''); }}
                                                    className="w-full text-left px-3 py-2 text-sm rounded-xl hover:bg-gray-50 dark:hover:bg-[#141414] dark:text-white truncate transition">
                                                    💬 <span className="font-medium">{m.senderName}:</span> {m.text?.substring(0, 50)}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                    {searchResults.files.length > 0 && (
                                        <div className="p-2">
                                            <p className="text-[10px] font-semibold text-gray-400 uppercase px-2 mb-1">Arquivos</p>
                                            {searchResults.files.map((f) => (
                                                <button key={f.id} onClick={() => { onNavigate('files'); setShowSearch(false); setSearchQuery(''); }}
                                                    className="w-full text-left px-3 py-2 text-sm rounded-xl hover:bg-gray-50 dark:hover:bg-[#141414] dark:text-white truncate transition">
                                                    📁 {f.name}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                    {searchResults.members.length > 0 && (
                                        <div className="p-2">
                                            <p className="text-[10px] font-semibold text-gray-400 uppercase px-2 mb-1">Membros</p>
                                            {searchResults.members.map((m) => (
                                                <button key={m.id} onClick={() => { onNavigate('settings'); setShowSearch(false); setSearchQuery(''); }}
                                                    className="w-full text-left px-3 py-2 text-sm rounded-xl hover:bg-gray-50 dark:hover:bg-[#141414] dark:text-white truncate transition">
                                                    👤 {m.name} <span className="text-xs text-gray-400">{m.email}</span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                    {searchResults.tasks.length === 0 && searchResults.messages.length === 0 && searchResults.files.length === 0 && searchResults.members.length === 0 && (
                                        <p className="p-4 text-sm text-gray-400 text-center">Nenhum resultado</p>
                                    )}
                                </div>
                            )}
                            {!searchResults && (
                                <p className="p-4 text-sm text-gray-400 text-center">Digite pelo menos 2 caracteres</p>
                            )}
                        </div>
                    )}
                </div>

                {/* Add Task */}
                {currentView === 'kanban' && onAddTask && (
                    <button
                        onClick={onAddTask}
                        className="bg-blue-600 text-white px-3.5 py-2 rounded-xl flex items-center gap-2 hover:bg-blue-700 transition text-sm font-medium shadow-sm"
                    >
                        <Plus size={16} />
                        <span className="hidden sm:inline">Nova Tarefa</span>
                    </button>
                )}

                {/* Notifications */}
                <div className="relative" ref={notifRef}>
                    <button
                        onClick={() => { setShowNotifications(!showNotifications); setShowDropdown(false); }}
                        className="relative p-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-[#141414] transition text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                    >
                        <Bell size={18} />
                        {unreadCount > 0 && (
                            <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                                {unreadCount > 9 ? '9+' : unreadCount}
                            </span>
                        )}
                    </button>

                    {showNotifications && (
                        <div className="absolute right-0 top-full mt-2 w-80 bg-white dark:bg-[#0a0a0a] rounded-2xl shadow-xl border border-gray-200 dark:border-[#1a1a1a] z-50 animate-scale-in overflow-hidden">
                            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-[#1a1a1a]">
                                <h3 className="font-semibold text-sm dark:text-white">Notificações</h3>
                                <div className="flex items-center gap-1">
                                    {notifications.length > 0 && (
                                        <button onClick={clearNotifications} className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition" title="Limpar">
                                            <Trash2 size={14} />
                                        </button>
                                    )}
                                    <button onClick={() => setShowNotifications(false)} className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-[#141414] transition">
                                        <X size={14} />
                                    </button>
                                </div>
                            </div>
                            <div className="max-h-80 overflow-y-auto">
                                {notifications.length === 0 ? (
                                    <div className="p-8 text-center text-gray-400 text-sm">Nenhuma notificação</div>
                                ) : notifications.map((n) => (
                                    <button
                                        key={n.id}
                                        onClick={() => markNotificationRead(n.id)}
                                        className={`w-full text-left px-4 py-3 border-b border-gray-50 dark:border-[#111111] hover:bg-gray-50 dark:hover:bg-[#111111] transition ${!n.read ? 'bg-blue-50/50 dark:bg-blue-900/5' : ''}`}
                                    >
                                        <div className="flex items-start gap-2">
                                            {!n.read && <div className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 flex-shrink-0" />}
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium dark:text-white truncate">{n.title}</p>
                                                <p className="text-xs text-gray-500 truncate">{n.body}</p>
                                                <p className="text-[10px] text-gray-400 mt-0.5">{formatTimeAgo(n.time)}</p>
                                            </div>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Profile */}
                <div className="relative" ref={dropdownRef}>
                    <button
                        onClick={() => { setShowDropdown(!showDropdown); setShowNotifications(false); }}
                        className="flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-gray-100 dark:hover:bg-[#141414] transition group"
                    >
                        <Avatar src={user?.photoURL} name={user?.name} size="sm" />
                        <div className="hidden sm:block text-left">
                            <p className="text-sm font-medium dark:text-white leading-tight truncate max-w-[120px]">{user?.name}</p>
                            <p className="text-[10px] text-gray-400 leading-tight">{rankInfo?.icon} {rankInfo?.label}</p>
                        </div>
                        <ChevronDown size={14} className={`text-gray-400 transition-transform ${showDropdown ? 'rotate-180' : ''} hidden sm:block`} />
                    </button>

                    {showDropdown && (
                        <div className="absolute right-0 top-full mt-2 w-56 bg-white dark:bg-[#0a0a0a] rounded-2xl shadow-xl border border-gray-200 dark:border-[#1a1a1a] py-1.5 z-50 animate-scale-in">
                            <div className="px-4 py-3 border-b border-gray-100 dark:border-[#1a1a1a]">
                                <p className="font-semibold text-sm dark:text-white truncate">{user?.name}</p>
                                <p className="text-xs text-gray-400 truncate">{user?.email}</p>
                            </div>
                            <div className="py-1">
                                <button onClick={() => { setShowDropdown(false); onNavigate('settings'); }}
                                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#111111] transition rounded-lg mx-0">
                                    <Settings size={16} className="text-gray-400" /> Configurações
                                </button>
                                <button onClick={() => { setShowDropdown(false); leaveTenant(); }}
                                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#111111] transition rounded-lg mx-0">
                                    <ArrowLeft size={16} className="text-gray-400" /> Trocar Grupo
                                </button>
                            </div>
                            <div className="border-t border-gray-100 dark:border-[#1a1a1a] pt-1">
                                <button onClick={() => { setShowDropdown(false); logout(); }}
                                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 transition rounded-lg mx-0">
                                    <LogOut size={16} /> Sair
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
}
