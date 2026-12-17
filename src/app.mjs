/**
 * Kredit nazorati ilovasining barcha UI hodisalarini, ma'lumotlar bazasi va AI modulini bog'lovchi controller fayli.
 */

import {
    UZBEK_WEEKDAYS,
    formatDate,
    money,
    remaining,
    toLocalDateValue
} from './domain/credits.mjs';
import {
    initializeDatabase,
    loadCredits,
    loginUser,
    registerUser,
    resetPassword,
    saveCredits,
    deleteCredit,
    updateUserProfile
} from './db.mjs';
import { analyzeCredit } from './ai.mjs';
import './api.mjs';
import { renderCalendar, renderCreditTable, renderSummary, showAiAnswer } from './ui/credit-renderer.mjs';

const elements = {
    dialog: document.getElementById('creditDialog'),
    form: document.getElementById('creditForm'),
    dateInput: document.getElementById('creditDateInput'),
    calendarGrid: document.getElementById('calendarGrid'),
    creditFields: document.getElementById('creditFields'),
    paymentFields: document.getElementById('paymentFields'),
    formError: document.getElementById('formError'),
    searchInput: document.getElementById('searchInput'),
    statusFilter: document.getElementById('statusFilter'),
    aiQuestionInput: document.getElementById('aiQuestionInput'),
    aiInsight: document.getElementById('aiInsight'),
    dialogAiQuestion: document.getElementById('dialogAiQuestion'),
    loanPrediction: document.getElementById('loanPrediction'),
    loginScreen: document.getElementById('loginScreen'),
    loginForm: document.getElementById('loginForm'),
    loginError: document.getElementById('loginError'),
    profileDialog: document.getElementById('profileDialog'),
    profileForm: document.getElementById('profileForm'),
    registerDialog: document.getElementById('registerDialog'),
    registerForm: document.getElementById('registerForm'),
    resetDialog: document.getElementById('resetDialog'),
    resetForm: document.getElementById('resetForm')
};

const state = {
    credits: [],
    activeFilter: 'all',
    dialogMode: 'credit',
    paymentCreditId: null,
    calendarMonth: new Date(),
    profile: loadProfile()
};

/**
 * Session xotirasidan joriy kirgan profilni yuklaydi.
 * @returns {Object|null} Profil obyekti yoki bo'sh qiymat.
 */
function loadProfile() {
    try {
        const saved = JSON.parse(sessionStorage.getItem('hisob-profile-v1') || 'null');
        return saved || null;
    } catch (error) {
        console.error('Profil ma’lumotlarini o‘qib bo‘lmadi:', error);
        return null;
    }
}

/**
 * Joriy profilni session xotirasiga saqlaydi.
 * @param {Object} profile - Saqlanadigan profil.
 * @returns {void}
 */
function saveProfile(profile) {
    sessionStorage.setItem('hisob-profile-v1', JSON.stringify(profile));
}

/**
 * Profil ma'lumotlarini yon menyudagi elementlarga chiqaradi.
 * @returns {void}
 */
function updateProfileUi() {
    if (!state.profile) return;

    const initials = state.profile.fullName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toLocaleUpperCase('uz');

    document.getElementById('profileAvatar').textContent = initials;
    document.getElementById('profileName').textContent = state.profile.fullName;
    document.getElementById('profileRole').textContent = state.profile.role;
}

/**
 * Profil tahrirlash modalini ochadi.
 * @returns {void}
 */
function openProfileDialog() {
    if (!state.profile) return;
    document.getElementById('profileFullName').value = state.profile.fullName;
    document.getElementById('profileUsername').value = state.profile.username;
    document.getElementById('profileRoleInput').value = state.profile.role;
    elements.profileDialog.showModal();
}

/**
 * Umumiy hisoblagichlar va kredit jadvalini qayta chizadi.
 * @returns {void}
 */
function render() {
    renderSummary(state.credits);
    renderCreditTable(
        state.credits,
        state.activeFilter,
        elements.searchInput.value,
        elements.statusFilter.value
    );
}

/**
 * Kredit/AI formadan moliyaviy maydonlarni yig'adi.
 * @returns {{borrower:string,amount:number,rate:number,term:number,monthlyIncome:number,monthlyExpenses:number,guarantorIncome:number}} Normalizatsiya qilingan ma'lumot.
 */
function getCreditFormData() {
    const formData = new FormData(elements.form);

    return {
        borrower: String(formData.get('borrower') || '').trim(),
        amount: Number(formData.get('amount') || 0),
        rate: Number(formData.get('rate') || 0),
        term: Number(formData.get('term') || 0),
        monthlyIncome: Number(formData.get('monthlyIncome') || 0),
        monthlyExpenses: Number(formData.get('monthlyExpenses') || 0),
        guarantorIncome: Number(formData.get('guarantorIncome') || 0)
    };
}

/**
 * Foydalanuvchi savolini lokal AI moduli bilan tahlil qiladi.
 * @param {string} question - Foydalanuvchi savoli.
 * @param {HTMLElement} target - Javob chiqariladigan element.
 * @returns {void}
 */
function answerQuestion(question, target) {
    const data = getCreditFormData();
    const fallback = target === elements.aiInsight
        ? state.credits.find((credit) => question.toLowerCase().includes(credit.borrower.toLowerCase())) || state.credits[0]
        : null;
    const profile = fallback?.profile || {};
    const answer = analyzeCredit({
        borrower: data.borrower || fallback?.borrower || 'Mijoz',
        amount: data.amount || fallback?.amount || 0,
        rate: data.rate || fallback?.rate || 0,
        term: data.term || fallback?.term || 0,
        monthlyIncome: data.monthlyIncome || profile.monthlyIncome || 0,
        monthlyExpenses: data.monthlyExpenses || profile.monthlyExpenses || 0,
        guarantorIncome: data.guarantorIncome || profile.guarantorIncome || 0
    }, question);
    showAiAnswer(target, answer);
}

/**
 * Modal ichidagi maydon guruhini faollashtiradi yoki bloklaydi.
 * @param {HTMLElement} container - Maydonlar konteyneri.
 * @param {boolean} disabled - Bloklash holati.
 * @returns {void}
 */
function setFieldsDisabled(container, disabled) {
    container.querySelectorAll('input').forEach((input) => {
        input.disabled = disabled;
    });
}

/**
 * Yangi kredit qo'shish modalini tayyorlaydi va ochadi.
 * @returns {void}
 */
function openCreditDialog() {
    state.dialogMode = 'credit';
    elements.form.reset();

    const today = new Date();
    elements.dateInput.value = toLocalDateValue(today);
    state.calendarMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    renderCalendar(state.calendarMonth, elements.dateInput.value);

    elements.creditFields.hidden = false;
    elements.paymentFields.hidden = true;
    setFieldsDisabled(elements.creditFields, false);
    setFieldsDisabled(elements.paymentFields, true);
    document.getElementById('dialogEyebrow').textContent = 'YANGI YOZUV';
    document.getElementById('dialogTitle').textContent = "Kredit qo'shish";
    document.getElementById('submitDialog').textContent = 'Kreditni saqlash';
    elements.formError.textContent = '';
    elements.dialog.showModal();
    elements.form.elements.borrower.focus();
}

/**
 * Tanlangan kredit uchun to'lov modalini ochadi.
 * @param {string} creditId - Kredit identifikatori.
 * @returns {void}
 */
function openPaymentDialog(creditId) {
    const credit = state.credits.find((item) => item.id === creditId);
    if (!credit) return;

    state.dialogMode = 'payment';
    state.paymentCreditId = creditId;
    elements.form.reset();
    elements.creditFields.hidden = true;
    elements.paymentFields.hidden = false;
    setFieldsDisabled(elements.creditFields, true);
    setFieldsDisabled(elements.paymentFields, false);
    document.getElementById('paymentBorrower').textContent = `${credit.borrower} uchun qoldiq: ${money(remaining(credit))}`;
    elements.form.elements.payment.max = remaining(credit);
    document.getElementById('dialogEyebrow').textContent = 'TO‘LOV QAYDI';
    document.getElementById('dialogTitle').textContent = "To'lov kiritish";
    document.getElementById('submitDialog').textContent = 'To‘lovni saqlash';
    elements.formError.textContent = '';
    elements.dialog.showModal();
    elements.form.elements.payment.focus();
}

/**
 * Sahifa ko'rinishini kreditlar yoki bosh sahifa holatiga o'zgartiradi.
 * @param {string} view - Sahifa nomi.
 * @returns {void}
 */
function showView(view) {
    document.querySelector('.main-content').dataset.view = view;
    document.querySelectorAll('.breadcrumb a').forEach((link) => {
        if (link.hash === `#${view}`) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
    });
    history.replaceState(null, '', `#${view}`);

    if (view === 'credits') {
        state.activeFilter = 'all';
        elements.statusFilter.value = 'all';
        elements.searchInput.value = '';
        document.querySelectorAll('.nav-item').forEach((item) => {
            item.classList.toggle('active', item.dataset.filter === 'all');
        });
        render();
    }
}

/**
 * Kredit formasini validatsiya qilib yangi yozuv qo'shadi.
 * @returns {boolean} Saqlash bajarildimi.
 */
function handleCreditSubmit() {
    const data = new FormData(elements.form);
    const amount = Number(data.get('amount'));
    const rate = Number(data.get('rate'));
    const term = Number(data.get('term'));
    const monthlyIncome = Number(data.get('monthlyIncome'));
    const monthlyExpenses = Number(data.get('monthlyExpenses'));
    const borrower = String(data.get('borrower') || '').trim();
    const date = String(data.get('date') || '');

    if (!borrower || !Number.isFinite(amount) || amount <= 0
        || !Number.isFinite(rate) || rate < 0 || rate > 100
        || !Number.isInteger(term) || term < 1 || term > 600
        || !Number.isFinite(monthlyIncome) || monthlyIncome < 0
        || !Number.isFinite(monthlyExpenses) || monthlyExpenses < 0
        || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        elements.formError.textContent = "Maydonlarni to'g'ri va to'liq to'ldiring.";
        return false;
    }
    const profile = {
        monthlyIncome: Number(data.get('monthlyIncome') || 0),
        monthlyExpenses: Number(data.get('monthlyExpenses') || 0),
        employment: String(data.get('employment') || '').trim(),
        guarantorName: String(data.get('guarantorName') || '').trim(),
        guarantorIncome: Number(data.get('guarantorIncome') || 0),
        guarantorPhone: String(data.get('guarantorPhone') || '').trim()
    };

    state.credits.push({
        id: crypto.randomUUID(),
        owner: state.profile?.username || 'admin',
        borrower: String(data.get('borrower')).trim(),
        amount: Number(data.get('amount')),
        rate: Number(data.get('rate')),
        term: Number(data.get('term')),
        date: String(data.get('date')),
        paid: 0,
        profile,
        payments: [],
        createdAt: Date.now()
    });
    return true;
}

/**
 * Qisman yoki to'liq to'lovni kreditga qo'shadi.
 * @returns {boolean} To'lov saqlandi yoki yo'q.
 */
function handlePaymentSubmit() {
    const credit = state.credits.find((item) => item.id === state.paymentCreditId);
    const payment = Number(elements.form.elements.payment.value);

    if (!credit || !payment || payment > remaining(credit)) {
        elements.formError.textContent = "To'lov miqdori qoldiqdan oshmasligi kerak.";
        return false;
    }

    credit.paid = Number(credit.paid || 0) + payment;
    credit.payments = Array.isArray(credit.payments) ? credit.payments : [];
    credit.payments.push({ amount: payment, date: toLocalDateValue(new Date()) });
    return true;
}

/**
 * Ilovaning barcha login, profil, kredit, to'lov va filtr hodisalarini bog'laydi.
 * @returns {void}
 */
function bindEvents() {
    elements.loginForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const data = new FormData(elements.loginForm);
        const username = String(data.get('username') || '').trim();
        const password = String(data.get('password') || '');

        if (!username || password.length < 4) {
            elements.loginError.textContent = "Login va kamida 4 belgili parol kiriting.";
            return;
        }

        loginUser(username, password)
            .then((user) => {
                state.profile = {
                    username: user.username,
                    fullName: user.fullName,
                    role: user.role
                };
                saveProfile(state.profile);
                updateProfileUi();
                loadCredits(user.username).then((credits) => {
                    state.credits = credits;
                    elements.loginScreen.hidden = true;
                    render();
                });
            })
            .catch((error) => {
                elements.loginError.textContent = error.message;
            });
    });

    document.getElementById('openRegister').addEventListener('click', () => {
        elements.registerForm.reset();
        document.getElementById('registerError').textContent = '';
        elements.registerDialog.showModal();
        elements.registerForm.elements.fullName.focus();
    });
    document.getElementById('closeRegister').addEventListener('click', () => elements.registerDialog.close());
    document.getElementById('cancelRegister').addEventListener('click', () => elements.registerDialog.close());
    elements.registerDialog.addEventListener('click', (event) => {
        if (event.target === elements.registerDialog) elements.registerDialog.close();
    });
    elements.registerForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const data = new FormData(elements.registerForm);
        const password = String(data.get('password') || '');
        const confirmPassword = String(data.get('confirmPassword') || '');
        const errorElement = document.getElementById('registerError');

        if (password !== confirmPassword) {
            errorElement.textContent = "Parollar bir xil bo'lishi kerak.";
            return;
        }

        registerUser({
            fullName: String(data.get('fullName') || ''),
            username: String(data.get('username') || ''),
            password,
            securityAnswer: String(data.get('securityAnswer') || '')
        }).then((user) => {
            elements.registerDialog.close();
            elements.loginForm.elements.username.value = user.username;
            elements.loginPassword.value = '';
            elements.loginError.textContent = "Akkaunt yaratildi. Parol bilan tizimga kiring.";
            elements.loginForm.elements.username.focus();
        }).catch((error) => {
            errorElement.textContent = error.message;
        });
    });

    document.getElementById('openPasswordReset').addEventListener('click', () => {
        elements.resetForm.reset();
        document.getElementById('resetError').textContent = '';
        elements.resetDialog.showModal();
        elements.resetForm.elements.username.focus();
    });
    document.getElementById('closeReset').addEventListener('click', () => elements.resetDialog.close());
    document.getElementById('cancelReset').addEventListener('click', () => elements.resetDialog.close());
    elements.resetDialog.addEventListener('click', (event) => {
        if (event.target === elements.resetDialog) elements.resetDialog.close();
    });
    elements.resetForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const data = new FormData(elements.resetForm);
        const password = String(data.get('password') || '');
        const confirmPassword = String(data.get('confirmPassword') || '');
        const errorElement = document.getElementById('resetError');

        if (password !== confirmPassword) {
            errorElement.textContent = "Yangi parollar bir xil bo'lishi kerak.";
            return;
        }

        resetPassword(
            String(data.get('username') || ''),
            String(data.get('securityAnswer') || ''),
            password
        ).then((user) => {
            elements.resetDialog.close();
            elements.loginForm.elements.username.value = user.username;
            elements.loginPassword.value = '';
            elements.loginError.textContent = "Parol tiklandi. Yangi parol bilan kiring.";
            elements.loginForm.elements.username.focus();
        }).catch((error) => {
            errorElement.textContent = error.message;
        });
    });

    document.getElementById('profileTrigger').addEventListener('click', openProfileDialog);
    document.getElementById('closeProfile').addEventListener('click', () => elements.profileDialog.close());
    elements.profileDialog.addEventListener('click', (event) => {
        if (event.target === elements.profileDialog) elements.profileDialog.close();
    });
    elements.profileForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const fullName = document.getElementById('profileFullName').value.trim();
        if (!fullName) return;
        try {
            const user = updateUserProfile(state.profile.username, fullName);
            state.profile.fullName = user.fullName;
            saveProfile(state.profile);
            updateProfileUi();
            elements.profileDialog.close();
        } catch (error) {
            alert(error.message);
        }
    });
    document.getElementById('logoutButton').addEventListener('click', () => {
        sessionStorage.removeItem('hisob-profile-v1');
        state.profile = null;
        elements.profileDialog.close();
        elements.loginForm.reset();
        elements.loginError.textContent = '';
        elements.loginScreen.hidden = false;
        document.getElementById('loginUsername').focus();
    });

    document.getElementById('addCreditButton').addEventListener('click', openCreditDialog);
    document.getElementById('emptyAddButton').addEventListener('click', openCreditDialog);

    elements.calendarGrid.addEventListener('click', (event) => {
        const button = event.target.closest('[data-calendar-date]');
        if (!button) return;

        elements.dateInput.value = button.dataset.calendarDate;
        const [year, month, day] = elements.dateInput.value.split('-').map(Number);
        state.calendarMonth = new Date(year, month - 1, day);
        renderCalendar(state.calendarMonth, elements.dateInput.value);
    });

    document.querySelectorAll('.calendar-nav').forEach((button) => {
        button.addEventListener('click', () => {
            const direction = button.dataset.calendarNav === 'prev' ? -1 : 1;
            state.calendarMonth = new Date(
                state.calendarMonth.getFullYear(),
                state.calendarMonth.getMonth() + direction,
                1
            );
            renderCalendar(state.calendarMonth, elements.dateInput.value);
        });
    });

    elements.dateInput.addEventListener('change', () => {
        if (!elements.dateInput.value) return;
        const [year, month, day] = elements.dateInput.value.split('-').map(Number);
        state.calendarMonth = new Date(year, month - 1, day);
        renderCalendar(state.calendarMonth, elements.dateInput.value);
    });

    [
        elements.form.elements.amount,
        elements.form.elements.rate,
        elements.form.elements.term,
        elements.form.elements.monthlyIncome,
        elements.form.elements.monthlyExpenses,
        elements.form.elements.guarantorIncome,
        elements.form.elements.borrower
    ].forEach((field) => field.addEventListener('input', () => {
        if (elements.dialogAiQuestion.value.trim()) {
            answerQuestion(elements.dialogAiQuestion.value, elements.loanPrediction);
        }
    }));

    document.getElementById('aiAnalyzeButton').addEventListener('click', () => {
        const question = elements.aiQuestionInput.value.trim() || "Bu mijoz 6 oyga to'lay oladimi?";
        answerQuestion(question, elements.aiInsight);
    });
    document.getElementById('dialogAiAskButton').addEventListener('click', () => {
        const question = elements.dialogAiQuestion.value.trim() || "Bu mijoz 6 oyga to'lay oladimi?";
        answerQuestion(question, elements.loanPrediction);
    });

    document.getElementById('closeDialog').addEventListener('click', () => elements.dialog.close());
    document.getElementById('cancelDialog').addEventListener('click', () => elements.dialog.close());
    elements.dialog.addEventListener('click', (event) => {
        if (event.target === elements.dialog) elements.dialog.close();
    });
    elements.searchInput.addEventListener('input', render);
    elements.statusFilter.addEventListener('change', render);

    document.querySelectorAll('.brand[href="#home"], .breadcrumb a').forEach((link) => {
        link.addEventListener('click', (event) => {
            event.preventDefault();
            showView(link.hash.slice(1));
        });
    });

    document.querySelectorAll('.nav-item').forEach((button) => {
        button.addEventListener('click', () => {
            showView('credits');
            state.activeFilter = button.dataset.filter;
            document.querySelectorAll('.nav-item').forEach((item) => {
                item.classList.toggle('active', item === button);
            });
            elements.statusFilter.value = 'all';
            elements.searchInput.value = '';
            render();
        });
    });

    document.getElementById('creditRows').addEventListener('click', (event) => {
        const payButton = event.target.closest('[data-pay]');
        const deleteButton = event.target.closest('[data-delete]');

        if (payButton) openPaymentDialog(payButton.dataset.pay);
        if (deleteButton && confirm("Ushbu kreditni o'chirishni xohlaysizmi?")) {
            state.credits = state.credits.filter((credit) => credit.id !== deleteButton.dataset.delete);
            deleteCredit(deleteButton.dataset.delete);
            render();
        }
    });
    document.getElementById('paymentReminders').addEventListener('click', (event) => {
        const payButton = event.target.closest('[data-pay]');
        if (payButton) openPaymentDialog(payButton.dataset.pay);
    });

    elements.form.addEventListener('submit', (event) => {
        event.preventDefault();
        let saved = true;
        if (state.dialogMode === 'credit') saved = handleCreditSubmit();
        else saved = handlePaymentSubmit();

        if (!saved) return;
        saveCredits(state.credits);
        elements.dialog.close();
        render();
    });
}

/**
 * Ma'lumotlar bazasi va UI ni ishga tushiradi.
 * @returns {void}
 */
function initialize() {
    const today = new Date();
    document.getElementById('todayLabel').textContent = `${UZBEK_WEEKDAYS[today.getDay()]}, ${formatDate(today)}`;
    initializeDatabase().then(async () => {
        if (state.profile) {
            state.credits = await loadCredits(state.profile.username);
        }
        bindEvents();
        if (state.profile) {
            updateProfileUi();
            elements.loginScreen.hidden = true;
        } else {
            elements.loginScreen.hidden = false;
            document.getElementById('loginUsername').focus();
        }
        showView(location.hash === '#credits' ? 'credits' : 'home');
        render();
        window.setInterval(render, 60_000);
    });
}

initialize();
