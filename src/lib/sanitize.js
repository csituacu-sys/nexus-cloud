/**
 * Input sanitization utilities for Nexus Cloud.
 * Prevents XSS and cleans user-generated content.
 */

/**
 * Strip HTML tags and trim whitespace from user input.
 * Use for single-line fields (task titles, group names, etc).
 */
export function sanitizeText(str) {
    if (typeof str !== 'string') return '';
    return str.replace(/<[^>]*>/g, '').trim();
}

/**
 * Sanitize message text — strips HTML but preserves newlines.
 * Use for multi-line content (chat messages, descriptions).
 */
export function sanitizeMessage(str) {
    if (typeof str !== 'string') return '';
    return str.replace(/<[^>]*>/g, '').trim();
}

/**
 * Sanitize an object's string fields (shallow).
 * Useful for sanitizing form data before saving to Firestore.
 */
export function sanitizeFields(obj, fieldNames) {
    const result = { ...obj };
    for (const field of fieldNames) {
        if (typeof result[field] === 'string') {
            result[field] = sanitizeText(result[field]);
        }
    }
    return result;
}
