import { useState, useRef } from 'react';
import { HardDrive, UploadCloud, Download, Trash2, Image, FileText, Search } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTenant } from '../../contexts/TenantContext';
import { uploadFile, deleteStorageFile } from '../../lib/storage';
import { formatBytes } from '../../lib/constants';

export default function FileModule() {
    const { user } = useAuth();
    const { activeTenantId, files, addItem, deleteItem, logActivity, addToast, can } = useTenant();
    const fileInputRef = useRef(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [uploading, setUploading] = useState(false);

    const canEdit = can('file_upload');
    const canDeleteAny = can('file_delete_any');

    // FIX: Upload to Firebase Storage, store only metadata + URL in Firestore
    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (file.size > 100 * 1024 * 1024) {
            addToast('Arquivo muito grande (máx 100MB)', 'error');
            return;
        }

        setUploading(true);
        try {
            const fileId = `${Date.now()}-${Math.random().toString(36).substring(7)}`;
            const { url, fullPath } = await uploadFile(activeTenantId, `files/${fileId}`, file);

            await addItem('files', {
                name: file.name,
                size: file.size,
                type: file.type,
                url, // Download URL instead of base64
                storagePath: fullPath,
                date: new Date().toISOString(),
                uploaderId: user.id,
                uploaderName: user.name,
            });

            logActivity(`enviou arquivo ${file.name}`);
            addToast('Arquivo enviado!', 'success');
        } catch (err) {
            console.error('File upload error:', err);
            const msg = err.code === 'storage/unauthorized'
                ? 'Sem permissão para enviar arquivos. Verifique as regras do Storage no Firebase.'
                : err.code === 'storage/canceled'
                    ? 'Upload cancelado'
                    : `Erro ao enviar: ${err.code || err.message}`;
            addToast(msg, 'error');
        } finally {
            setUploading(false);
            e.target.value = '';
        }
    };

    const handleDelete = async (file) => {
        if (!confirm(`Excluir "${file.name}"?`)) return;
        try {
            // Delete from Storage
            if (file.storagePath) {
                await deleteStorageFile(file.storagePath);
            }
            // Delete metadata from Firestore
            await deleteItem('files', file.id);
            logActivity(`excluiu arquivo ${file.name}`);
            addToast('Arquivo excluído', 'success');
        } catch (err) {
            console.error(err);
            addToast('Erro ao excluir', 'error');
        }
    };

    const filteredFiles = files.filter((f) =>
        f.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="flex flex-col h-full bg-white dark:bg-[#0a0a0a] rounded-xl shadow-lg border border-gray-200 dark:border-[#1a1a1a] overflow-hidden animate-fade-in">
            {/* Header */}
            <div className="p-6 border-b border-gray-200 dark:border-[#1a1a1a] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <h2 className="text-xl font-bold dark:text-white flex items-center gap-2">
                    <HardDrive size={20} className="text-blue-500" />
                    Arquivos ({files.length})
                </h2>
                <div className="flex gap-2">
                    <div className="relative">
                        <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
                        <input
                            className="bg-gray-100 dark:bg-[#111111] border border-gray-200 dark:border-[#1a1a1a] pl-9 pr-3 p-2 rounded-lg text-sm dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Buscar..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <input type="file" className="hidden" ref={fileInputRef} onChange={handleFileChange} />
                    {canEdit && (
                        <button
                            onClick={() => fileInputRef.current.click()}
                            disabled={uploading}
                            className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-blue-700 transition disabled:opacity-50 shadow-lg shadow-blue-500/30"
                        >
                            <UploadCloud size={18} />
                            {uploading ? 'Enviando...' : 'Upload'}
                        </button>
                    )}
                </div>
            </div>

            {/* File grid */}
            <div className="flex-1 overflow-y-auto p-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 content-start">
                {filteredFiles.length === 0 && (
                    <p className="col-span-full text-center text-gray-400 text-sm mt-10">
                        Nenhum arquivo encontrado.
                    </p>
                )}
                {filteredFiles.map((file) => (
                    <div
                        key={file.id}
                        className="group bg-gray-50 dark:bg-[#111111] border border-gray-200 dark:border-[#1a1a1a] rounded-xl p-4 hover:shadow-lg transition-shadow relative"
                    >
                        <div className="flex justify-between mb-2">
                            {file.type?.includes('image') ? (
                                <Image size={20} className="text-blue-500" />
                            ) : (
                                <FileText size={20} className="text-blue-500" />
                            )}
                            <div className="opacity-0 group-hover:opacity-100 flex gap-1 transition-opacity">
                                <a
                                    href={file.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    download={file.name}
                                    className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded transition"
                                >
                                    <Download size={14} />
                                </a>
                                {canDeleteAny && (
                                    <button
                                        onClick={() => handleDelete(file)}
                                        className="p-1 hover:bg-red-100 dark:hover:bg-red-900/30 text-red-500 rounded transition"
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                )}
                            </div>
                        </div>
                        <h3 className="font-bold text-sm truncate dark:text-white" title={file.name}>
                            {file.name}
                        </h3>
                        <p className="text-xs text-gray-500">{formatBytes(file.size)}</p>
                        <p className="text-xs text-gray-400 mt-1">{file.uploaderName || 'Desconhecido'}</p>
                    </div>
                ))}
            </div>
        </div>
    );
}
