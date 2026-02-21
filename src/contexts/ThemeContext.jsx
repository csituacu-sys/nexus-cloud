import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
    // Default to light ('light') — only use dark if explicitly saved
    const [isDark, setIsDark] = useState(() => {
        const saved = localStorage.getItem('nexus-theme');
        if (saved) return saved === 'dark';
        return false; // Default: light theme
    });

    // Apply theme to DOM and save to localStorage
    useEffect(() => {
        document.documentElement.classList.toggle('dark', isDark);
        localStorage.setItem('nexus-theme', isDark ? 'dark' : 'light');
    }, [isDark]);

    const toggleTheme = useCallback(() => setIsDark((prev) => !prev), []);

    // Sync theme from user account (called after login)
    const syncThemeFromAccount = useCallback((theme) => {
        if (theme === 'dark' || theme === 'light') {
            const shouldBeDark = theme === 'dark';
            setIsDark(shouldBeDark);
            localStorage.setItem('nexus-theme', theme);
        }
    }, []);

    return (
        <ThemeContext.Provider value={{ isDark, toggleTheme, syncThemeFromAccount }}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    const ctx = useContext(ThemeContext);
    if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
    return ctx;
}
