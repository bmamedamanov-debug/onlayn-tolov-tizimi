export const UZBEK_MONTHS = [
    'yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun',
    'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'
];

export const UZBEK_WEEKDAYS = [
    'yakshanba', 'dushanba', 'seshanba', 'chorshanba',
    'payshanba', 'juma', 'shanba'
];

export const FILTER_LABELS = {
    all: 'Barcha kreditlar',
    active: 'Faol kreditlar',
    completed: 'Yakunlangan kreditlar'
};

export function money(value) {
    return new Intl.NumberFormat('uz-UZ', { maximumFractionDigits: 0 }).format(value) + " so'm";
}

export function shortMoney(value) {
    if (value >= 1_000_000_000) {
        return (value / 1_000_000_000).toFixed(1).replace('.', ',') + ' mlrd';
    }
    if (value >= 1_000_000) {
        return (value / 1_000_000).toFixed(1).replace('.', ',') + ' mln';
    }
    return money(value);
}

export function formatDate(date) {
    return `${date.getDate()}-${UZBEK_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function toLocalDateValue(date) {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
}

export function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
}

export function remaining(credit) {
    return Math.max(0, Number(credit.amount) - Number(credit.paid || 0));
}

export function dueDate(credit) {
    const [year, month, day] = credit.date.split('-').map(Number);
    const targetMonth = new Date(year, month - 1 + Number(credit.term), 1);
    const lastDay = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0).getDate();
    targetMonth.setDate(Math.min(day, lastDay));
    return targetMonth;
}

export function nextPaymentDate(credit, today = new Date()) {
    const [year, month, day] = credit.date.split('-').map(Number);
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    for (let offset = 0; offset < Number(credit.term); offset += 1) {
        const paymentMonth = new Date(year, month - 1 + offset, 1);
        const lastDay = new Date(paymentMonth.getFullYear(), paymentMonth.getMonth() + 1, 0).getDate();
        paymentMonth.setDate(Math.min(day, lastDay));
        if (paymentMonth >= startOfToday) return paymentMonth;
    }

    return dueDate(credit);
}

export function paymentStatus(credit, today = new Date()) {
    const outstanding = remaining(credit);
    if (outstanding <= 0) return 'completed';

    const nextDate = nextPaymentDate(credit, today);
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const days = Math.round((nextDate - startOfToday) / 86_400_000);

    if (days < 0) return 'overdue';
    if (days === 0) return 'today';
    if (days === 1) return 'tomorrow';
    if (days <= 7) return 'soon';
    return 'active';
}

export function isOverdue(credit, today) {
    const deadline = dueDate(credit);
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    return remaining(credit) > 0 && deadline <= startOfToday;
}

export function calculateMonthlyPayment(amount, rate, termMonths) {
    const principal = Number(amount) || 0;
    const months = Number(termMonths) || 0;
    const annualRate = Number(rate) || 0;
    if (!principal || !months) return 0;

    const monthlyRate = annualRate / 100 / 12;
    if (monthlyRate <= 0) return principal / months;

    const growth = Math.pow(1 + monthlyRate, months);
    return (principal * monthlyRate * growth) / (growth - 1);
}

export function buildAffordabilityAnswer(questionText, creditData) {
    const amount = Number(creditData.amount) || 0;
    const rate = Number(creditData.rate) || 0;
    const term = Number(creditData.term) || 0;
    const monthlyIncome = Number(creditData.monthlyIncome) || 0;
    const monthlyExpenses = Number(creditData.monthlyExpenses) || 0;
    const guarantorIncome = Number(creditData.guarantorIncome) || 0;
    const borrowerName = String(creditData.borrower || 'Mijoz').trim() || 'Mijoz';
    const normalizedQuestion = String(questionText || '').trim().toLowerCase();

    if (!amount || !rate || !term || !monthlyIncome) {
        return {
            text: "Kredit ma'lumotlarini to'liq kiriting: kredit miqdori, foiz, muddat va oylik maosh.",
            className: 'neutral'
        };
    }

    const monthlyPayment = calculateMonthlyPayment(amount, rate, term);
    const freeCash = monthlyIncome + guarantorIncome - monthlyExpenses;
    const canAfford = freeCash >= monthlyPayment * 1.1;
    const affordabilityGap = Math.max(0, monthlyPayment * 1.1 - freeCash);
    const baseText = `${borrowerName} uchun oylik to'lov ${money(monthlyPayment)}, erkin mablag' ${money(Math.max(0, freeCash))}.`;

    let answer = `${canAfford ? 'Bu mijoz to‘lay oladi' : 'Bu mijoz to‘la olmaydi'}. ${baseText}`;
    if (
        normalizedQuestion.includes('6 oy')
        || normalizedQuestion.includes('6 oyga')
        || normalizedQuestion.includes('6 oylik')
    ) {
        answer = `${canAfford ? `Ha, ${borrowerName} 6 oyga to‘lay oladi.` : `Yo‘q, ${borrowerName} 6 oyga to‘la olmaydi.`} ${baseText}`;
    } else if (
        normalizedQuestion.includes('maosh')
        || normalizedQuestion.includes('daromad')
        || normalizedQuestion.includes('oylik')
    ) {
        answer = `Oylik daromad ${money(monthlyIncome)} va kafillik ${money(guarantorIncome)} bilan ${canAfford ? 'kredit to‘lovga yetadi' : 'yetmaydi'}. ${baseText}`;
    } else if (
        normalizedQuestion.includes('kafillik')
        || normalizedQuestion.includes('guarantor')
        || normalizedQuestion.includes('kafil')
    ) {
        answer = `Kafillik ma'lumotlari bilan umumiy imkoniyat ${money(freeCash)}. ${canAfford ? 'Kafil bo‘lib ham to‘lovga yetadi.' : `Qolgan yetishmovchilik ${money(affordabilityGap)}.`}`;
    } else if (
        normalizedQuestion.includes('oladimi')
        || normalizedQuestion.includes('olmaydimi')
        || normalizedQuestion.includes('to‘lay')
        || normalizedQuestion.includes("to'lay")
    ) {
        answer = `${canAfford ? 'Ha, to‘lay oladi.' : 'Yo‘q, to‘la olmaydi.'} ${baseText}`;
    }

    if (
        normalizedQuestion.includes('qizil')
        || normalizedQuestion.includes('kirmizi')
        || normalizedQuestion.includes('danger')
    ) {
        answer = canAfford
            ? answer
            : `KIZIL: ${borrowerName} bu kreditni to‘la olmaydi. ${money(affordabilityGap)} qo‘shimcha daromad kerak.`;
    }

    return { text: answer, className: canAfford ? 'success' : 'danger' };
}
