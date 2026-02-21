import { useState } from 'react';

const COLORS = [
    'bg-blue-500', 'bg-emerald-500', 'bg-violet-500', 'bg-amber-500',
    'bg-rose-500', 'bg-cyan-500', 'bg-indigo-500', 'bg-pink-500',
    'bg-teal-500', 'bg-orange-500',
];

function getColorFromName(name) {
    let hash = 0;
    for (let i = 0; i < (name || '').length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return COLORS[Math.abs(hash) % COLORS.length];
}

const SIZES = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-14 h-14 text-lg',
    xl: 'w-20 h-20 text-2xl',
};

export default function Avatar({ src, name, size = 'md', className = '' }) {
    const [imgError, setImgError] = useState(false);
    const initials = (name || '?').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
    const sizeClass = SIZES[size] || SIZES.md;
    const colorClass = getColorFromName(name);

    if (src && !imgError) {
        return (
            <img
                src={src}
                alt={name || 'Avatar'}
                onError={() => setImgError(true)}
                className={`${sizeClass} rounded-full object-cover ring-2 ring-white dark:ring-black flex-shrink-0 ${className}`}
            />
        );
    }

    return (
        <div
            className={`${sizeClass} ${colorClass} rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0 ring-2 ring-white dark:ring-black ${className}`}
            title={name}
        >
            {initials}
        </div>
    );
}
