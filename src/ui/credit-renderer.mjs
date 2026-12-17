import {
    calculateMonthlyPayment,
    FILTER_LABELS,
    UZBEK_MONTHS,
    dueDate,
    escapeHtml,
    formatDate,
    isOverdue,
    money,
    nextPaymentDate,
    paymentStatus,
    remaining,
    shortMoney,
    toLocalDateValue
} from '../domain/credits.mjs';

const getElement = (id) => document.getElementById(id);

export function renderSummary(credits) {
    const activeCredits = credits.filter((credit) => remaining(credit) > 0);

    getElement('totalAmount').textContent = shortMoney(
        credits.reduce((total, credit) => total + Number(credit.amount), 0)
    );
    getElement('remainingAmount').textContent = shortMoney(
        credits.reduce((total, credit) => total + remaining(credit), 0)
    );
    getElement('activeTotal').textContent = activeCredits.length;
    getElement('allCount').textContent = credits.length;
    getElement('activeCount').textContent = activeCredits.length;
    getElement('completedCount').textContent = credits.length - activeCredits.length;
    renderPaymentReminders(credits);
}

function renderPaymentReminders(credits) {
    const container = getElement('paymentReminders');
    if (!container) return;

    const today = new Date();
    const reminders = credits
        .filter((credit) => remaining(credit) > 0)
        .map((credit) => ({
            credit,
            nextDate: nextPaymentDate(credit, today),
            status: paymentStatus(credit, today)
        }))
        .filter(({ status }) => ['overdue', 'today', 'tomorrow', 'soon'].includes(status))
        .sort((first, second) => first.nextDate - second.nextDate);

    container.hidden = reminders.length === 0;
    if (!reminders.length) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = `
        <div class="reminder-heading">
            <div><p class="eyebrow">OYLIK TO'LOVLAR</p><h2>To'lov eslatmalari</h2></div>
        </div>
        <div class="reminder-list">
            ${reminders.map(({ credit, nextDate, status }) => {
                const statusText = status === 'today'
                    ? 'Bugun'
                    : status === 'tomorrow'
                        ? 'Ertaga'
                        : status === 'soon'
                            ? `${Math.max(1, Math.round((nextDate - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 86_400_000))} kundan keyin`
                            : 'Muddati o‘tgan';
                return `
                    <article class="payment-reminder ${status}">
                        <div class="reminder-client">
                            <span class="reminder-icon">◷</span>
                            <div><strong>${escapeHtml(credit.borrower)}</strong><small>${statusText} · ${formatDate(nextDate)}</small></div>
                        </div>
                        <div class="reminder-payment">
                            <span>To'lanishi kerak</span>
                            <strong>${money(calculateMonthlyReminderAmount(credit))}</strong>
                        </div>
                        <button type="button" class="secondary-button reminder-pay" data-pay="${escapeHtml(credit.id)}">To'lovni ko'rish</button>
                    </article>`;
            }).join('')}
        </div>`;
}

function calculateMonthlyReminderAmount(credit) {
    return Math.min(
        remaining(credit),
        calculateMonthlyPayment(credit.amount, credit.rate, credit.term)
    );
}

export function renderCreditTable(credits, activeFilter, searchQuery, statusFilter) {
    const query = searchQuery.trim().toLocaleLowerCase('uz');
    const filteredCredits = credits.filter((credit) => {
        const isActive = remaining(credit) > 0;
        const matchesNavigation = activeFilter === 'all'
            || (activeFilter === 'active' && isActive)
            || (activeFilter === 'completed' && !isActive);
        const matchesStatus = statusFilter === 'all'
            || (statusFilter === 'active' && isActive)
            || (statusFilter === 'completed' && !isActive);

        return matchesNavigation
            && matchesStatus
            && credit.borrower.toLocaleLowerCase('uz').includes(query);
    }).sort((first, second) => second.createdAt - first.createdAt);

    getElement('resultsLabel').innerHTML = `${FILTER_LABELS[activeFilter]} <strong>${filteredCredits.length}</strong>`;
    getElement('emptyState').hidden = filteredCredits.length > 0;
    updateEmptyState(credits.length, query, activeFilter);
    getElement('creditRows').innerHTML = filteredCredits.map(renderCreditRow).join('');
}

function updateEmptyState(totalCredits, query, activeFilter) {
    const title = document.querySelector('#emptyState strong');
    const description = document.querySelector('#emptyState p');

    if (totalCredits === 0) {
        title.textContent = "Hozircha kreditlar yo'q";
        description.textContent = "Birinchi kreditni qo'shib, hisobni boshlang.";
    } else if (query) {
        title.textContent = 'Mos kredit topilmadi';
        description.textContent = "Qidiruv so'zini o'zgartirib ko'ring.";
    } else {
        title.textContent = `${FILTER_LABELS[activeFilter]} mavjud emas`;
        description.textContent = "Boshqa bo'limni tanlang yoki yangi kredit qo'shing.";
    }
}

function renderCreditRow(credit) {
    const outstanding = remaining(credit);
    const overdue = isOverdue(credit, new Date());
    const nextPayment = nextPaymentDate(credit, new Date());
    const monthlyStatus = paymentStatus(credit, new Date());
    const rowOverdue = overdue || monthlyStatus === 'overdue';
    const initials = credit.borrower.trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toLocaleUpperCase('uz');
    const issueDate = formatDate(new Date(`${credit.date}T00:00:00`));
    const statusClass = rowOverdue ? 'is-overdue' : outstanding ? 'is-active' : 'is-completed';
    const statusText = rowOverdue ? 'Muddati tugadi' : outstanding ? 'Faol' : 'Yakunlangan';
    const paymentAction = outstanding
        ? `<button class="pay-button" data-pay="${escapeHtml(credit.id)}" title="To'lov qayd etish">To'lov</button>`
        : '';

    return `<tr>
        <td><div class="client-cell"><span class="avatar">${escapeHtml(initials)}</span><span><strong>${escapeHtml(credit.borrower)}</strong><small>${issueDate}</small></span></div></td>
        <td class="amount-cell">${money(Number(credit.amount))}</td>
        <td>${Number(credit.rate)}%</td>
        <td><span>${Number(credit.term)} oy</span><small class="due-date">Keyingi to'lov: ${formatDate(nextPayment)}</small></td>
        <td><strong class="outstanding">${money(outstanding)}</strong></td>
        <td><span class="status-pill ${statusClass}"><span></span>${statusText}</span></td>
        <td><div class="row-actions">${paymentAction}<button class="delete-button" data-delete="${escapeHtml(credit.id)}" title="Kreditni o'chirish" aria-label="Kreditni o'chirish">×</button></div></td>
    </tr>`;
}

export function renderCalendar(calendarMonth, selectedDate) {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const leadingDays = (firstDay.getDay() + 6) % 7;
    const cellCount = Math.ceil((leadingDays + lastDay.getDate()) / 7) * 7;
    const todayValue = toLocalDateValue(new Date());
    const days = [];

    for (let index = 0; index < cellCount; index += 1) {
        const date = new Date(year, month, index - leadingDays + 1);
        const value = toLocalDateValue(date);
        const classNames = ['calendar-day'];

        if (date.getMonth() !== month) classNames.push('muted');
        if (value === todayValue) classNames.push('today');
        if (value === selectedDate) classNames.push('selected');

        days.push(`<button type="button" class="${classNames.join(' ')}" data-calendar-date="${value}" aria-label="${formatDate(date)}">${date.getDate()}</button>`);
    }

    getElement('calendarMonthLabel').textContent = new Intl.DateTimeFormat('uz-UZ', {
        year: 'numeric'
    }).format(calendarMonth) + ` ${UZBEK_MONTHS[month]}`;
    getElement('calendarGrid').innerHTML = days.join('');
}

export function showAiAnswer(target, answer) {
    target.textContent = answer.text;
    target.className = `ai-answer ${answer.className}`;
}
