import { useState, useRef } from 'react';
import { User, Lock, Mail, Trash2, AlertTriangle, Eye, EyeOff, Camera } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTenant } from '../../contexts/TenantContext';
import Avatar from '../ui/Avatar';

export default function AccountSettings() {
    const { user, updateUser, changePassword, changeEmail, deleteAccount, logout } = useAuth();
    const { addToast } = useTenant();

    const [name, setName] = useState(user?.name || '');
    const [newEmail, setNewEmail] = useState('');
    const [emailPassword, setEmailPassword] = useState('');
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [deletePassword, setDeletePassword] = useState('');
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [loading, setLoading] = useState('');
    const [showPasswords, setShowPasswords] = useState({});
    const fileInputRef = useRef(null);

    const toggleShow = (field) => setShowPasswords((prev) => ({ ...prev, [field]: !prev[field] }));

    const handleAvatarUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
            addToast('Imagem muito grande (máx. 2MB)', 'error');
            return;
        }
        setLoading('avatar');
        try {
            const { ref, uploadBytes, getDownloadURL } = await import('firebase/storage');
            const { storage } = await import('../../lib/firebase');
            const storageRef = ref(storage, `avatars/${user.id}`);
            await uploadBytes(storageRef, file);
            const photoURL = await getDownloadURL(storageRef);
            await updateUser({ photoURL });
            addToast('Foto atualizada!', 'success');
        } catch (err) {
            console.error('Avatar upload error:', err);
            const msg = err.code === 'storage/unauthorized'
                ? 'Sem permissão. Verifique as regras do Storage no Firebase Console.'
                : err.code === 'storage/canceled'
                    ? 'Upload cancelado'
                    : `Erro ao enviar foto: ${err.code || err.message}`;
            addToast(msg, 'error');
        } finally {
            setLoading('');
        }
    };

    const handleSaveName = async () => {
        if (!name.trim()) return;
        setLoading('name');
        try {
            await updateUser({ name: name.trim(), avatar: name.trim().charAt(0).toUpperCase() });
            addToast('Nome atualizado!', 'success');
        } catch (err) {
            addToast(`Erro: ${err.message}`, 'error');
        } finally {
            setLoading('');
        }
    };

    const handleChangeEmail = async () => {
        if (!newEmail.trim() || !emailPassword) return;
        setLoading('email');
        try {
            await changeEmail(emailPassword, newEmail.trim());
            addToast('Email de verificação enviado!', 'success');
            setNewEmail('');
            setEmailPassword('');
        } catch (err) {
            const msg = err.code === 'auth/wrong-password' ? 'Senha incorreta'
                : err.code === 'auth/invalid-email' ? 'Email inválido'
                    : err.code === 'auth/email-already-in-use' ? 'Email já está em uso'
                        : err.code === 'auth/invalid-credential' ? 'Senha incorreta'
                            : `Erro: ${err.message}`;
            addToast(msg, 'error');
        } finally {
            setLoading('');
        }
    };

    const handleChangePassword = async () => {
        if (!currentPassword || !newPassword) return;
        if (newPassword !== confirmPassword) { addToast('As senhas não coincidem', 'error'); return; }
        if (newPassword.length < 6) { addToast('Mínimo 6 caracteres', 'error'); return; }
        setLoading('password');
        try {
            await changePassword(currentPassword, newPassword);
            addToast('Senha alterada!', 'success');
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
        } catch (err) {
            const msg = err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential' ? 'Senha incorreta' : `Erro: ${err.message}`;
            addToast(msg, 'error');
        } finally {
            setLoading('');
        }
    };

    const handleDeleteAccount = async () => {
        if (!deletePassword) return;
        setLoading('delete');
        try {
            await deleteAccount(deletePassword);
            addToast('Conta excluída', 'info');
        } catch (err) {
            const msg = err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential' ? 'Senha incorreta' : `Erro: ${err.message}`;
            addToast(msg, 'error');
        } finally {
            setLoading('');
        }
    };

    const inputClass = "w-full p-3 border border-gray-200 dark:border-[#1a1a1a] rounded-xl bg-gray-50 dark:bg-[#111111] dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition text-sm";

    const PasswordInput = ({ value, onChange, placeholder, field }) => (
        <div className="relative">
            <input
                type={showPasswords[field] ? 'text' : 'password'}
                className={`${inputClass} pr-10`}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
            />
            <button type="button" onClick={() => toggleShow(field)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-0.5">
                {showPasswords[field] ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
        </div>
    );

    const btnPrimary = "bg-blue-600 text-white px-5 py-2.5 rounded-xl hover:bg-blue-700 transition text-sm font-medium disabled:opacity-50 shadow-sm";

    return (
        <div className="space-y-8 max-w-xl">
            <h2 className="text-xl font-bold dark:text-white">Configurações da Conta</h2>

            {/* Avatar section */}
            <section className="flex items-center gap-5">
                <div className="relative group">
                    <Avatar src={user?.photoURL} name={user?.name} size="xl" />
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                        disabled={loading === 'avatar'}
                    >
                        <Camera size={20} className="text-white" />
                    </button>
                    <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
                </div>
                <div>
                    <p className="font-semibold dark:text-white">{user?.name}</p>
                    <p className="text-sm text-gray-400">{user?.email}</p>
                    <button onClick={() => fileInputRef.current?.click()}
                        className="text-xs text-blue-600 hover:underline mt-1">
                        {loading === 'avatar' ? 'Enviando...' : 'Alterar foto'}
                    </button>
                </div>
            </section>

            <hr className="border-gray-200 dark:border-[#1a1a1a]" />

            {/* Name */}
            <section className="space-y-3">
                <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
                    <User size={18} />
                    <h3 className="font-semibold text-sm">Nome</h3>
                </div>
                <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" />
                <button onClick={handleSaveName} disabled={loading === 'name' || name.trim() === user?.name} className={btnPrimary}>
                    {loading === 'name' ? 'Salvando...' : 'Salvar'}
                </button>
            </section>

            <hr className="border-gray-200 dark:border-[#1a1a1a]" />

            {/* Email */}
            <section className="space-y-3">
                <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
                    <Mail size={18} />
                    <h3 className="font-semibold text-sm">Alterar Email</h3>
                </div>
                <p className="text-xs text-gray-400">Atual: <span className="font-medium text-gray-500 dark:text-gray-300">{user?.email}</span></p>
                <input type="email" className={inputClass} value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="Novo email" />
                <PasswordInput value={emailPassword} onChange={(e) => setEmailPassword(e.target.value)} placeholder="Senha atual" field="emailPassword" />
                <button onClick={handleChangeEmail} disabled={loading === 'email' || !newEmail.trim() || !emailPassword} className={btnPrimary}>
                    {loading === 'email' ? 'Enviando...' : 'Alterar Email'}
                </button>
            </section>

            <hr className="border-gray-200 dark:border-[#1a1a1a]" />

            {/* Password */}
            <section className="space-y-3">
                <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
                    <Lock size={18} />
                    <h3 className="font-semibold text-sm">Alterar Senha</h3>
                </div>
                <PasswordInput value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Senha atual" field="currentPassword" />
                <PasswordInput value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Nova senha (mín. 6)" field="newPassword" />
                <PasswordInput value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirmar nova senha" field="confirmPassword" />
                <button onClick={handleChangePassword} disabled={loading === 'password' || !currentPassword || !newPassword || !confirmPassword} className={btnPrimary}>
                    {loading === 'password' ? 'Alterando...' : 'Alterar Senha'}
                </button>
            </section>

            <hr className="border-gray-200 dark:border-[#1a1a1a]" />

            {/* Delete */}
            <section className="space-y-3">
                <div className="flex items-center gap-2 text-red-500">
                    <Trash2 size={18} />
                    <h3 className="font-semibold text-sm">Zona de Perigo</h3>
                </div>

                {!showDeleteConfirm ? (
                    <button onClick={() => setShowDeleteConfirm(true)}
                        className="border border-red-200 dark:border-red-900/30 text-red-500 px-5 py-2.5 rounded-xl hover:bg-red-50 dark:hover:bg-red-900/10 transition text-sm font-medium">
                        Excluir minha conta
                    </button>
                ) : (
                    <div className="bg-red-50 dark:bg-red-900/5 border border-red-200 dark:border-red-900/30 rounded-2xl p-4 space-y-3">
                        <div className="flex items-start gap-2">
                            <AlertTriangle size={18} className="text-red-500 mt-0.5 flex-shrink-0" />
                            <div>
                                <p className="text-sm font-semibold text-red-600 dark:text-red-400">Tem certeza?</p>
                                <p className="text-xs text-red-500/70 mt-1">Esta ação é irreversível.</p>
                            </div>
                        </div>
                        <PasswordInput value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} placeholder="Senha para confirmar" field="deletePassword" />
                        <div className="flex gap-2">
                            <button onClick={handleDeleteAccount} disabled={loading === 'delete' || !deletePassword}
                                className="bg-red-600 text-white px-5 py-2.5 rounded-xl hover:bg-red-700 transition text-sm font-medium disabled:opacity-50">
                                {loading === 'delete' ? 'Excluindo...' : 'Excluir'}
                            </button>
                            <button onClick={() => { setShowDeleteConfirm(false); setDeletePassword(''); }}
                                className="text-gray-400 px-4 py-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-[#111111] transition text-sm">
                                Cancelar
                            </button>
                        </div>
                    </div>
                )}
            </section>

            <div className="h-8" />
        </div>
    );
}
