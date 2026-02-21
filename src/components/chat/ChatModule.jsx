import { useState, useRef, useEffect } from 'react';
import { Search, Hash, Send, Paperclip, File, Download, Trash2, Pencil, X, Check, ChevronUp } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTenant } from '../../contexts/TenantContext';
import { uploadFile } from '../../lib/storage';
import { formatBytes, CHANNELS } from '../../lib/constants';
import { sanitizeMessage } from '../../lib/sanitize';

export default function ChatModule() {
    const { user } = useAuth();
    const { activeTenantId, members, messages, addItem, updateItem, deleteItem, addToast, unreadChats, markChatRead, loadMoreMessages, messageLimit, can } = useTenant();

    const [activeChannelId, setActiveChannelId] = useState('general');

    const handleSelectChannel = (id) => {
        setActiveChannelId(id);
        markChatRead(id);
    };
    const [inputText, setInputText] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [uploading, setUploading] = useState(false);
    const [editingMsgId, setEditingMsgId] = useState(null);
    const [editText, setEditText] = useState('');
    const [contextMenu, setContextMenu] = useState(null); // { msgId, x, y }
    const fileInputRef = useRef(null);
    const scrollRef = useRef(null);

    const orgUsers = members.filter((m) => m.id !== user.id);

    // Auto-scroll on new messages
    useEffect(() => {
        if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }, [messages, activeChannelId]);

    // Close context menu on click elsewhere
    useEffect(() => {
        if (!contextMenu) return;
        const handler = () => setContextMenu(null);
        document.addEventListener('click', handler);
        return () => document.removeEventListener('click', handler);
    }, [contextMenu]);

    // Filter messages for current channel/DM
    const currentMessages = messages.filter((m) => {
        if (CHANNELS.find((c) => c.id === activeChannelId)) {
            return m.channelId === activeChannelId;
        }
        // DM
        return (
            m.type === 'dm' &&
            ((m.senderId === user.id && m.receiverId === activeChannelId) ||
                (m.senderId === activeChannelId && m.receiverId === user.id))
        );
    });

    const handleSend = async (textOverride = null, attachment = null) => {
        const text = textOverride !== null ? textOverride : inputText;
        if (!text.trim() && !attachment) return;

        const isDM = !CHANNELS.find((c) => c.id === activeChannelId);

        await addItem('messages', {
            text: sanitizeMessage(text),
            channelId: isDM ? null : activeChannelId,
            receiverId: isDM ? activeChannelId : null,
            senderId: user.id,
            senderName: user.name,
            senderAvatar: user.avatar,
            type: isDM ? 'dm' : 'public',
            attachment: attachment || null,
            timestamp: new Date().toISOString(),
        });

        setInputText('');
    };

    // Edit message
    const handleEditSave = async (msgId) => {
        if (!editText.trim()) return;
        await updateItem('messages', msgId, {
            text: sanitizeMessage(editText),
            editedAt: new Date().toISOString(),
        });
        setEditingMsgId(null);
        setEditText('');
    };

    // Delete message
    const handleDeleteMsg = async (msgId) => {
        await deleteItem('messages', msgId);
        addToast('Mensagem excluída', 'info');
        setContextMenu(null);
    };

    // FIX: Upload via Firebase Storage instead of Base64
    const handleFileSelect = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (file.size > 50 * 1024 * 1024) {
            addToast('Arquivo muito grande (máx 50MB)', 'error');
            return;
        }

        setUploading(true);
        try {
            const { url, fullPath } = await uploadFile(activeTenantId, `chat/${Date.now()}`, file);
            const attachment = {
                name: file.name,
                type: file.type,
                size: file.size,
                url,
                storagePath: fullPath,
            };
            await handleSend(`📎 ${file.name}`, attachment);
        } catch (err) {
            console.error(err);
            addToast('Erro ao enviar arquivo', 'error');
        } finally {
            setUploading(false);
            e.target.value = '';
        }
    };

    const getChannelName = (id) => {
        const ch = CHANNELS.find((c) => c.id === id);
        if (ch) return `#${ch.name}`;
        const usr = members.find((u) => u.id === id);
        return usr ? usr.name : 'Chat';
    };

    return (
        <div className="flex h-full bg-white dark:bg-[#0a0a0a] rounded-xl shadow-lg border border-gray-200 dark:border-[#1a1a1a] overflow-hidden">
            {/* Sidebar */}
            <div className="w-64 bg-gray-50 dark:bg-gray-950 border-r border-gray-200 dark:border-gray-800 flex-col hidden md:flex">
                <div className="p-4 border-b border-gray-200 dark:border-gray-800">
                    <div className="relative">
                        <Search size={16} className="absolute left-3 top-2.5 text-gray-400" />
                        <input
                            className="w-full bg-white dark:bg-[#111111] border border-gray-200 dark:border-[#1a1a1a] rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
                            placeholder="Buscar..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-6">
                    {/* Channels */}
                    <div>
                        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 px-2">Canais</h3>
                        <div className="space-y-1">
                            {CHANNELS.map((ch) => (
                                <button
                                    key={ch.id}
                                    onClick={() => handleSelectChannel(ch.id)}
                                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activeChannelId === ch.id
                                        ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                                        : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                                        }`}
                                >
                                    <div className="flex items-center">
                                        <Hash size={14} className="mr-2 opacity-70" />
                                        {ch.name}
                                    </div>
                                    {unreadChats[ch.id] > 0 && (
                                        <span className="w-5 h-5 bg-blue-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                                            {unreadChats[ch.id] > 9 ? '9+' : unreadChats[ch.id]}
                                        </span>
                                    )}
                                </button>
                            ))}
                        </div>
                    </div>
                    {/* Direct Messages */}
                    <div>
                        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 px-2">Diretas</h3>
                        <div className="space-y-1">
                            {orgUsers
                                .filter((u) => u.name.toLowerCase().includes(searchTerm.toLowerCase()))
                                .map((u) => (
                                    <button
                                        key={u.id}
                                        onClick={() => handleSelectChannel(u.id)}
                                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activeChannelId === u.id
                                            ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                                            : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                                            }`}
                                    >
                                        <div className="flex items-center">
                                            <span className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-xs font-bold text-blue-600 mr-2">
                                                {u.avatar}
                                            </span>
                                            {u.name}
                                        </div>
                                        {unreadChats[u.id] > 0 && (
                                            <span className="w-5 h-5 bg-blue-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                                                {unreadChats[u.id] > 9 ? '9+' : unreadChats[u.id]}
                                            </span>
                                        )}
                                    </button>
                                ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* Main chat area */}
            <div className="flex-1 flex flex-col min-w-0">
                {/* Header */}
                <div className="h-16 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between px-6 bg-white dark:bg-[#0a0a0a]">
                    <div>
                        <h3 className="font-bold text-gray-800 dark:text-white">{getChannelName(activeChannelId)}</h3>
                        <p className="text-xs text-gray-500 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 bg-green-500 rounded-full" /> Online
                            <span className="ml-2 text-gray-400">•</span>
                            <span className="ml-1 text-gray-400">{currentMessages.length} msgs</span>
                        </p>
                    </div>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-gray-50 dark:bg-gray-950/50" ref={scrollRef}>
                    {/* Load more button */}
                    {currentMessages.length >= messageLimit && (
                        <div className="text-center">
                            <button
                                onClick={loadMoreMessages}
                                className="inline-flex items-center gap-2 px-4 py-2 bg-white dark:bg-[#111111] border border-gray-200 dark:border-[#1a1a1a] rounded-lg text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition shadow-sm"
                            >
                                <ChevronUp size={14} />
                                Carregar mensagens anteriores
                            </button>
                        </div>
                    )}

                    {currentMessages.length === 0 && (
                        <p className="text-center text-gray-400 text-sm mt-10">Nenhuma mensagem ainda. Comece a conversa!</p>
                    )}
                    {currentMessages.map((msg) => {
                        const isMe = msg.senderId === user.id;
                        const canDelete = isMe || can('chat_delete_any');
                        const canEdit = isMe;
                        return (
                            <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'} group`}>
                                <div className={`flex max-w-[80%] gap-3 ${isMe ? 'flex-row-reverse' : ''}`}>
                                    <div className="w-8 h-8 flex-shrink-0">
                                        {!isMe && (
                                            <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-[#141414] flex items-center justify-center text-sm border-2 border-white dark:border-gray-800 shadow">
                                                {msg.senderAvatar || '?'}
                                            </div>
                                        )}
                                    </div>
                                    <div className="relative">
                                        {!isMe && <div className="text-xs text-gray-500 mb-1 ml-1">{msg.senderName}</div>}

                                        {/* Message actions - show on hover */}
                                        {(canEdit || canDelete) && editingMsgId !== msg.id && (
                                            <div className={`absolute -top-3 ${isMe ? 'left-0' : 'right-0'} hidden group-hover:flex items-center gap-0.5 bg-white dark:bg-[#111111] rounded-lg shadow-lg border border-gray-200 dark:border-[#1a1a1a] p-0.5 z-10`}>
                                                {canEdit && (
                                                    <button
                                                        onClick={() => { setEditingMsgId(msg.id); setEditText(msg.text); }}
                                                        className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 hover:text-blue-500 transition"
                                                        title="Editar"
                                                    >
                                                        <Pencil size={12} />
                                                    </button>
                                                )}
                                                {canDelete && (
                                                    <button
                                                        onClick={() => handleDeleteMsg(msg.id)}
                                                        className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 hover:text-red-500 transition"
                                                        title="Excluir"
                                                    >
                                                        <Trash2 size={12} />
                                                    </button>
                                                )}
                                            </div>
                                        )}

                                        {/* Editing mode */}
                                        {editingMsgId === msg.id ? (
                                            <div className="flex items-end gap-2 bg-white dark:bg-[#111111] rounded-xl p-2 border border-blue-400 shadow-lg">
                                                <textarea
                                                    autoFocus
                                                    value={editText}
                                                    onChange={(e) => setEditText(e.target.value)}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleEditSave(msg.id); }
                                                        if (e.key === 'Escape') { setEditingMsgId(null); setEditText(''); }
                                                    }}
                                                    className="flex-1 bg-transparent text-sm dark:text-white resize-none outline-none min-w-[200px]"
                                                    rows={1}
                                                />
                                                <button onClick={() => handleEditSave(msg.id)} className="p-1 rounded bg-blue-600 text-white hover:bg-blue-700">
                                                    <Check size={14} />
                                                </button>
                                                <button onClick={() => { setEditingMsgId(null); setEditText(''); }} className="p-1 rounded bg-gray-200 dark:bg-[#141414] text-gray-600 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600">
                                                    <X size={14} />
                                                </button>
                                            </div>
                                        ) : (
                                            <div className={`p-3 rounded-2xl shadow-sm text-sm ${isMe
                                                ? 'bg-blue-600 text-white rounded-tr-none'
                                                : 'bg-white dark:bg-[#111111] dark:text-gray-100 rounded-tl-none border border-gray-200 dark:border-[#1a1a1a]'
                                                }`}>
                                                {msg.text}
                                                {msg.editedAt && (
                                                    <span className={`text-[9px] ml-1 ${isMe ? 'text-blue-200' : 'text-gray-400'}`}>(editado)</span>
                                                )}
                                                {/* Attachment rendered via URL instead of Base64 */}
                                                {msg.attachment && (
                                                    <div className="mt-2 pt-2 border-t border-white/20 dark:border-gray-600">
                                                        {msg.attachment.type?.includes('image') ? (
                                                            <div className="rounded-lg overflow-hidden mb-1">
                                                                <img src={msg.attachment.url} alt="anexo" className="max-w-full h-auto max-h-60 object-cover" />
                                                            </div>
                                                        ) : (
                                                            <div className="flex items-center gap-2 p-2 bg-black/10 dark:bg-white/10 rounded">
                                                                <File size={20} />
                                                                <span className="truncate">{msg.attachment.name}</span>
                                                            </div>
                                                        )}
                                                        <a
                                                            href={msg.attachment.url}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            download={msg.attachment.name}
                                                            className="text-xs flex items-center gap-1 underline hover:text-blue-200 mt-1"
                                                        >
                                                            <Download size={12} /> Baixar {formatBytes(msg.attachment.size)}
                                                        </a>
                                                    </div>
                                                )}
                                                <div className={`text-[10px] mt-1 text-right opacity-70 ${isMe ? 'text-blue-100' : 'text-gray-400'}`}>
                                                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Input */}
                <div className="p-4 bg-white dark:bg-[#0a0a0a] border-t border-gray-200 dark:border-gray-800">
                    <div className="flex items-end gap-2 bg-gray-100 dark:bg-[#111111] p-2 rounded-xl border border-transparent focus-within:border-blue-500 focus-within:bg-white dark:focus-within:bg-gray-900 transition-all">
                        <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileSelect} />
                        <button
                            onClick={() => fileInputRef.current.click()}
                            disabled={uploading}
                            className="p-2 text-gray-400 hover:text-blue-500 transition-colors rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-50"
                        >
                            <Paperclip size={20} />
                        </button>
                        <textarea
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    handleSend();
                                }
                            }}
                            className="flex-1 bg-transparent border-0 focus:ring-0 text-gray-800 dark:text-white resize-none max-h-32 py-2 text-sm outline-none"
                            placeholder={uploading ? 'Enviando arquivo...' : 'Enviar mensagem...'}
                            rows={1}
                            disabled={uploading}
                        />
                        <button
                            onClick={() => handleSend()}
                            disabled={!inputText.trim() || uploading}
                            className={`p-2 rounded-lg transition-all ${inputText.trim()
                                ? 'bg-blue-600 text-white shadow-md hover:bg-blue-700'
                                : 'bg-gray-200 dark:bg-[#141414] text-gray-400 cursor-not-allowed'
                                }`}
                        >
                            <Send size={18} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
