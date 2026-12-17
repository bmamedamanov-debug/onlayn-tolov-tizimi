const STORAGE_KEY = 'hisob-kreditlar-v1';

export function loadCredits(storage = localStorage) {
    try {
        const savedCredits = JSON.parse(storage.getItem(STORAGE_KEY) || '[]');
        return Array.isArray(savedCredits) ? savedCredits : [];
    } catch (error) {
        console.error('Kredit ma’lumotlarini o‘qib bo‘lmadi:', error);
        return [];
    }
}

export function saveCredits(credits, storage = localStorage) {
    storage.setItem(STORAGE_KEY, JSON.stringify(credits));
}
