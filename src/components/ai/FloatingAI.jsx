import { useState, useEffect, useRef } from 'react';
import { Sparkles, X, Loader } from 'lucide-react';
import { onModelStatusChange, initModel } from '../../lib/localai';
import AIAssistant from './AIAssistant';

export default function FloatingAI() {
    const [isOpen, setIsOpen] = useState(false);
    const [aiStatus, setAiStatus] = useState({ state: 'idle', progress: 0 });
    const panelRef = useRef(null);

    // Detect mobile
    const [isMobile, setIsMobile] = useState(() => window.innerWidth < 1024);
    useEffect(() => {
        const mq = window.matchMedia('(max-width: 1023px)');
        const handler = (e) => setIsMobile(e.matches);
        mq.addEventListener('change', handler);
        return () => mq.removeEventListener('change', handler);
    }, []);

    useEffect(() => {
        const unsub = onModelStatusChange((status) => setAiStatus(status));
        return unsub;
    }, []);

    // Init model on first open
    const handleToggle = () => {
        if (!isOpen) initModel();
        setIsOpen((prev) => !prev);
    };

    // Close on click outside
    useEffect(() => {
        if (!isOpen) return;
        const handleClick = (e) => {
            if (panelRef.current && !panelRef.current.contains(e.target)) {
                const btn = document.getElementById('floating-ai-btn');
                if (btn && btn.contains(e.target)) return;
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, [isOpen]);

    const statusColor = aiStatus.state === 'ready'
        ? 'bg-emerald-400'
        : aiStatus.state === 'loading'
            ? 'bg-yellow-400 animate-pulse'
            : aiStatus.state === 'error'
                ? 'bg-red-400'
                : 'bg-gray-400';

    // Mobile: position above bottom nav bar (bottom-24 = 96px)
    // Desktop: standard bottom-6
    const buttonPosition = isMobile ? 'bottom-24 right-4' : 'bottom-6 right-6';
    const panelPosition = isMobile
        ? 'bottom-0 left-0 right-0 w-full h-[80vh] rounded-t-3xl'
        : 'bottom-24 right-6 w-[380px] h-[500px] max-h-[70vh] rounded-2xl';

    return (
        <>
            {/* Floating Button */}
            <button
                id="floating-ai-btn"
                onClick={handleToggle}
                className={`fixed ${buttonPosition} z-40 w-14 h-14 rounded-full 
                    bg-gradient-to-br from-indigo-600 via-purple-600 to-fuchsia-600 
                    text-white shadow-2xl shadow-purple-500/30
                    flex items-center justify-center 
                    hover:scale-110 active:scale-95 transition-all duration-200
                    ${isOpen ? 'rotate-45' : ''}`}
                title="Nexus AI"
            >
                {isOpen ? <X size={22} /> : (
                    aiStatus.state === 'loading'
                        ? <Loader size={22} className="animate-spin" />
                        : <Sparkles size={22} />
                )}
                {/* Status dot */}
                <span className={`absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-[#0a0a0a] ${statusColor}`} />
            </button>

            {/* Chat Panel */}
            {isOpen && (
                <div
                    ref={panelRef}
                    className={`fixed ${panelPosition} z-50
                        shadow-2xl shadow-purple-500/20 border border-gray-200 dark:border-[#1a1a1a]
                        overflow-hidden ${isMobile ? 'animate-slide-up' : 'animate-fade-in'}`}
                    style={!isMobile ? { animationDuration: '0.2s' } : {}}
                >
                    <AIAssistant mini />
                </div>
            )}
        </>
    );
}
