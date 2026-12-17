const USERS_KEY = 'hisob-users-v1';

async function digest(value) {
    if (!globalThis.crypto?.subtle) {
        let hash = 2166136261;
        for (let index = 0; index < value.length; index += 1) {
            hash ^= value.charCodeAt(index);
            hash = Math.imul(hash, 16777619);
        }
        return `fallback-${(hash >>> 0).toString(16)}`;
    }
    const bytes = new TextEncoder().encode(value);
    const result = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(result), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function normalize(value) {
    return String(value || '').trim().toLocaleLowerCase('uz');
}

function loadUsers(storage = localStorage) {
    try {
        const users = JSON.parse(storage.getItem(USERS_KEY) || '[]');
        return Array.isArray(users) ? users : [];
    } catch (error) {
        console.error('Foydalanuvchilar bazasini o‘qib bo‘lmadi:', error);
        return [];
    }
}

function saveUsers(users, storage = localStorage) {
    storage.setItem(USERS_KEY, JSON.stringify(users));
}

export async function ensureAdmin(storage = localStorage) {
    const users = loadUsers(storage);
    if (users.some((user) => normalize(user.username) === 'admin')) return users;

    users.push({
        id: 'admin',
        username: 'admin',
        fullName: 'Tizim administratori',
        role: 'Admin',
        passwordHash: await digest('admin123'),
        securityAnswerHash: await digest(normalize('admin'))
    });
    saveUsers(users, storage);
    return users;
}

export async function registerUser({ fullName, username, password, securityAnswer }, storage = localStorage) {
    await ensureAdmin(storage);
    const users = loadUsers(storage);
    const normalizedUsername = normalize(username);

    if (!normalizedUsername || users.some((user) => normalize(user.username) === normalizedUsername)) {
        throw new Error('Bu login band yoki noto‘g‘ri.');
    }
    if (String(password).length < 6) throw new Error('Parol kamida 6 belgidan iborat bo‘lishi kerak.');
    if (!String(securityAnswer).trim()) throw new Error('Parol tiklash javobini kiriting.');

    const user = {
        id: crypto.randomUUID(),
        username: normalizedUsername,
        fullName: String(fullName).trim(),
        role: 'Foydalanuvchi',
        passwordHash: await digest(password),
        securityAnswerHash: await digest(normalize(securityAnswer))
    };
    users.push(user);
    saveUsers(users, storage);
    return user;
}

export async function authenticateUser(username, password, storage = localStorage) {
    await ensureAdmin(storage);
    const users = loadUsers(storage);
    const user = users.find((item) => normalize(item.username) === normalize(username));
    if (!user || user.passwordHash !== await digest(password)) {
        throw new Error('Login yoki parol noto‘g‘ri.');
    }
    return user;
}

export async function resetUserPassword(username, securityAnswer, password, storage = localStorage) {
    await ensureAdmin(storage);
    const users = loadUsers(storage);
    const user = users.find((item) => normalize(item.username) === normalize(username));
    if (!user) throw new Error('Bunday foydalanuvchi topilmadi.');
    if (user.securityAnswerHash !== await digest(normalize(securityAnswer))) {
        throw new Error('Tiklash javobi noto‘g‘ri.');
    }
    if (String(password).length < 6) throw new Error('Yangi parol kamida 6 belgidan iborat bo‘lishi kerak.');

    user.passwordHash = await digest(password);
    saveUsers(users, storage);
    return user;
}
