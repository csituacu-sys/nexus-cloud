import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { collection, doc, onSnapshot, addDoc, updateDoc, deleteDoc, getDoc, setDoc, query, orderBy, limit, limitToLast, getDocs, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from './AuthContext';
import { hasPermission, getEffectivePermissions, RANKS } from '../lib/permissions';

const TenantContext = createContext(null);

export function TenantProvider({ children }) {
    const { user, refreshGroups, addTenantToUser, removeTenantFromUser } = useAuth();

    const [activeTenantId, setActiveTenantId] = useState(null);
    const [tenant, setTenant] = useState(null);
    const [myMember, setMyMember] = useState(null);
    const [members, setMembers] = useState([]);
    const [tasks, setTasks] = useState([]);
    const [columns, setColumns] = useState([]);
    const [messages, setMessages] = useState([]);
    const [files, setFiles] = useState([]);
    const [activities, setActivities] = useState([]);
    const [messageLimit, setMessageLimit] = useState(30);
    const [toasts, setToasts] = useState([]);
    const [notifications, setNotifications] = useState([]);
    const [unreadChats, setUnreadChats] = useState({});

    // --- Derived permission helpers ---
    const myRank = myMember?.rank || 'viewer';
    const myPermissions = getEffectivePermissions(myMember);
    const can = useCallback((perm) => hasPermission(myMember, perm), [myMember]);

    /**
     * Switch the active tenant (group).
     */
    const selectTenant = useCallback((tenantId) => {
        setActiveTenantId(tenantId);
        // Reset all data
        setTenant(null);
        setMyMember(null);
        setMembers([]);
        setTasks([]);
        setColumns([]);
        setMessages([]);
        setFiles([]);
        setActivities([]);
    }, []);

    const leaveTenant = useCallback(() => {
        setActiveTenantId(null);
        setTenant(null);
        setMyMember(null);
        setMembers([]);
        setTasks([]);
        setColumns([]);
        setMessages([]);
        setFiles([]);
        setActivities([]);
    }, []);

    /**
     * Helper: collection/doc refs scoped to tenant.
     */
    const tenantCollection = useCallback(
        (collName) => activeTenantId ? collection(db, 'tenants', activeTenantId, collName) : null,
        [activeTenantId]
    );

    const tenantDoc = useCallback(
        (collName, docId) => activeTenantId ? doc(db, 'tenants', activeTenantId, collName, docId) : null,
        [activeTenantId]
    );

    // --- Load tenant data when activeTenantId changes ---
    useEffect(() => {
        if (!activeTenantId) return;
        const unsub = onSnapshot(doc(db, 'tenants', activeTenantId), (snap) => {
            if (snap.exists()) setTenant({ id: snap.id, ...snap.data() });
        });
        return () => unsub();
    }, [activeTenantId]);

    // Load my member doc
    useEffect(() => {
        if (!activeTenantId || !user) return;
        const unsub = onSnapshot(doc(db, 'tenants', activeTenantId, 'members', user.id), (snap) => {
            if (snap.exists()) setMyMember({ id: snap.id, ...snap.data() });
        });
        return () => unsub();
    }, [activeTenantId, user]);

    // Load all sub-collections
    useEffect(() => {
        if (!activeTenantId) return;
        const unsubs = [];

        unsubs.push(onSnapshot(tenantCollection('members'), (snap) => {
            setMembers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        }));

        unsubs.push(onSnapshot(tenantCollection('tasks'), (snap) => {
            setTasks(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        }));

        unsubs.push(onSnapshot(tenantCollection('columns'), (snap) => {
            setColumns(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        }));

        unsubs.push(onSnapshot(
            query(tenantCollection('messages'), orderBy('timestamp', 'asc'), limitToLast(messageLimit)),
            (snap) => {
                setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
            }
        ));

        unsubs.push(onSnapshot(
            query(tenantCollection('files'), orderBy('date', 'desc'), limit(100)),
            (snap) => {
                setFiles(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
            }
        ));

        unsubs.push(onSnapshot(
            query(tenantCollection('activities'), orderBy('time', 'desc'), limit(50)),
            (snap) => {
                setActivities(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
            }
        ));

        return () => unsubs.forEach((u) => u());
    }, [activeTenantId, tenantCollection, messageLimit]);

    const loadMoreMessages = useCallback(() => {
        setMessageLimit((prev) => prev + 50);
    }, []);

    // --- Notification triggers ---
    const prevMsgCount = useRef(0);
    const prevActCount = useRef(0);
    const initialLoad = useRef(true);

    // Watch for new messages from others
    useEffect(() => {
        if (initialLoad.current) {
            prevMsgCount.current = messages.length;
            if (messages.length > 0) initialLoad.current = false;
            return;
        }
        if (messages.length > prevMsgCount.current) {
            const newMsgs = messages.slice(prevMsgCount.current);
            for (const msg of newMsgs) {
                if (msg.senderId !== user?.id) {
                    addNotification(
                        `Nova mensagem de ${msg.senderName}`,
                        msg.text?.substring(0, 80) || 'Arquivo enviado',
                        'message'
                    );
                    addToast(`\ud83d\udcac ${msg.senderName}: ${msg.text?.substring(0, 50) || 'arquivo'}`, 'info');
                    // Track unread chats
                    const chatKey = msg.type === 'dm' ? msg.senderId : msg.channelId;
                    if (chatKey) {
                        setUnreadChats((prev) => ({ ...prev, [chatKey]: (prev[chatKey] || 0) + 1 }));
                    }
                }
            }
        }
        prevMsgCount.current = messages.length;
    }, [messages, user?.id]);

    // Watch for new activities from others 
    useEffect(() => {
        if (activities.length > prevActCount.current && prevActCount.current > 0) {
            const latest = activities[0]; // activities ordered desc
            if (latest && latest.userId !== user?.id) {
                addNotification(
                    `${latest.user} no Kanban`,
                    latest.text,
                    'activity'
                );
            }
        }
        prevActCount.current = activities.length;
    }, [activities, user?.id]);

    // --- Toast ---
    const addToast = useCallback((message, type = 'info') => {
        setToasts((prev) => [...prev, { id: Date.now(), message, type }]);
    }, []);
    const removeToast = useCallback((id) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    // --- Notifications ---
    const addNotification = useCallback((title, body, type = 'info') => {
        setNotifications((prev) => [{ id: Date.now() + Math.random(), title, body, type, time: new Date().toISOString(), read: false }, ...prev].slice(0, 50));
    }, []);

    const markNotificationRead = useCallback((id) => {
        setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, read: true } : n));
    }, []);

    const clearNotifications = useCallback(() => {
        setNotifications([]);
    }, []);

    const markChatRead = useCallback((channelId) => {
        setUnreadChats((prev) => { const n = { ...prev }; delete n[channelId]; return n; });
    }, []);

    // --- CRUD ---
    const addItem = useCallback(async (collName, data) => {
        if (!activeTenantId) return;
        return addDoc(tenantCollection(collName), data);
    }, [activeTenantId, tenantCollection]);

    const updateItem = useCallback(async (collName, docId, data) => {
        if (!activeTenantId) return;
        await updateDoc(tenantDoc(collName, docId), data);
    }, [activeTenantId, tenantDoc]);

    const deleteItem = useCallback(async (collName, docId) => {
        if (!activeTenantId) return;
        await deleteDoc(tenantDoc(collName, docId));
    }, [activeTenantId, tenantDoc]);

    const logActivity = useCallback(async (text) => {
        if (!activeTenantId || !user) return;
        await addDoc(tenantCollection('activities'), {
            text,
            user: user.name,
            userId: user.id,
            time: new Date().toISOString(),
        });
    }, [activeTenantId, user, tenantCollection]);

    // --- Comments ---
    const subscribeComments = useCallback((taskId, callback) => {
        if (!activeTenantId) return () => { };
        const commentsRef = collection(db, 'tenants', activeTenantId, 'tasks', taskId, 'comments');
        const q = query(commentsRef, orderBy('createdAt', 'asc'));
        return onSnapshot(q, (snap) => {
            callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        });
    }, [activeTenantId]);

    const addComment = useCallback(async (taskId, commentData) => {
        if (!activeTenantId) return;
        const commentsRef = collection(db, 'tenants', activeTenantId, 'tasks', taskId, 'comments');
        return addDoc(commentsRef, {
            ...commentData,
            createdAt: new Date().toISOString(),
        });
    }, [activeTenantId]);

    // --- Group creation ---
    const createGroup = useCallback(async (groupName) => {
        if (!user) throw new Error('Não autenticado');
        const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();
        const tenantRef = await addDoc(collection(db, 'tenants'), {
            name: groupName || 'Novo Grupo',
            inviteCode,
            createdBy: user.id,
            createdAt: new Date().toISOString(),
            icon: groupName?.charAt(0).toUpperCase() || 'N',
            color: ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#22c55e', '#06b6d4'][Math.floor(Math.random() * 6)],
        });

        // Add creator as founder
        await setDoc(doc(db, 'tenants', tenantRef.id, 'members', user.id), {
            userId: user.id,
            name: user.name,
            email: user.email,
            rank: 'founder',
            customPermissions: [],
            avatar: user.avatar || user.name?.charAt(0).toUpperCase(),
            joinedAt: new Date().toISOString(),
        });

        // Add tenantId to user profile for persistence
        await addTenantToUser(user.id, tenantRef.id);

        // Seed default columns
        const defaultColumns = [
            { title: 'Backlog', color: 'bg-gray-100 dark:bg-gray-800', wipLimit: 0, order: 0 },
            { title: 'A Fazer', color: 'bg-blue-100 dark:bg-blue-900/30', wipLimit: 0, order: 1000 },
            { title: 'Em Andamento', color: 'bg-yellow-100 dark:bg-yellow-900/30', wipLimit: 5, order: 2000 },
            { title: 'Concluído', color: 'bg-green-100 dark:bg-green-900/30', wipLimit: 0, order: 3000 },
        ];
        for (const col of defaultColumns) {
            await addDoc(collection(db, 'tenants', tenantRef.id, 'columns'), col);
        }

        await refreshGroups();
        return tenantRef.id;
    }, [user, refreshGroups, addTenantToUser]);

    // --- Invite by email ---
    const inviteByEmail = useCallback(async (email, rank = 'member') => {
        if (!activeTenantId || !user) return;
        if (!can('member_invite')) {
            addToast('Sem permissão para convidar', 'error');
            return;
        }

        try {
            // Find user by email
            const usersQuery = query(collection(db, 'users'), where('email', '==', email.toLowerCase().trim()));
            const snap = await getDocs(usersQuery);

            if (snap.empty) {
                addToast('Nenhum usuário encontrado com esse email. A pessoa precisa se cadastrar primeiro.', 'error');
                return;
            }

            const targetUser = snap.docs[0];
            const targetId = targetUser.id;
            const targetData = targetUser.data();

            // Check if already a member
            const memberRef = doc(db, 'tenants', activeTenantId, 'members', targetId);
            const memberSnap = await getDoc(memberRef);
            if (memberSnap.exists()) {
                addToast('Esta pessoa já é membro do grupo', 'error');
                return;
            }

            // Validate rank assignment
            const myLevel = RANKS[myRank]?.level || 0;
            const targetLevel = RANKS[rank]?.level || 0;
            if (targetLevel >= myLevel) {
                addToast('Não pode atribuir patente igual ou superior à sua', 'error');
                return;
            }

            // Add as member
            await setDoc(memberRef, {
                userId: targetId,
                name: targetData.name,
                email: targetData.email,
                rank,
                customPermissions: [],
                avatar: targetData.avatar || targetData.name?.charAt(0).toUpperCase(),
                joinedAt: new Date().toISOString(),
            });

            // Add tenantId to invited user's profile
            await addTenantToUser(targetId, activeTenantId);

            addToast(`${targetData.name} adicionado como ${RANKS[rank]?.label}!`, 'success');
            logActivity(`convidou ${targetData.name} como ${RANKS[rank]?.label}`);
        } catch (err) {
            console.error(err);
            addToast('Erro ao convidar membro', 'error');
        }
    }, [activeTenantId, user, can, myRank, addToast, logActivity, addTenantToUser]);

    // --- Update member rank ---
    const updateMemberRank = useCallback(async (memberId, newRank) => {
        if (!activeTenantId || !can('member_change_rank')) {
            addToast('Sem permissão', 'error');
            return;
        }

        const target = members.find((m) => m.id === memberId);
        if (!target) return;

        const myLevel = RANKS[myRank]?.level || 0;
        const targetLevel = RANKS[target.rank]?.level || 0;
        const newLevel = RANKS[newRank]?.level || 0;

        if (targetLevel >= myLevel) {
            addToast('Não pode alterar alguém de patente igual ou superior', 'error');
            return;
        }
        if (newLevel >= myLevel) {
            addToast('Não pode atribuir patente igual ou superior à sua', 'error');
            return;
        }

        await updateDoc(doc(db, 'tenants', activeTenantId, 'members', memberId), { rank: newRank });
        addToast(`Patente alterada para ${RANKS[newRank]?.label}`, 'success');
        logActivity(`alterou patente de ${target.name} para ${RANKS[newRank]?.label}`);
    }, [activeTenantId, can, myRank, members, addToast, logActivity]);

    // --- Remove member ---
    const removeMember = useCallback(async (memberId) => {
        if (!activeTenantId || !can('member_remove')) {
            addToast('Sem permissão', 'error');
            return;
        }

        const target = members.find((m) => m.id === memberId);
        if (!target) return;

        const myLevel = RANKS[myRank]?.level || 0;
        const targetLevel = RANKS[target.rank]?.level || 0;

        if (targetLevel >= myLevel) {
            addToast('Não pode remover alguém de patente igual ou superior', 'error');
            return;
        }

        await deleteDoc(doc(db, 'tenants', activeTenantId, 'members', memberId));
        // Remove tenantId from removed user's profile
        await removeTenantFromUser(memberId, activeTenantId);
        addToast(`${target.name} removido do grupo`, 'success');
        logActivity(`removeu ${target.name} do grupo`);
    }, [activeTenantId, can, myRank, members, addToast, logActivity, removeTenantFromUser]);

    // --- Update custom permissions ---
    const updateCustomPermissions = useCallback(async (memberId, customPermissions) => {
        if (!activeTenantId || !can('member_change_rank')) return;
        await updateDoc(doc(db, 'tenants', activeTenantId, 'members', memberId), { customPermissions });
    }, [activeTenantId, can]);

    // --- Leave group (self) ---
    const leaveGroup = useCallback(async () => {
        if (!activeTenantId || !user) return;
        if (myRank === 'founder') {
            addToast('O fundador não pode sair do grupo. Exclua o grupo ou transfira a propriedade.', 'error');
            return;
        }
        await deleteDoc(doc(db, 'tenants', activeTenantId, 'members', user.id));
        await removeTenantFromUser(user.id, activeTenantId);
        await refreshGroups();
        addToast('Você saiu do grupo', 'success');
        leaveTenant();
    }, [activeTenantId, user, myRank, addToast, removeTenantFromUser, refreshGroups, leaveTenant]);

    // --- Delete group (founder only) ---
    const deleteGroup = useCallback(async () => {
        if (!activeTenantId || !user) return;
        if (myRank !== 'founder') {
            addToast('Apenas o fundador pode excluir o grupo', 'error');
            return;
        }
        try {
            // Remove tenantId from all members' profiles
            for (const m of members) {
                await removeTenantFromUser(m.id, activeTenantId);
            }
            // Delete subcollections: members, tasks, columns, messages, files, activities
            const subcolls = ['members', 'tasks', 'columns', 'messages', 'files', 'activities'];
            for (const coll of subcolls) {
                const snap = await getDocs(collection(db, 'tenants', activeTenantId, coll));
                for (const d of snap.docs) {
                    await deleteDoc(d.ref);
                }
            }
            // Delete the tenant doc itself
            await deleteDoc(doc(db, 'tenants', activeTenantId));
            await refreshGroups();
            addToast('Grupo excluído com sucesso', 'success');
            leaveTenant();
        } catch (err) {
            console.error('Error deleting group:', err);
            addToast('Erro ao excluir grupo', 'error');
        }
    }, [activeTenantId, user, myRank, members, addToast, removeTenantFromUser, refreshGroups, leaveTenant]);

    const value = {
        // State
        tenant, activeTenantId, myMember, myRank, myPermissions,
        members, tasks, columns, messages, files, activities,
        toasts, notifications, unreadChats,
        // Permission check
        can,
        // Tenant management
        selectTenant, leaveTenant, createGroup, leaveGroup, deleteGroup,
        // Toasts
        addToast, removeToast,
        // Notifications
        addNotification, markNotificationRead, clearNotifications, markChatRead,
        // CRUD
        addItem, updateItem, deleteItem, logActivity, loadMoreMessages, messageLimit,
        // Comments
        subscribeComments, addComment,
        // Member management
        inviteByEmail, updateMemberRank, removeMember, updateCustomPermissions,
    };

    return (
        <TenantContext.Provider value={value}>
            {children}
        </TenantContext.Provider>
    );
}

export function useTenant() {
    const ctx = useContext(TenantContext);
    if (!ctx) throw new Error('useTenant must be used within TenantProvider');
    return ctx;
}
