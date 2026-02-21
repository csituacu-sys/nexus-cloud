import { useState } from 'react';
import { Hexagon, AlertCircle, Sun, Moon, CheckCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';

export default function AuthScreen() {
    const { login, register, resetPassword } = useAuth();
    const { isDark, toggleTheme } = useTheme();
    const [isLogin, setIsLogin] = useState(true);
    const [forgotMode, setForgotMode] = useState(false);
    const [forgotSuccess, setForgotSuccess] = useState(false);
    const [formData, setFormData] = useState({ name: '', email: '', password: '' });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const set = (field) => (e) => setFormData((prev) => ({ ...prev, [field]: e.target.value }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            if (forgotMode) {
                await resetPassword(formData.email);
                setForgotSuccess(true);
                setTimeout(() => { setForgotMode(false); setForgotSuccess(false); }, 5000);
            } else if (isLogin) {
                await login(formData.email, formData.password);
            } else {
                await register(formData);
            }
        } catch (err) {
            setError(err.message || 'Erro ao processar');
        } finally {
            setLoading(false);
        }
    };

    const inputClass = "w-full p-3 rounded-xl border border-gray-200 dark:border-[#1a1a1a] bg-gray-50 dark:bg-[#111111] text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition text-sm placeholder-gray-400 dark:placeholder-gray-500";

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#f5f5f7] dark:bg-black p-4 transition-colors">
            {/* Theme toggle */}
            <button
                onClick={toggleTheme}
                className="fixed top-4 right-4 p-2.5 rounded-xl bg-white dark:bg-[#0a0a0a] shadow-sm border border-gray-200 dark:border-[#1a1a1a] text-gray-500 dark:text-gray-400 hover:scale-105 transition-all z-50"
            >
                {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <div className="card p-8 w-full max-w-md animate-scale-in">
                {/* Logo */}
                <div className="text-center mb-8">
                    <div className="w-14 h-14 bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl flex items-center justify-center mx-auto mb-4 text-white shadow-lg shadow-blue-600/20">
                        <Hexagon size={28} strokeWidth={2.5} />
                    </div>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">WL Nexus</h2>
                    <p className="text-gray-400 text-sm mt-1">
                        {forgotMode ? 'Recuperar sua senha' : isLogin ? 'Bem-vindo de volta' : 'Criar sua conta'}
                    </p>
                </div>

                {error && (
                    <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/10 text-red-600 dark:text-red-400 text-sm rounded-xl flex items-center gap-2 border border-red-200 dark:border-red-900/30">
                        <AlertCircle size={16} />
                        {error}
                    </div>
                )}

                {forgotSuccess && (
                    <div className="mb-4 p-3 bg-emerald-50 dark:bg-emerald-900/10 text-emerald-600 dark:text-emerald-400 text-sm rounded-xl flex items-center gap-2 border border-emerald-200 dark:border-emerald-900/30">
                        <CheckCircle size={16} />
                        Email enviado! Verifique sua caixa.
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    {!isLogin && !forgotMode && (
                        <div>
                            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">Nome</label>
                            <input required className={inputClass} value={formData.name} onChange={set('name')} placeholder="Seu nome completo" />
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">Email</label>
                        <input required type="email" className={inputClass} value={formData.email} onChange={set('email')} placeholder="seu@email.com" />
                    </div>

                    {!forgotMode && (
                        <div>
                            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">Senha</label>
                            <input required type="password" className={inputClass} value={formData.password} onChange={set('password')} placeholder="••••••••" minLength={6} />
                        </div>
                    )}

                    {isLogin && !forgotMode && (
                        <div className="text-right">
                            <button type="button" onClick={() => { setForgotMode(true); setError(''); setForgotSuccess(false); }}
                                className="text-sm text-blue-600 dark:text-blue-400 hover:underline">
                                Esqueci minha senha
                            </button>
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold shadow-sm transition disabled:opacity-50 active:scale-[0.98] text-sm"
                    >
                        {loading ? 'Carregando...' : forgotMode ? 'Enviar email' : isLogin ? 'Entrar' : 'Cadastrar'}
                    </button>
                </form>

                <div className="mt-6 text-center text-sm text-gray-400">
                    {forgotMode ? (
                        <button onClick={() => { setForgotMode(false); setError(''); setForgotSuccess(false); }}
                            className="text-blue-600 dark:text-blue-400 font-medium hover:underline">
                            ← Voltar ao login
                        </button>
                    ) : (
                        <>
                            {isLogin ? 'Não tem conta?' : 'Já tem conta?'}
                            <button onClick={() => { setIsLogin(!isLogin); setError(''); }}
                                className="ml-1 text-blue-600 dark:text-blue-400 font-medium hover:underline">
                                {isLogin ? 'Criar agora' : 'Fazer login'}
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
