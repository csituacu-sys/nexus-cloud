import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
    onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
    signOut, updateProfile, reauthenticateWithCredential, EmailAuthProvider,
    updatePassword as fbUpdatePassword, verifyBeforeUpdateEmail, deleteUser,
    sendPasswordResetEmail
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { useTheme } from './ThemeContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [groups, setGroups] = useState([]);
    const [loading, setLoading] = useState(true);
    const { syncThemeFromAccount } = useTheme();

    /**
     * Fetch all groups a user belongs to using their tenantIds array.
     */
    const fetchUserGroups = useCallback(async (uid) => {
        try {
            const userSnap = await getDoc(doc(db, 'users', uid));
            if (!userSnap.exists()) { setGroups([]); return []; }

            const tenantIds = userSnap.data().tenantIds || [];
            if (tenantIds.length === 0) { setGroups([]); return []; }

            const groupList = [];
            for (const tenantId of tenantIds) {
                try {
                    const tenantSnap = await getDoc(doc(db, 'tenants', tenantId));
                    const memberSnap = await getDoc(doc(db, 'tenants', tenantId, 'members', uid));
                    if (tenantSnap.exists() && memberSnap.exists()) {
                        groupList.push({
                            id: tenantId,
                            ...tenantSnap.data(),
                            myRank: memberSnap.data().rank || 'member',
                            memberSince: memberSnap.data().joinedAt,
                        });
                    } else if (!memberSnap.exists()) {
                        // Clean up stale tenantId reference
                        await updateDoc(doc(db, 'users', uid), { tenantIds: arrayRemove(tenantId) });
                    }
                } catch (err) {
                    console.warn(`Error fetching tenant ${tenantId}:`, err);
                }
            }
            setGroups(groupList);
            return groupList;
        } catch (err) {
            console.error('Error fetching groups:', err);
            setGroups([]);
            return [];
        }
    }, []);

    // Listen to Firebase Auth state
    useEffect(() => {
        const unsub = onAuthStateChanged(auth, async (fbUser) => {
            if (fbUser) {
                try {
                    const userRef = doc(db, 'users', fbUser.uid);
                    const snap = await getDoc(userRef);
                    if (snap.exists()) {
                        const userData = { id: fbUser.uid, ...snap.data() };
                        setUser(userData);
                        // Sync saved theme from account
                        if (userData.theme) syncThemeFromAccount(userData.theme);
                        await fetchUserGroups(fbUser.uid);
                    } else {
                        setUser({
                            id: fbUser.uid,
                            name: fbUser.displayName || 'Usuário',
                            email: fbUser.email,
                            avatar: (fbUser.displayName || 'U').charAt(0).toUpperCase(),
                        });
                        setGroups([]);
                    }
                } catch (err) {
                    console.error('Error fetching user profile:', err);
                    setUser(null);
                }
            } else {
                setUser(null);
                setGroups([]);
            }
            setLoading(false);
        });
        return () => unsub();
    }, [fetchUserGroups]);

    async function login(email, password) {
        await signInWithEmailAndPassword(auth, email, password);
    }

    async function register({ name, email, password }) {
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        const fbUser = credential.user;
        await updateProfile(fbUser, { displayName: name });

        const userProfile = {
            name,
            email,
            avatar: name.charAt(0).toUpperCase(),
            tenantIds: [],
            createdAt: new Date().toISOString(),
        };
        await setDoc(doc(db, 'users', fbUser.uid), userProfile);
        setUser({ id: fbUser.uid, ...userProfile });
        setGroups([]);
    }

    async function logout() {
        await signOut(auth);
        setUser(null);
        setGroups([]);
    }

    async function updateUser(data) {
        if (!user) return;
        await setDoc(doc(db, 'users', user.id), data, { merge: true });
        if (data.name) {
            await updateProfile(auth.currentUser, { displayName: data.name });
        }
        setUser((prev) => ({ ...prev, ...data }));
    }

    async function refreshGroups() {
        if (user) await fetchUserGroups(user.id);
    }

    /** Add a tenantId to the user's profile */
    async function addTenantToUser(uid, tenantId) {
        await updateDoc(doc(db, 'users', uid), { tenantIds: arrayUnion(tenantId) });
    }

    /** Remove a tenantId from a user's profile */
    async function removeTenantFromUser(uid, tenantId) {
        await updateDoc(doc(db, 'users', uid), { tenantIds: arrayRemove(tenantId) });
    }

    // --- Account management ---

    /** Reauthenticate before sensitive operations */
    async function reauthenticate(password) {
        const credential = EmailAuthProvider.credential(auth.currentUser.email, password);
        await reauthenticateWithCredential(auth.currentUser, credential);
    }

    /** Change password (requires reauthentication) */
    async function changePassword(currentPassword, newPassword) {
        await reauthenticate(currentPassword);
        await fbUpdatePassword(auth.currentUser, newPassword);
    }

    /** Change email (requires reauthentication, sends verification to new email) */
    async function changeEmail(currentPassword, newEmail) {
        await reauthenticate(currentPassword);
        await verifyBeforeUpdateEmail(auth.currentUser, newEmail);
        // Email won't change until verified — update Firestore optimistically
        // The old email is freed once the new email is verified
    }

    /** Delete account (requires reauthentication) */
    async function deleteAccount(password) {
        if (!user) throw new Error('Não autenticado');
        await reauthenticate(password);

        const uid = user.id;

        // Remove user from all tenant member docs
        const userSnap = await getDoc(doc(db, 'users', uid));
        const tenantIds = userSnap.exists() ? (userSnap.data().tenantIds || []) : [];
        for (const tenantId of tenantIds) {
            try {
                await deleteDoc(doc(db, 'tenants', tenantId, 'members', uid));
            } catch (err) {
                console.warn(`Error removing from tenant ${tenantId}:`, err);
            }
        }

        // Delete user profile from Firestore
        await deleteDoc(doc(db, 'users', uid));

        // Delete Firebase Auth account (email becomes available)
        await deleteUser(auth.currentUser);

        setUser(null);
        setGroups([]);
    }

    // --- Forgot password ---
    async function resetPassword(email) {
        await sendPasswordResetEmail(auth, email);
    }

    return (
        <AuthContext.Provider value={{
            user, groups, loading,
            login, register, logout, updateUser, refreshGroups,
            addTenantToUser, removeTenantFromUser,
            changePassword, changeEmail, deleteAccount, resetPassword,
        }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used within AuthProvider');
    return ctx;
}
