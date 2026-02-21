import { useEffect } from 'react';
import { CheckCircle, Info, AlertCircle } from 'lucide-react';

const ICONS = {
    success: CheckCircle,
    info: Info,
    error: AlertCircle,
};

const COLORS = {
    success: 'bg-emerald-600',
    info: 'bg-blue-600',
    error: 'bg-red-500',
};

export default function Toast({ message, type = 'info', onClose }) {
    useEffect(() => {
        const timer = setTimeout(onClose, 3000);
        return () => clearTimeout(timer);
    }, [onClose]);

    const IconComp = ICONS[type] || Info;

    return (
        <div className={`${COLORS[type]} text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 animate-fade-in`}>
            <IconComp size={18} />
            <span className="font-medium text-sm">{message}</span>
        </div>
    );
}
