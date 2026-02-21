import { useState, useEffect } from 'react';
import { Sun, Moon, Hexagon, Settings } from 'lucide-react';
import * as Icons from 'lucide-react';
import { NAV_ITEMS } from '../../lib/constants';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';

export default function Sidebar({ view, setView, isMobile }) {
    const { isDark, toggleTheme } = useTheme();
    const { user, updateUser } = useAuth();

    const mainItems = NAV_ITEMS.filter(i => i.id !== 'settings' && i.id !== 'account');

    const handleToggleTheme = async () => {
        toggleTheme();
        // Save to Firestore for account persistence
        try {
            if (user) await updateUser({ theme: isDark ? 'light' : 'dark' });
        } catch { /* fail silently */ }
    };

    // Mobile: bottom tab bar
    if (isMobile) {
        // Show first 4 nav items + settings in bottom bar
        const mobileItems = mainItems.slice(0, 4);
        return (
            <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-[#0a0a0a] border-t border-gray-200 dark:border-[#1a1a1a] flex items-center justify-around px-1 safe-area-bottom">
                {mobileItems.map((item) => {
                    const IconComp = Icons[item.icon] || Icons.Circle;
                    const isActive = view === item.id;
                    return (
                        <button
                            key={item.id}
                            onClick={() => setView(item.id)}
                            className={`flex flex-col items-center justify-center py-2 px-3 min-w-[56px] transition-colors ${isActive
                                    ? 'text-blue-600'
                                    : 'text-gray-400'
                                }`}
                        >
                            <IconComp size={20} strokeWidth={isActive ? 2.2 : 1.6} />
                            <span className="text-[10px] mt-0.5 font-medium">{item.label}</span>
                        </button>
                    );
                })}
                {/* More / menu button */}
                <MobileMoreMenu
                    items={[...mainItems.slice(4), { id: 'settings', label: 'Configurações', icon: 'Settings' }]}
                    view={view}
                    setView={setView}
                    isDark={isDark}
                    onToggleTheme={handleToggleTheme}
                />
            </nav>
        );
    }

    // Desktop: icon rail sidebar
    return (
        <aside className="w-[68px] h-full bg-white dark:bg-[#0a0a0a] border-r border-gray-200 dark:border-[#1a1a1a] flex flex-col items-center z-20 py-4 transition-colors">
            {/* Logo */}
            <button
                onClick={() => setView('dashboard')}
                className="mb-6 group relative"
                title="WL Nexus"
            >
                <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-600/20 group-hover:shadow-blue-600/40 transition-all group-hover:scale-105">
                    <Hexagon size={20} strokeWidth={2.5} />
                </div>
            </button>

            <div className="w-8 h-px bg-gray-200 dark:bg-[#1a1a1a] mb-4" />

            {/* Navigation */}
            <nav className="flex-1 flex flex-col items-center gap-1 overflow-y-auto hide-scrollbar w-full px-2">
                {mainItems.map((item) => {
                    const IconComp = Icons[item.icon] || Icons.Circle;
                    const isActive = view === item.id;
                    return (
                        <div key={item.id} className="relative sidebar-item w-full flex justify-center">
                            <button
                                onClick={() => setView(item.id)}
                                className={`w-11 h-11 rounded-xl flex items-center justify-center transition-all duration-150 ${isActive
                                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/25'
                                        : 'text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-[#141414]'
                                    }`}
                                title={item.label}
                            >
                                <IconComp size={20} strokeWidth={isActive ? 2.2 : 1.8} />
                            </button>
                            <span className="sidebar-tooltip">{item.label}</span>
                        </div>
                    );
                })}
            </nav>

            {/* Bottom actions */}
            <div className="flex flex-col items-center gap-1 pt-3 border-t border-gray-200 dark:border-[#1a1a1a] w-full px-2">
                <div className="relative sidebar-item w-full flex justify-center">
                    <button
                        onClick={() => setView('settings')}
                        className={`w-11 h-11 rounded-xl flex items-center justify-center transition-all duration-150 ${view === 'settings' || view === 'account'
                                ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/25'
                                : 'text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-[#141414]'
                            }`}
                        title="Configurações"
                    >
                        <Settings size={20} strokeWidth={1.8} />
                    </button>
                    <span className="sidebar-tooltip">Configurações</span>
                </div>

                <div className="relative sidebar-item w-full flex justify-center">
                    <button
                        onClick={handleToggleTheme}
                        className="w-11 h-11 rounded-xl flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-[#141414] transition-all duration-150"
                        title={isDark ? 'Modo Claro' : 'Modo Escuro'}
                    >
                        {isDark ? <Sun size={20} strokeWidth={1.8} /> : <Moon size={20} strokeWidth={1.8} />}
                    </button>
                    <span className="sidebar-tooltip">{isDark ? 'Modo Claro' : 'Modo Escuro'}</span>
                </div>
            </div>
        </aside>
    );
}

// Mobile "More" menu with slide-up drawer
function MobileMoreMenu({ items, view, setView, isDark, onToggleTheme }) {
    const [open, setOpen] = useState(false);
    const isActive = items.some(i => i.id === view);

    return (
        <>
            <button
                onClick={() => setOpen(!open)}
                className={`flex flex-col items-center justify-center py-2 px-3 min-w-[56px] transition-colors ${isActive ? 'text-blue-600' : 'text-gray-400'
                    }`}
            >
                <Icons.MoreHorizontal size={20} strokeWidth={1.6} />
                <span className="text-[10px] mt-0.5 font-medium">Mais</span>
            </button>

            {open && (
                <>
                    <div className="fixed inset-0 bg-black/40 z-50" onClick={() => setOpen(false)} />
                    <div className="fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-[#0a0a0a] rounded-t-3xl border-t border-gray-200 dark:border-[#1a1a1a] p-4 pb-8 animate-slide-up safe-area-bottom">
                        <div className="w-10 h-1 bg-gray-300 dark:bg-gray-700 rounded-full mx-auto mb-4" />
                        <div className="grid grid-cols-4 gap-3">
                            {items.map((item) => {
                                const IconComp = Icons[item.icon] || Icons.Circle;
                                const isItemActive = view === item.id;
                                return (
                                    <button
                                        key={item.id}
                                        onClick={() => { setView(item.id); setOpen(false); }}
                                        className={`flex flex-col items-center gap-1.5 p-3 rounded-2xl transition ${isItemActive
                                                ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600'
                                                : 'text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-[#111111]'
                                            }`}
                                    >
                                        <IconComp size={22} strokeWidth={1.6} />
                                        <span className="text-[10px] font-medium">{item.label}</span>
                                    </button>
                                );
                            })}
                            {/* Theme toggle in more menu */}
                            <button
                                onClick={() => { onToggleTheme(); setOpen(false); }}
                                className="flex flex-col items-center gap-1.5 p-3 rounded-2xl text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-[#111111] transition"
                            >
                                {isDark ? <Icons.Sun size={22} strokeWidth={1.6} /> : <Icons.Moon size={22} strokeWidth={1.6} />}
                                <span className="text-[10px] font-medium">{isDark ? 'Claro' : 'Escuro'}</span>
                            </button>
                        </div>
                    </div>
                </>
            )}
        </>
    );
}
