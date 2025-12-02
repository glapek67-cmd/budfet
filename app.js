import { db, auth, collection, addDoc, getDocs, updateDoc, deleteDoc, doc, onSnapshot, query, where, writeBatch, onAuthStateChanged, signInWithEmailAndPassword, signOut } from './firebase.js';

// --- STAN APLIKACJI ---
let currentUser = null;
let state = {
    accounts: [],
    categories: [],
    transactions: [],
    recurring: [],
    currentMonth: new Date().getMonth(),
    currentYear: new Date().getFullYear()
};
let unsubscribeListeners = [];

// --- ELEMENTY DOM ---
const loginScreen = document.getElementById('login-screen');
const appContainer = document.getElementById('app-container');
const loginForm = document.getElementById('login-form');
const logoutBtn = document.getElementById('logout-btn');

// --- NAWIGACJA ---
document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const targetId = e.target.dataset.target;
        document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
        document.getElementById(targetId).classList.add('active');
        document.querySelectorAll('.nav-btn').forEach(el => el.classList.remove('active'));
        e.target.classList.add('active');

        if (targetId === 'calendar-view') renderCalendar();
        if (targetId === 'reports-view') renderReports();
    });
});

// --- AUTHENTICATION ---
onAuthStateChanged(auth, (user) => {
    if (user) {
        currentUser = user;
        loginScreen.style.display = 'none';
        appContainer.style.display = 'block';
        initAppData();
    } else {
        currentUser = null;
        loginScreen.style.display = 'block';
        appContainer.style.display = 'none';
        detachListeners();
    }
});

loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    try {
        await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
        document.getElementById('login-error').textContent = "Błąd logowania: " + error.message;
    }
});

logoutBtn.addEventListener('click', () => {
    signOut(auth);
});

// --- DANE I LISTENERY ---
function initAppData() {
    if (!currentUser) return;

    const uid = currentUser.uid;

    // 1. Konta
    const qAccounts = query(collection(db, `users/${uid}/accounts`));
    unsubscribeListeners.push(onSnapshot(qAccounts, (snapshot) => {
        state.accounts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        renderAccounts();
        updateAccountSelects();
        updateSummary();
    }));

    // 2. Kategorie
    const qCategories = query(collection(db, `users/${uid}/categories`));
    unsubscribeListeners.push(onSnapshot(qCategories, (snapshot) => {
        state.categories = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        if (state.categories.length === 0) initDefaultCategories();
        renderCategories();
        updateCategorySelect();
    }));

    // 3. Transakcje (wszystkie dla uproszczenia w małej skali, w dużej skali należałoby robić paginację/zakres dat)
    // Pobieramy wszystkie, żeby móc robić raporty i historię.
    const qTransactions = query(collection(db, `users/${uid}/transactions`));
    unsubscribeListeners.push(onSnapshot(qTransactions, (snapshot) => {
        state.transactions = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        // Konwersja daty timestamp -> Date string/obj
        state.transactions.forEach(t => {
            // Firestore timestamp to Date
            if (t.date && t.date.seconds) t.date = new Date(t.date.seconds * 1000);
            else t.date = new Date(t.date);
        });
        state.transactions.sort((a, b) => b.date - a.date);
        renderTransactions();
        renderCalendar(); // Refresh calendar if open
        renderReports(); // Refresh reports if open
        updateSummary();
    }));

    // 4. Zlecenia stałe
    const qRecurring = query(collection(db, `users/${uid}/recurring`));
    unsubscribeListeners.push(onSnapshot(qRecurring, (snapshot) => {
        state.recurring = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        renderRecurring();
        checkRecurringOrders();
    }));
}

function detachListeners() {
    unsubscribeListeners.forEach(unsubscribe => unsubscribe());
    unsubscribeListeners = [];
    state = { accounts: [], categories: [], transactions: [], recurring: [], currentMonth: new Date().getMonth(), currentYear: new Date().getFullYear() };
}

async function initDefaultCategories() {
    const defaultCats = [
        { name: 'Spożywcze', type: 'expense' },
        { name: 'Mieszkanie', type: 'expense' },
        { name: 'Transport', type: 'expense' },
        { name: 'Rozrywka', type: 'expense' },
        { name: 'Wynagrodzenie', type: 'income' },
        { name: 'Inne', type: 'expense' }
    ];
    const batch = writeBatch(db);
    defaultCats.forEach(c => {
        const ref = doc(collection(db, `users/${currentUser.uid}/categories`));
        batch.set(ref, c);
    });
    await batch.commit();
}

// --- LOGIKA BIZNESOWA: KONTA ---
const addAccountForm = document.getElementById('add-account-form');
const toggleAccountBtn = document.getElementById('toggle-add-account');

toggleAccountBtn.addEventListener('click', () => {
    addAccountForm.style.display = addAccountForm.style.display === 'none' ? 'block' : 'none';
    addAccountForm.reset();
    document.getElementById('account-id').value = '';
});

addAccountForm.querySelector('.cancel-btn').addEventListener('click', () => {
    addAccountForm.style.display = 'none';
});

addAccountForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('account-id').value;
    const name = document.getElementById('account-name').value;
    const balance = parseFloat(document.getElementById('account-balance').value);
    const currency = document.getElementById('account-currency').value;

    if (id) {
        // Edit - NOTE: Changing balance directly here creates a discrepancy if we don't track it as a correction.
        // For simplicity, we just update it like in the Python 'edit_account'.
        // Idealnie: dodać transakcję korekcyjną, ale tu zrobimy update.
        await updateDoc(doc(db, `users/${currentUser.uid}/accounts`, id), { name, balance, currency });
    } else {
        await addDoc(collection(db, `users/${currentUser.uid}/accounts`), { name, balance, currency });
        // Opcjonalnie: Dodanie transakcji otwarcia bilansu
        // await addDoc(collection(db, `users/${currentUser.uid}/transactions`), { ... });
    }
    addAccountForm.reset();
    addAccountForm.style.display = 'none';
});

function renderAccounts() {
    const list = document.getElementById('accounts-list');
    list.innerHTML = '';
    state.accounts.forEach(acc => {
        const li = document.createElement('li');
        li.innerHTML = `
            <span>${acc.name}</span>
            <span class="balance">${parseFloat(acc.balance).toFixed(2)} ${acc.currency}</span>
            <div class="actions">
                <button class="edit-btn" data-id="${acc.id}">✏️</button>
                <button class="delete-btn" data-id="${acc.id}">🗑️</button>
            </div>
        `;
        li.querySelector('.edit-btn').addEventListener('click', () => editAccount(acc));
        li.querySelector('.delete-btn').addEventListener('click', () => deleteAccount(acc.id));
        list.appendChild(li);
    });
}

function editAccount(acc) {
    document.getElementById('account-id').value = acc.id;
    document.getElementById('account-name').value = acc.name;
    document.getElementById('account-balance').value = acc.balance;
    document.getElementById('account-currency').value = acc.currency;
    addAccountForm.style.display = 'block';
}

async function deleteAccount(id) {
    if (confirm('Czy na pewno chcesz usunąć to konto?')) {
        await deleteDoc(doc(db, `users/${currentUser.uid}/accounts`, id));
    }
}

function updateAccountSelects() {
    const opts = state.accounts.map(a => `<option value="${a.id}">${a.name} (${a.currency})</option>`).join('');
    ['transaction-account', 'transaction-to-account', 'recurring-account'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = opts;
    });
}

// --- LOGIKA BIZNESOWA: TRANSAKCJE ---
const addTransactionForm = document.getElementById('add-transaction-form');
const txTypeSelect = document.getElementById('transaction-type');

txTypeSelect.addEventListener('change', () => {
    const type = txTypeSelect.value;
    const toAccountSec = document.getElementById('transfer-to-account-section');
    toAccountSec.style.display = type === 'transfer' ? 'block' : 'none';
});

// Set default date to today
document.getElementById('transaction-date').valueAsDate = new Date();

addTransactionForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('transaction-id').value;
    const type = document.getElementById('transaction-type').value;
    const amount = parseFloat(document.getElementById('transaction-amount').value);
    const currency = document.getElementById('transaction-currency').value;
    const dateVal = document.getElementById('transaction-date').value;
    const date = dateVal ? new Date(dateVal) : new Date();
    const accountId = document.getElementById('transaction-account').value;
    const toAccountId = document.getElementById('transaction-to-account').value;
    const categoryId = document.getElementById('transaction-category').value;
    const contractor = document.getElementById('transaction-contractor').value;
    const description = document.getElementById('transaction-description').value;
    const tags = document.getElementById('transaction-tags').value;

    const txData = {
        type, amount, currency, date, accountId, categoryId, contractor, description, tags, toAccountId: type === 'transfer' ? toAccountId : null
    };

    const batch = writeBatch(db);

    if (id) {
        // EDYCJA - bardziej skomplikowana, trzeba cofnąć zmiany salda starej transakcji i nałożyć nowe.
        // Dla uproszczenia w MVP: po prostu zaktualizujmy dokument, ale saldo "rozjedzie się" jeśli nie zrobimy logiki cofania.
        // Prawidłowe podejście:
        const oldTx = state.transactions.find(t => t.id === id);
        if (oldTx) {
            // 1. Cofnij stare saldo
            revertBalanceEffect(batch, oldTx);
            // 2. Zaktualizuj dokument
            batch.update(doc(db, `users/${currentUser.uid}/transactions`, id), txData);
            // 3. Nałóż nowe saldo
            applyBalanceEffect(batch, txData);
        }
    } else {
        // NOWA
        const newRef = doc(collection(db, `users/${currentUser.uid}/transactions`));
        batch.set(newRef, txData);
        applyBalanceEffect(batch, txData);
    }

    await batch.commit();
    addTransactionForm.reset();
    document.getElementById('transaction-id').value = '';
    document.getElementById('transaction-date').valueAsDate = new Date();
    document.getElementById('cancel-transaction-edit').style.display = 'none';
    addTransactionForm.querySelector('button[type="submit"]').textContent = 'Dodaj transakcję';
});

document.getElementById('cancel-transaction-edit').addEventListener('click', () => {
    addTransactionForm.reset();
    document.getElementById('transaction-id').value = '';
    document.getElementById('transaction-date').valueAsDate = new Date();
    document.getElementById('cancel-transaction-edit').style.display = 'none';
    addTransactionForm.querySelector('button[type="submit"]').textContent = 'Dodaj transakcję';
});

function applyBalanceEffect(batch, tx) {
    const accRef = doc(db, `users/${currentUser.uid}/accounts`, tx.accountId);
    const acc = state.accounts.find(a => a.id === tx.accountId);
    if (!acc) return;

    let change = 0;
    if (tx.type === 'expense') change = -tx.amount;
    else if (tx.type === 'income') change = tx.amount;
    else if (tx.type === 'transfer') change = -tx.amount;

    batch.update(accRef, { balance: acc.balance + change });

    if (tx.type === 'transfer' && tx.toAccountId) {
        const toAccRef = doc(db, `users/${currentUser.uid}/accounts`, tx.toAccountId);
        const toAcc = state.accounts.find(a => a.id === tx.toAccountId);
        if (toAcc) {
            // Zakładamy, że waluta jest ta sama lub przeliczona (w MVP brak przeliczania)
            batch.update(toAccRef, { balance: toAcc.balance + tx.amount });
        }
    }
}

function revertBalanceEffect(batch, tx) {
    const accRef = doc(db, `users/${currentUser.uid}/accounts`, tx.accountId);
    const acc = state.accounts.find(a => a.id === tx.accountId);
    if (!acc) return;

    let change = 0;
    if (tx.type === 'expense') change = tx.amount; // Dodajemy z powrotem
    else if (tx.type === 'income') change = -tx.amount; // Odejmujemy
    else if (tx.type === 'transfer') change = tx.amount; // Dodajemy

    // Uwaga: state.accounts ma BIEŻĄCE saldo (już z tą transakcją). Musimy wziąć to bieżące i skorygować.
    // Ale w batch update używamy delty lub obliczonej wartości. Użyjmy obliczonej.
    // Problem: 'acc.balance' w stanie jest aktualne.
    // Żeby zrobić atomic update w batch, musimy wyliczyć nową wartość.

    // Przyjmijmy uproszczenie: 'acc.balance' w 'state' jest na bieżąco synchronizowane z bazą.
    // Więc bierzemy acc.balance i aplikujemy odwrotność.

    batch.update(accRef, { balance: acc.balance + change });

    if (tx.type === 'transfer' && tx.toAccountId) {
        const toAccRef = doc(db, `users/${currentUser.uid}/accounts`, tx.toAccountId);
        const toAcc = state.accounts.find(a => a.id === tx.toAccountId);
        if (toAcc) {
            batch.update(toAccRef, { balance: toAcc.balance - tx.amount });
        }
    }
}

function renderTransactions() {
    const list = document.getElementById('transactions-list');
    list.innerHTML = '';
    // Pokaż ostatnie 20
    state.transactions.slice(0, 20).forEach(tx => {
        const acc = state.accounts.find(a => a.id === tx.accountId);
        const cat = state.categories.find(c => c.id === tx.categoryId);
        const row = document.createElement('tr');
        const colorClass = tx.type === 'income' ? 'text-success' : (tx.type === 'expense' ? 'text-danger' : 'text-primary');
        const sign = tx.type === 'income' ? '+' : (tx.type === 'expense' ? '-' : '>');

        row.innerHTML = `
            <td>${tx.date.toLocaleDateString()}</td>
            <td>${translateType(tx.type)}</td>
            <td>${tx.description || ''}</td>
            <td class="${colorClass}">${sign} ${tx.amount.toFixed(2)} ${tx.currency}</td>
            <td>${acc ? acc.name : '?'}</td>
            <td>${cat ? cat.name : (tx.contractor || '-')}</td>
            <td>
                <button class="edit-tx-btn small-btn" data-id="${tx.id}">✏️</button>
                <button class="del-tx-btn small-btn" data-id="${tx.id}">🗑️</button>
            </td>
        `;
        list.appendChild(row);

        row.querySelector('.edit-tx-btn').addEventListener('click', () => editTransaction(tx));
        row.querySelector('.del-tx-btn').addEventListener('click', () => deleteTransaction(tx.id));
    });
}

function translateType(t) {
    if (t === 'income') return 'Wpływ';
    if (t === 'expense') return 'Wydatek';
    return 'Przelew';
}

function editTransaction(tx) {
    document.getElementById('transaction-id').value = tx.id;
    document.getElementById('transaction-type').value = tx.type;
    txTypeSelect.dispatchEvent(new Event('change')); // trigger visibility check
    document.getElementById('transaction-amount').value = tx.amount;
    document.getElementById('transaction-currency').value = tx.currency;
    document.getElementById('transaction-date').valueAsDate = tx.date;
    document.getElementById('transaction-account').value = tx.accountId;
    if (tx.toAccountId) document.getElementById('transaction-to-account').value = tx.toAccountId;
    document.getElementById('transaction-category').value = tx.categoryId || '';
    document.getElementById('transaction-contractor').value = tx.contractor || '';
    document.getElementById('transaction-description').value = tx.description || '';
    document.getElementById('transaction-tags').value = tx.tags || '';

    document.getElementById('cancel-transaction-edit').style.display = 'inline-block';
    addTransactionForm.querySelector('button[type="submit"]').textContent = 'Zapisz zmiany';

    // Scroll to form
    addTransactionForm.scrollIntoView({ behavior: 'smooth' });
}

async function deleteTransaction(id) {
    if (!confirm('Usunąć transakcję?')) return;
    const tx = state.transactions.find(t => t.id === id);
    if (!tx) return;

    const batch = writeBatch(db);
    revertBalanceEffect(batch, tx);
    batch.delete(doc(db, `users/${currentUser.uid}/transactions`, id));
    await batch.commit();
}

// --- LOGIKA BIZNESOWA: KATEGORIE ---
function updateCategorySelect() {
    const list = state.categories;
    const sel = document.getElementById('transaction-category');
    const recSel = document.getElementById('recurring-category');
    const opts = `<option value="">-- Wybierz --</option>` + list.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
    sel.innerHTML = opts;
    if (recSel) recSel.innerHTML = opts;
}

const addCatForm = document.getElementById('add-category-form');
addCatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('category-name').value;
    const type = document.getElementById('category-type').value;
    await addDoc(collection(db, `users/${currentUser.uid}/categories`), { name, type });
    addCatForm.reset();
});

function renderCategories() {
    const list = document.getElementById('categories-list');
    list.innerHTML = '';
    state.categories.forEach(c => {
        const li = document.createElement('li');
        li.textContent = `${c.name} (${c.type === 'expense' ? 'Wydatek' : 'Wpływ'})`;
        const btn = document.createElement('button');
        btn.textContent = 'X';
        btn.style.marginLeft = '10px';
        btn.onclick = async () => {
             if (confirm('Usunąć kategorię?')) await deleteDoc(doc(db, `users/${currentUser.uid}/categories`, c.id));
        };
        li.appendChild(btn);
        list.appendChild(li);
    });
}

// --- LOGIKA BIZNESOWA: ZLECENIA STAŁE ---
const addRecForm = document.getElementById('add-recurring-form');
addRecForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('recurring-name').value;
    const amount = parseFloat(document.getElementById('recurring-amount').value);
    const currency = document.getElementById('recurring-currency').value;
    const day = parseInt(document.getElementById('recurring-day').value);
    const type = document.getElementById('recurring-type').value;
    const accountId = document.getElementById('recurring-account').value;
    const categoryId = document.getElementById('recurring-category').value;

    await addDoc(collection(db, `users/${currentUser.uid}/recurring`), {
        name, amount, currency, day, type, accountId, categoryId, lastExecuted: null
    });
    addRecForm.reset();
});

function renderRecurring() {
    const list = document.getElementById('recurring-list');
    list.innerHTML = '';
    state.recurring.forEach(r => {
        const li = document.createElement('li');
        li.innerHTML = `📅 ${r.day}. dzień m-ca: <b>${r.name}</b> (${r.amount} ${r.currency}) <button class="del-rec-btn" data-id="${r.id}">Usuń</button>`;
        li.querySelector('.del-rec-btn').addEventListener('click', async () => {
            if (confirm('Usunąć zlecenie?')) await deleteDoc(doc(db, `users/${currentUser.uid}/recurring`, r.id));
        });
        list.appendChild(li);
    });
}

async function checkRecurringOrders() {
    const today = new Date();
    const currentDay = today.getDate();
    const currentMonthKey = `${today.getFullYear()}-${today.getMonth()}`; // Unikalny klucz miesiąca

    const batch = writeBatch(db);
    let count = 0;

    state.recurring.forEach(rec => {
        // Sprawdzamy czy już wykonano w tym miesiącu
        let alreadyDone = false;
        if (rec.lastExecuted) {
            const lastDate = rec.lastExecuted.toDate ? rec.lastExecuted.toDate() : new Date(rec.lastExecuted.seconds * 1000);
            if (lastDate.getFullYear() === today.getFullYear() && lastDate.getMonth() === today.getMonth()) {
                alreadyDone = true;
            }
        }

        if (!alreadyDone && currentDay >= rec.day) {
            // Wykonaj zlecenie
            const txData = {
                type: rec.type,
                amount: rec.amount,
                currency: rec.currency,
                date: new Date(), // Dziś
                accountId: rec.accountId,
                categoryId: rec.categoryId,
                description: `[AUTO] ${rec.name}`,
                tags: 'automatyczne',
                contractor: 'System'
            };

            // Dodaj transakcję
            const newTxRef = doc(collection(db, `users/${currentUser.uid}/transactions`));
            batch.set(newTxRef, txData);

            // Aktualizuj saldo
            applyBalanceEffect(batch, txData);

            // Aktualizuj datę wykonania zlecenia
            const recRef = doc(db, `users/${currentUser.uid}/recurring`, rec.id);
            batch.update(recRef, { lastExecuted: new Date() });

            count++;
        }
    });

    if (count > 0) {
        await batch.commit();
        console.log(`Wykonano ${count} zleceń stałych.`);
    }
}


// --- WIDOK: KALENDARZ ---
function renderCalendar() {
    const grid = document.getElementById('calendar-grid');
    const monthDisplay = document.getElementById('current-month-display');
    const year = state.currentYear;
    const month = state.currentMonth;

    monthDisplay.textContent = new Date(year, month).toLocaleString('pl-PL', { month: 'long', year: 'numeric' });
    grid.innerHTML = '';

    const firstDay = new Date(year, month, 1).getDay(); // 0 = niedziela
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    // Puste kafelki na początku (ustawienie od poniedziałku jako 1 dzień tyg)
    let startOffset = firstDay === 0 ? 6 : firstDay - 1;

    for (let i = 0; i < startOffset; i++) {
        const div = document.createElement('div');
        div.classList.add('calendar-day', 'empty');
        grid.appendChild(div);
    }

    for (let d = 1; d <= daysInMonth; d++) {
        const div = document.createElement('div');
        div.classList.add('calendar-day');

        const dateObj = new Date(year, month, d);
        const dayKey = dateObj.toLocaleDateString();

        div.innerHTML = `<div class="day-number">${d}</div>`;

        // Znajdź transakcje tego dnia
        const txs = state.transactions.filter(t =>
            t.date.getDate() === d &&
            t.date.getMonth() === month &&
            t.date.getFullYear() === year
        );

        // Znajdź zlecenia stałe na ten dzień
        const recs = state.recurring.filter(r => r.day === d);

        const content = document.createElement('div');
        content.className = 'day-content';

        txs.forEach(t => {
            const p = document.createElement('div');
            p.className = `cal-event ${t.type}`;
            p.textContent = `${t.amount} ${t.currency}`;
            p.title = t.description;
            content.appendChild(p);
        });

        recs.forEach(r => {
             const p = document.createElement('div');
             p.className = `cal-event recurring`;
             p.textContent = `📢 ${r.name}`;
             content.appendChild(p);
        });

        div.appendChild(content);
        grid.appendChild(div);
    }
}

document.getElementById('prev-month').addEventListener('click', () => {
    state.currentMonth--;
    if (state.currentMonth < 0) { state.currentMonth = 11; state.currentYear--; }
    renderCalendar();
});
document.getElementById('next-month').addEventListener('click', () => {
    state.currentMonth++;
    if (state.currentMonth > 11) { state.currentMonth = 0; state.currentYear++; }
    renderCalendar();
});


// --- WIDOK: RAPORTY ---
function renderReports() {
    const period = document.getElementById('report-period').value;
    const now = new Date();
    let filteredTxs = state.transactions;

    if (period === 'month') {
        filteredTxs = state.transactions.filter(t => t.date.getMonth() === now.getMonth() && t.date.getFullYear() === now.getFullYear());
    } else if (period === 'year') {
        filteredTxs = state.transactions.filter(t => t.date.getFullYear() === now.getFullYear());
    }

    // Agregacja wydatków wg kategorii
    const catExpenses = {};
    filteredTxs.filter(t => t.type === 'expense').forEach(t => {
        const catName = (state.categories.find(c => c.id === t.categoryId) || {}).name || 'Inne';
        if (!catExpenses[catName]) catExpenses[catName] = 0;
        catExpenses[catName] += t.amount; // Uwaga: ignorujemy waluty dla uproszczenia (zakładamy PLN lub 1:1)
    });

    const reportCatList = document.getElementById('report-categories-list');
    reportCatList.innerHTML = Object.entries(catExpenses).map(([name, val]) => `<li><span>${name}</span> <b>${val.toFixed(2)}</b></li>`).join('');

    // Agregacja wpływów wg źródła (kategorii lub kontrahenta)
    const srcIncomes = {};
    filteredTxs.filter(t => t.type === 'income').forEach(t => {
        const srcName = (state.categories.find(c => c.id === t.categoryId) || {}).name || t.contractor || 'Inne';
        if (!srcIncomes[srcName]) srcIncomes[srcName] = 0;
        srcIncomes[srcName] += t.amount;
    });

    const reportIncList = document.getElementById('report-incomes-list');
    reportIncList.innerHTML = Object.entries(srcIncomes).map(([name, val]) => `<li><span>${name}</span> <b>${val.toFixed(2)}</b></li>`).join('');
}

document.getElementById('report-period').addEventListener('change', renderReports);


// --- WIDOK: SZUKAJ ---
const searchInput = document.getElementById('search-input');
searchInput.addEventListener('input', () => {
    const q = searchInput.value.toLowerCase();
    const results = state.transactions.filter(t => {
        const catName = (state.categories.find(c => c.id === t.categoryId) || {}).name || '';
        const accName = (state.accounts.find(a => a.id === t.accountId) || {}).name || '';
        return (t.description && t.description.toLowerCase().includes(q)) ||
               (t.contractor && t.contractor.toLowerCase().includes(q)) ||
               (t.tags && t.tags.toLowerCase().includes(q)) ||
               catName.toLowerCase().includes(q) ||
               accName.toLowerCase().includes(q);
    });

    const list = document.getElementById('search-results-list');
    list.innerHTML = '';
    results.forEach(tx => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${tx.date.toLocaleDateString()}</td>
            <td>${tx.description || ''}</td>
            <td>${tx.amount} ${tx.currency}</td>
            <td><button class="small-btn edit-from-search" data-id="${tx.id}">Edytuj</button></td>
        `;
        list.appendChild(row);
        row.querySelector('.edit-from-search').addEventListener('click', () => {
            // Przełącz na dashboard i edytuj
            document.querySelector('[data-target="dashboard-view"]').click();
            editTransaction(tx);
        });
    });
});


// --- PODSUMOWANIE ---
function updateSummary() {
    const now = new Date();
    // Bilans miesiąca: Wpływy - Wydatki (w bieżącym miesiącu)
    const thisMonthTxs = state.transactions.filter(t => t.date.getMonth() === now.getMonth() && t.date.getFullYear() === now.getFullYear());

    let income = 0;
    let expense = 0;

    thisMonthTxs.forEach(t => {
        if (t.type === 'income') income += t.amount;
        if (t.type === 'expense') expense += t.amount;
    });

    const balance = income - expense;
    document.getElementById('monthly-balance').textContent = `${balance.toFixed(2)} PLN (Wpływy: ${income}, Wydatki: ${expense})`;
}

// --- IMPORT / EKSPORT CSV (Zgodność z Python) ---
document.getElementById('export-csv-btn').addEventListener('click', () => {
    // Nagłówek: Typ;Data;Kwota;Waluta;Kontrahent;Tagi;Kategoria/Źródło;Opis;Konto;Konto Docelowe;Paragon
    let csv = 'Typ;Data;Kwota;Waluta;Kontrahent;Tagi;Kategoria/Źródło;Opis;Konto;Konto Docelowe;Paragon\n';

    state.transactions.forEach(t => {
        const accName = (state.accounts.find(a => a.id === t.accountId) || {}).name || '';
        const catName = (state.categories.find(c => c.id === t.categoryId) || {}).name || '';
        const typeStr = t.type === 'income' ? 'Wpływ' : (t.type === 'expense' ? 'Wydatek' : 'Przelew');

        let targetAccName = '';
        if (t.type === 'transfer' && t.toAccountId) {
            targetAccName = (state.accounts.find(a => a.id === t.toAccountId) || {}).name || '';
        }

        const row = [
            typeStr,
            t.date.toISOString().split('T')[0], // YYYY-MM-DD
            t.amount.toString().replace('.', ','),
            t.currency,
            t.contractor || '',
            t.tags || '',
            catName,
            t.description || '',
            accName,
            targetAccName,
            '' // Paragon (brak w JS)
        ];
        csv += row.join(';') + '\n';
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", "historia_js.csv");
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
});

document.getElementById('import-csv-input').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const text = await file.text();
    const lines = text.split('\n');
    let imported = 0;
    const batch = writeBatch(db);

    for (let i = 1; i < lines.length; i++) { // Skip header
        const line = lines[i].trim();
        if (!line) continue;
        const cols = line.split(';');
        if (cols.length < 9) continue;

        // Parsowanie
        const typeStr = cols[0];
        const dateStr = cols[1];
        const amount = parseFloat(cols[2].replace(',', '.'));
        const currency = cols[3];
        const contractor = cols[4];
        const tags = cols[5];
        const catName = cols[6];
        const desc = cols[7];
        const accName = cols[8];
        const targetAccName = cols[9];

        // Mapowanie
        let type = 'expense';
        if (typeStr === 'Wpływ') type = 'income';
        if (typeStr === 'Przelew') type = 'transfer';

        // Znajdź lub stwórz konto (w pamięci stanu dla szybkości, ale tu robimy batch write, więc trzeba uważać)
        // Dla uproszczenia: importujemy tylko transakcje, zakładamy że konta i kategorie istnieją lub używamy nazw?
        // W Firestore musimy mieć ID.
        // Spróbujmy znaleźć ID w state.

        let acc = state.accounts.find(a => a.name === accName);
        // Jeśli konto nie istnieje, utwórz je w batchu (ale potrzebujemy ID od razu)
        // Batch nie zwraca ID przed commit.
        // Rozwiązanie: Generujemy ID ręcznie.
        if (!acc) {
            const newAccRef = doc(collection(db, `users/${currentUser.uid}/accounts`));
            acc = { id: newAccRef.id, name: accName, balance: 0, currency: currency }; // Tymczasowe saldo 0, zostanie zaktualizowane przez transakcje
            batch.set(newAccRef, { name: accName, balance: 0, currency: currency });
            state.accounts.push(acc); // Aktualizujemy lokalny stan, aby kolejne transakcje znalazły to konto
        }

        let cat = state.categories.find(c => c.name === catName);
        if (!cat) {
             const newCatRef = doc(collection(db, `users/${currentUser.uid}/categories`));
             // Rozpoznawanie typu po transakcji
             const catType = type === 'income' ? 'income' : 'expense';
             cat = { id: newCatRef.id, name: catName, type: catType };
             batch.set(newCatRef, { name: catName, type: catType });
             state.categories.push(cat);
        }

        const txData = {
            type, amount, currency,
            date: new Date(dateStr),
            accountId: acc.id,
            categoryId: cat ? cat.id : null,
            contractor, tags, description: desc,
            toAccountId: null
        };

        if (type === 'transfer' && targetAccName) {
            let tAcc = state.accounts.find(a => a.name === targetAccName);
            if (!tAcc) {
                const newTAccRef = doc(collection(db, `users/${currentUser.uid}/accounts`));
                tAcc = { id: newTAccRef.id, name: targetAccName, balance: 0, currency: currency };
                batch.set(newTAccRef, { name: targetAccName, balance: 0, currency: currency });
                state.accounts.push(tAcc);
            }
            txData.toAccountId = tAcc.id;
        }

        const newRef = doc(collection(db, `users/${currentUser.uid}/transactions`));
        batch.set(newRef, txData);
        applyBalanceEffect(batch, txData); // Apply balance update to batch
        imported++;
    }

    await batch.commit();
    alert(`Zaimportowano ${imported} transakcji.`);
});
