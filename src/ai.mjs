/**
 * Kredit nazorati uchun lokal AI tahlil moduli.
 * Moliyaviy ko'rsatkichlarga asoslangan tushuntirish va tavsiyalar beradi.
 */

/**
 * Yillik foiz bo'yicha annuitet oylik to'lovini hisoblaydi.
 * @param {number|string} amount - Kredit summasi.
 * @param {number|string} annualRate - Yillik foiz.
 * @param {number|string} termMonths - Muddat oyda.
 * @returns {number} Oylik to'lov.
 */
export function calculateMonthlyPayment(amount, annualRate, termMonths) {
    const principal = Number(amount) || 0;
    const rate = (Number(annualRate) || 0) / 100 / 12;
    const term = Number(termMonths) || 0;
    if (principal <= 0 || term <= 0) return 0;
    if (rate === 0) return principal / term;
    const growth = Math.pow(1 + rate, term);
    return principal * rate * growth / (growth - 1);
}

/**
 * Kredit ma'lumotlariga qarab to'lov qobiliyatini tahlil qiladi.
 * @param {Object} credit - Mijoz va kredit ma'lumotlari.
 * @param {string} question - Foydalanuvchi savoli.
 * @returns {{text:string,className:string,score:number,monthlyPayment:number,burden:number}} AI natijasi.
 */
export function analyzeCredit(credit = {}, question = '') {
    const amount = Number(credit.amount) || 0;
    const rate = Number(credit.rate) || 0;
    const term = Number(credit.term) || 0;
    const income = Number(credit.monthlyIncome) || 0;
    const expenses = Number(credit.monthlyExpenses) || 0;
    const guarantor = Number(credit.guarantorIncome) || 0;
    const borrower = String(credit.borrower || 'Mijoz').trim();
    const monthlyPayment = calculateMonthlyPayment(amount, rate, term);
    const combinedFreeCash = income + guarantor - expenses;
    const burden = combinedFreeCash > 0 ? monthlyPayment / combinedFreeCash * 100 : 100;
    let score = combinedFreeCash >= monthlyPayment * 1.1 ? 82 : 35;
    if (burden <= 35) score = 92;
    else if (burden <= 50) score = 72;
    else if (burden <= 70) score = 55;
    else if (combinedFreeCash > 0) score = Math.max(20, Math.round(55 - burden / 3));

    const base = `${borrower}: oylik to'lov ${formatMoney(monthlyPayment)}, erkin mablag' ${formatMoney(Math.max(0, combinedFreeCash))}, to'lov yuklamasi ${burden.toFixed(1)}%.`;
    const lowerQuestion = String(question || '').toLowerCase();
    let text;
    if (lowerQuestion.includes('qizil') || lowerQuestion.includes('kirmizi')) {
        text = score >= 55 ? `Ko‘k/toza holat: ${base}` : `QIZIL/XATAR: ${base} Kafillik yoki qo‘shimcha daromadni ko‘rib chiqing.`;
    } else if (lowerQuestion.includes('kafil') || lowerQuestion.includes('kafillik')) {
        text = `Kafil maoshi ${formatMoney(guarantor)} hisobga olindi. ${base}`;
    } else if (lowerQuestion.includes('oy') || lowerQuestion.includes('muddat')) {
        text = `${term} oylik muddatda ${base} Baholash: ${score >= 55 ? 'to‘lash imkoniyati mavjud' : 'xavf yuqori'}.`;
    } else {
        text = score >= 55
            ? `Ijobiy baho (${score}/100): ${base} Kreditni to‘lash imkoniyati mavjud deb baholandi.`
            : `Salbiy baho (${score}/100): ${base} Kredit qabul qilishdan oldin boshqa tekshiruv tavsiya qilinadi.`;
    }
    return { text, className: score >= 55 ? 'success' : 'danger', score, monthlyPayment, burden };
}

/**
 * Pul qiymatini o'zbekcha ko'rinishga formatlaydi.
 * @param {number} value - Formatlanadigan qiymat.
 * @returns {string} "so'm" qo'shilgan matn.
 */
function formatMoney(value) {
    return new Intl.NumberFormat('uz-UZ', { maximumFractionDigits: 0 }).format(Number(value) || 0) + " so'm";
}
