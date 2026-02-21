import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export default function Modal({ isOpen, onClose, title, children, footer, wide }) {
    const overlayRef = useRef(null);

    useEffect(() => {
        if (!isOpen) return;
        const handleEsc = (e) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('keydown', handleEsc);
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', handleEsc);
            document.body.style.overflow = '';
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div
            ref={overlayRef}
            className="fixed inset-0 z-50 flex items-center justify-center modal-overlay p-4"
            onClick={(e) => { if (e.target === overlayRef.current) onClose(); }}
        >
            <div className={`bg-white dark:bg-[#0a0a0a] rounded-xl shadow-2xl w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} animate-fade-in flex flex-col max-h-[90vh]`}>
                <div className="flex justify-between items-center p-5 border-b border-gray-200 dark:border-[#1a1a1a]">
                    <h3 className="font-bold text-xl text-gray-800 dark:text-gray-100">{title}</h3>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-red-500 transition p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
                    >
                        <X size={20} />
                    </button>
                </div>
                <div className="p-6 overflow-y-auto flex-1">{children}</div>
                {footer && (
                    <div className="p-5 border-t border-gray-200 dark:border-[#1a1a1a] flex items-center justify-between bg-gray-50 dark:bg-[#111111]/50 rounded-b-xl">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}
