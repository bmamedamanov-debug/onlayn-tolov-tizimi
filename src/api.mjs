/**
 * Kredit nazorati loyihasi uchun ochiq window.KreditNazoratiAPI JSON uslubidagi interfeys moduli.
 */

import { initializeDatabase, loadCredits, saveCredits } from './db.mjs';
import { analyzeCredit } from './ai.mjs';

/**
 * API javobini standart {ok,data/error} strukturasiga keltiradi.
 * @param {boolean} ok - Amal muvaffaqiyatli bo'ldimi.
 * @param {*} value - Qaytariladigan ma'lumot yoki xato.
 * @returns {{ok:boolean,data?:*,error?:string}} JSON uslubidagi javob.
 */
function response(ok, value) {
    return ok ? { ok: true, data: value } : { ok: false, error: String(value?.message || value || 'Xatolik yuz berdi') };
}

/**
 * Xavfsiz kredit obyekti yaratadi va majburiy maydonlarni tekshiradi.
 * @param {Object} payload - Kredit qo'shish ma'lumotlari.
 * @returns {Promise<Object>} Yangi kredit.
 */
async function createCredit(payload = {}) {
    const amount = Number(payload.amount);
    const rate = Number(payload.rate);
    const term = Number(payload.term);
    if (!String(payload.borrower || '').trim()) throw new Error("Mijoz ism-familiyasi majburiy.");
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Kredit miqdori 0 dan katta bo'lishi kerak.");
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw new Error("Foiz 0 dan 100 gacha bo'lishi kerak.");
    if (!Number.isInteger(term) || term <= 0 || term > 600) throw new Error("Muddat 1 dan 600 oy gacha bo'lishi kerak.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(payload.date || ''))) throw new Error("Berilgan sana noto'g'ri.");

    const credits = await loadCredits(payload.owner || 'admin');
    const credit = {
        id: crypto.randomUUID ? crypto.randomUUID() : `credit-${Date.now()}`,
        owner: payload.owner || 'admin',
        borrower: String(payload.borrower).trim(),
        amount,
        rate,
        term,
        date: String(payload.date),
        paid: 0,
        profile: {
            monthlyIncome: Number(payload.monthlyIncome) || 0,
            monthlyExpenses: Number(payload.monthlyExpenses) || 0,
            employment: String(payload.employment || '').trim(),
            guarantorName: String(payload.guarantorName || '').trim(),
            guarantorIncome: Number(payload.guarantorIncome) || 0,
            guarantorPhone: String(payload.guarantorPhone || '').trim()
        },
        payments: [],
        createdAt: Date.now()
    };
    await saveCredits([...credits, credit]);
    return credit;
}

const API = {
    /**
     * Barcha demo va saqlangan kreditlarni qaytaradi.
     * @returns {Promise<Object>} Barcha kreditlar bilan javob.
     */
    async getCredits() {
        try {
            await initializeDatabase();
            return response(true, await loadCredits());
        } catch (error) {
            return response(false, error);
        }
    },
    /**
     * Validatsiya qilingan kredit qo'shadi.
     * @param {Object} payload - Kredit maydonlari.
     * @returns {Promise<Object>} Yaratilgan kredit bilan javob.
     */
    async createCredit(payload) {
        try {
            return response(true, await createCredit(payload));
        } catch (error) {
            return response(false, error);
        }
    },
    /**
     * Kredit bo'yicha AI tahlil natijasini qaytaradi.
     * @param {Object} payload - Kredit va mijoz ma'lumotlari.
     * @param {string} question - AI savoli.
     * @returns {Object} Lokal AI natijasi bilan javob.
     */
    analyze(payload = {}, question = '') {
        return response(true, analyzeCredit(payload, question));
    }
};

window.KreditNazoratiAPI = Object.freeze(API);
