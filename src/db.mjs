/**
 * Kredit nazorati loyihasining localStorage ma'lumotlar bazasi moduli.
 * Foydalanuvchilar, kreditlar, kafil ma'lumotlari va to'lov tarixini saqlaydi.
 */

const DB_KEY = 'hisob-kredit-nazorati-db-v1';
const DB_VERSION = 1;

/**
 * Matnni xavfsiz solishtirish uchun SHA-256 yoki brauzer qo'llab-quvvatlamasa, fallback qo'llaydi.
 * @param {string} value - Xeshlanadigan matn.
 * @returns {Promise<string>} Parol yoki javobning xesh qiymati.
 */
async function hashText(value) {
    const text = String(value || '');
    if (!globalThis.crypto?.subtle) {
        let hash = 2166136261;
        for (let index = 0; index < text.length; index += 1) {
            hash ^= text.charCodeAt(index);
            hash = Math.imul(hash, 16777619);
        }
        return `fallback-${(hash >>> 0).toString(16)}`;
    }
    const bytes = new TextEncoder().encode(text);
    const result = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(result), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Matnni login va tiklash javoblari uchun birlik formatga keltiradi.
 * @param {*} value - Formatlanadigan qiymat.
 * @returns {string} Kichik harfli, chetidagi bo'shliqlarsiz matn.
 */
function normalize(value) {
    return String(value || '').trim().toLocaleLowerCase('uz');
}

/**
 * Demo kredit ma'lumotlari uchun yaroqli sana yaratadi.
 * @param {number} monthsAgo - Hozirdan necha oy oldin.
 * @returns {string} YYYY-MM-DD formatidagi sana.
 */
function dateMonthsAgo(monthsAgo) {
    const date = new Date();
    date.setMonth(date.getMonth() - monthsAgo);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/**
 * Bo'sh baza uchun 5 ta realistik demo kredit va admin akkauntini yaratadi.
 * @returns {Object} Ma'lumotlar bazasi modeli.
 */
async function createSeedDatabase() {
    const users = [{
        id: 'admin',
        username: 'admin',
        fullName: 'Tizim administratori',
        role: 'Admin',
        passwordHash: await hashText('admin123'),
        securityAnswerHash: await hashText(normalize('admin'))
    }];

    const credits = [
        {
            id: 'demo-1', owner: 'admin', borrower: 'Ali Valiyev', amount: 12000000, rate: 24, term: 12,
            date: dateMonthsAgo(2), paid: 3000000,
            profile: { monthlyIncome: 6500000, monthlyExpenses: 3200000, employment: 'Qurilish firmasi boshlig‘i', guarantorName: 'Nodir Karimov', guarantorIncome: 8000000, guarantorPhone: '+998 90 111 22 33' },
            payments: [{ amount: 3000000, date: dateMonthsAgo(1) }], createdAt: Date.now() - 500000
        },
        {
            id: 'demo-2', owner: 'admin', borrower: 'Dilnoza Xolmatova', amount: 8000000, rate: 20, term: 18,
            date: dateMonthsAgo(4), paid: 8000000,
            profile: { monthlyIncome: 5200000, monthlyExpenses: 2600000, employment: 'Maktab o‘qituvchisi', guarantorName: 'Aziza Rahimova', guarantorIncome: 6000000, guarantorPhone: '+998 91 222 33 44' },
            payments: [{ amount: 8000000, date: dateMonthsAgo(1) }], createdAt: Date.now() - 400000
        },
        {
            id: 'demo-3', owner: 'admin', borrower: 'Bekzod Rahmonov', amount: 25000000, rate: 22, term: 24,
            date: dateMonthsAgo(1), paid: 5000000,
            profile: { monthlyIncome: 12000000, monthlyExpenses: 7000000, employment: 'Avtotransport direktori', guarantorName: 'Rustam Sodiqov', guarantorIncome: 10000000, guarantorPhone: '+998 93 333 44 55' },
            payments: [{ amount: 5000000, date: dateMonthsAgo(0) }], createdAt: Date.now() - 300000
        },
        {
            id: 'demo-4', owner: 'admin', borrower: 'Malika Toshpo‘latova', amount: 6000000, rate: 18, term: 10,
            date: dateMonthsAgo(5), paid: 1500000,
            profile: { monthlyIncome: 4800000, monthlyExpenses: 2900000, employment: 'Shifokor', guarantorName: 'Gulnora Usmonova', guarantorIncome: 5500000, guarantorPhone: '+998 94 444 55 66' },
            payments: [{ amount: 1500000, date: dateMonthsAgo(3) }], createdAt: Date.now() - 200000
        },
        {
            id: 'demo-5', owner: 'admin', borrower: 'Javlonbek Ismoilov', amount: 18000000, rate: 26, term: 15,
            date: dateMonthsAgo(3), paid: 2400000,
            profile: { monthlyIncome: 9000000, monthlyExpenses: 5100000, employment: 'Texnik xizmat boshlig‘i', guarantorName: 'Doston Nazarov', guarantorIncome: 7000000, guarantorPhone: '+998 95 555 66 77' },
            payments: [{ amount: 2400000, date: dateMonthsAgo(2) }], createdAt: Date.now() - 100000
        }
    ];
    return { version: DB_VERSION, users, credits };
}

/**
 * Ma'lumotlar bazasini yuklaydi, kerak bo'lsa demo ma'lumotlar bilan boshlang'ich holatga keltiradi.
 * @param {Storage} storage - Brauzer localStorage obyekti.
 * @returns {Promise<Object>} Joriy ma'lumotlar bazasi.
 */
export async function initializeDatabase(storage = localStorage) {
    try {
        const saved = JSON.parse(storage.getItem(DB_KEY) || 'null');
        if (saved?.version === DB_VERSION && Array.isArray(saved.users) && Array.isArray(saved.credits)) {
            if (!saved.users.some((user) => normalize(user.username) === 'admin')) {
                saved.users.unshift({
                    id: 'admin', username: 'admin', fullName: 'Tizim administratori', role: 'Admin',
                    passwordHash: await hashText('admin123'), securityAnswerHash: await hashText(normalize('admin'))
                });
                storage.setItem(DB_KEY, JSON.stringify(saved));
            }
            return saved;
        }
    } catch (error) {
        console.error('Ma’lumotlar bazasi o‘qilmadi:', error);
    }
    const database = await createSeedDatabase();
    storage.setItem(DB_KEY, JSON.stringify(database));
    return database;
}

/**
 * Butun ma'lumotlar bazasini localStorage ga yozadi.
 * @param {Object} database - Yoziladigan baza.
 * @param {Storage} storage - Brauzer localStorage obyekti.
 * @returns {void}
 */
export function saveDatabase(database, storage = localStorage) {
    storage.setItem(DB_KEY, JSON.stringify(database));
}

/**
 * Tizimdan foydalanuvchini autentifikatsiya qiladi.
 * @param {string} username - Login.
 * @param {string} password - Parol.
 * @param {Storage} storage - Brauzer localStorage obyekti.
 * @returns {Promise<Object>} Topilgan foydalanuvchi profili.
 */
export async function loginUser(username, password, storage = localStorage) {
    const database = await initializeDatabase(storage);
    const user = database.users.find((item) => normalize(item.username) === normalize(username));
    if (!user || user.passwordHash !== await hashText(password)) throw new Error('Login yoki parol noto‘g‘ri.');
    return user;
}

/**
 * Yangi oddiy foydalanuvchini bazaga qo'shadi.
 * @param {{fullName:string,username:string,password:string,securityAnswer:string}} profile - Ro'yxatdan o'tish ma'lumotlari.
 * @param {Storage} storage - Brauzer localStorage obyekti.
 * @returns {Promise<Object>} Yaratilgan foydalanuvchi.
 */
export async function registerUser(profile, storage = localStorage) {
    const database = await initializeDatabase(storage);
    const username = normalize(profile.username);
    if (!username) throw new Error('Login kiriting.');
    if (database.users.some((user) => normalize(user.username) === username)) throw new Error('Bu login band.');
    if (String(profile.password).length < 6) throw new Error('Parol kamida 6 belgidan iborat bo‘lishi kerak.');
    if (!String(profile.fullName).trim()) throw new Error('Ism-familiyani kiriting.');
    if (!String(profile.securityAnswer).trim()) throw new Error('Parol tiklash javobini kiriting.');

    const user = {
        id: crypto.randomUUID ? crypto.randomUUID() : `user-${Date.now()}`,
        username,
        fullName: String(profile.fullName).trim(),
        role: 'Foydalanuvchi',
        passwordHash: await hashText(profile.password),
        securityAnswerHash: await hashText(normalize(profile.securityAnswer))
    };
    database.users.push(user);
    saveDatabase(database, storage);
    return user;
}

/**
 * Xavfsizlik javobi orqali foydalanuvchi parolini tiklaydi.
 * @param {string} username - Login.
 * @param {string} securityAnswer - Tiklash javobi.
 * @param {string} password - Yangi parol.
 * @param {Storage} storage - Brauzer localStorage obyekti.
 * @returns {Promise<Object>} Yangilangan foydalanuvchi.
 */
export async function resetPassword(username, securityAnswer, password, storage = localStorage) {
    const database = await initializeDatabase(storage);
    const user = database.users.find((item) => normalize(item.username) === normalize(username));
    if (!user) throw new Error('Bunday foydalanuvchi topilmadi.');
    if (user.securityAnswerHash !== await hashText(normalize(securityAnswer))) throw new Error('Tiklash javobi noto‘g‘ri.');
    if (String(password).length < 6) throw new Error('Yangi parol kamida 6 belgidan iborat bo‘lishi kerak.');
    user.passwordHash = await hashText(password);
    saveDatabase(database, storage);
    return user;
}

/**
 * Foydalanuvchi profilining ism-familiyasi va rolini yangilaydi.
 * @param {string} username - Login.
 * @param {string} fullName - Yangi ism-familiya.
 * @param {Storage} storage - Brauzer localStorage obyekti.
 * @returns {Object} Yangilangan profil.
 */
export function updateUserProfile(username, fullName, storage = localStorage) {
    const saved = JSON.parse(storage.getItem(DB_KEY) || 'null');
    if (!saved) throw new Error('Ma’lumotlar bazasi topilmadi.');
    const user = saved.users.find((item) => normalize(item.username) === normalize(username));
    if (!user) throw new Error('Foydalanuvchi topilmadi.');
    if (!String(fullName).trim()) throw new Error('Ism-familiyani kiriting.');
    user.fullName = String(fullName).trim();
    saveDatabase(saved, storage);
    return user;
}

/**
 * Joriy foydalanuvchi uchun kreditlar ro'yxatini qaytaradi.
 * @param {string} username - Login.
 * @param {Storage} storage - Brauzer localStorage obyekti.
 * @returns {Promise<Array<Object>>} Kreditlar massivi.
 */
export async function loadCredits(username = 'admin', storage = localStorage) {
    const database = await initializeDatabase(storage);
    return database.credits.filter((credit) => normalize(credit.owner) === normalize(username) || normalize(username) === 'admin');
}

/**
 * Butun kredit ro'yxatini bazaga saqlaydi.
 * @param {Array<Object>} credits - Saqlanadigan kreditlar.
 * @param {Storage} storage - Brauzer localStorage obyekti.
 * @returns {Promise<void>}
 */
export async function saveCredits(credits, storage = localStorage) {
    const database = await initializeDatabase(storage);
    const ids = new Set(credits.map((credit) => credit.id));
    database.credits = [
        ...database.credits.filter((credit) => !ids.has(credit.id)),
        ...credits
    ];
    saveDatabase(database, storage);
}

/**
 * Kredit identifikatori bo'yicha yozuvni bazadan o'chiradi.
 * @param {string} creditId - O'chiriladigan kredit IDsi.
 * @param {Storage} storage - Brauzer localStorage obyekti.
 * @returns {Promise<boolean>} O'chirish bajarildimi.
 */
export async function deleteCredit(creditId, storage = localStorage) {
    const database = await initializeDatabase(storage);
    const beforeCount = database.credits.length;
    database.credits = database.credits.filter((credit) => credit.id !== creditId);
    if (database.credits.length !== beforeCount) saveDatabase(database, storage);
    return database.credits.length !== beforeCount;
}
