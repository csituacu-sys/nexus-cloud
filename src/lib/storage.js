import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from './firebase';

/**
 * Upload a file to Firebase Storage under the tenant's namespace.
 * @param {string} tenantId - The tenant ID
 * @param {string} path - Sub-path within the tenant namespace (e.g., "files/abc123")
 * @param {File} file - The File object
 * @returns {{ url: string, fullPath: string }}
 */
export async function uploadFile(tenantId, path, file) {
    const storageRef = ref(storage, `tenants/${tenantId}/${path}/${file.name}`);
    const snapshot = await uploadBytes(storageRef, file);
    const url = await getDownloadURL(snapshot.ref);
    return { url, fullPath: snapshot.ref.fullPath };
}

/**
 * Get download URL for a file.
 * @param {string} fullPath - The full storage path
 * @returns {string}
 */
export async function getFileURL(fullPath) {
    const storageRef = ref(storage, fullPath);
    return getDownloadURL(storageRef);
}

/**
 * Delete a file from storage.
 * @param {string} fullPath - The full storage path
 */
export async function deleteStorageFile(fullPath) {
    const storageRef = ref(storage, fullPath);
    await deleteObject(storageRef);
}
