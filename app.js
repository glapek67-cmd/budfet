document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const accountsList = document.getElementById('accounts-list');
    const addAccountForm = document.getElementById('add-account-form');
    const accountNameInput = document.getElementById('account-name');
    const accountBalanceInput = document.getElementById('account-balance');
    const accountCurrencyInput = document.getElementById('account-currency');

    const cardsList = document.getElementById('cards-list');
    const addCardForm = document.getElementById('add-card-form');
    const cardNameInput = document.getElementById('card-name');
    const cardAccountSelect = document.getElementById('card-account');

    const creditsList = document.getElementById('credits-list');
    const addCreditForm = document.getElementById('add-credit-form');
    const creditNameInput = document.getElementById('credit-name');
    const creditAmountInput = document.getElementById('credit-amount');
    const creditCurrencyInput = document.getElementById('credit-currency');

    const categoriesList = document.getElementById('categories-list');
    const addCategoryForm = document.getElementById('add-category-form');
    const categoryNameInput = document.getElementById('category-name');

    const transactionsList = document.getElementById('transactions-list');
    const addTransactionForm = document.getElementById('add-transaction-form');
    const transactionTypeSelect = document.getElementById('transaction-type');
    const transactionAmountInput = document.getElementById('transaction-amount');
    const transactionCurrencySelect = document.getElementById('transaction-currency');
    const transactionAccountSelect = document.getElementById('transaction-account');
    const transactionToAccountSection = document.getElementById('transfer-to-account-section');
    const transactionToAccountSelect = document.getElementById('transaction-to-account');
    const transactionCategorySelect = document.getElementById('transaction-category');
    const transactionDescriptionInput = document.getElementById('transaction-description');

    const exportButton = document.getElementById('export-data');
    const importInput = document.getElementById('import-data');

    // App State
    let state = {
        accounts: [],
        cards: [],
        credits: [],
        categories: [],
        transactions: [],
        editing: null, // { type: 'account' | 'card' | 'credit' | 'category' | 'transaction', id: number }
    };

    // --- Data Persistence ---
    function saveData() {
        localStorage.setItem('budgetData', JSON.stringify(state));
    }

    function loadData() {
        const data = JSON.parse(localStorage.getItem('budgetData'));
        if (data) {
            // Merge loaded data with initial state to ensure all keys exist, especially `editing`
            state = { ...state, ...data };
        }
    }

    // --- Rendering ---
    function render() {
        renderAccounts();
        renderCards();
        renderCredits();
        renderCategories();
        renderTransactions();
        updateAccountDropdowns();
    }

    function renderAccounts() {
        accountsList.innerHTML = '';
        state.accounts.forEach(account => {
            const li = document.createElement('li');
            li.innerHTML = `<span>${account.name} - <b>${account.balance.toFixed(2)} ${account.currency}</b></span> <div class="actions"><button class="edit-account" data-id="${account.id}">Edytuj</button> <button class="delete-account delete-button" data-id="${account.id}">Usuń</button></div>`;
            accountsList.appendChild(li);
        });
    }

    function renderCards() {
        cardsList.innerHTML = '';
        state.cards.forEach(card => {
            const account = state.accounts.find(a => a.id === card.accountId);
            const li = document.createElement('li');
            li.innerHTML = `<span>${card.name} (Konto: ${account ? account.name : 'Brak'})</span> <div class="actions"><button class="edit-card" data-id="${card.id}">Edytuj</button> <button class="delete-card delete-button" data-id="${card.id}">Usuń</button></div>`;
            cardsList.appendChild(li);
        });
    }

    function renderCredits() {
        creditsList.innerHTML = '';
        state.credits.forEach(credit => {
            const li = document.createElement('li');
            li.innerHTML = `<span>${credit.name} - <b>${credit.amount.toFixed(2)} ${credit.currency}</b></span> <div class="actions"><button class="edit-credit" data-id="${credit.id}">Edytuj</button> <button class="delete-credit delete-button" data-id="${credit.id}">Usuń</button></div>`;
            creditsList.appendChild(li);
        });
    }

    function renderCategories() {
        categoriesList.innerHTML = '';
        transactionCategorySelect.innerHTML = '<option value="">Wybierz kategorię</option>';
        state.categories.forEach(category => {
            // Render list
            const li = document.createElement('li');
            li.innerHTML = `<span>${category.name}</span> <div class="actions"><button class="edit-category" data-id="${category.id}">Edytuj</button> <button class="delete-category delete-button" data-id="${category.id}">Usuń</button></div>`;
            categoriesList.appendChild(li);
            // Render options for transaction form
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            transactionCategorySelect.appendChild(option);
        });
    }

    function renderTransactions() {
        transactionsList.innerHTML = '';
        state.transactions.forEach(tx => {
            const account = state.accounts.find(a => a.id === tx.accountId);
            const category = state.categories.find(c => c.id === tx.categoryId);
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${new Date(tx.id).toLocaleDateString()}</td>
                <td>${tx.type}</td>
                <td>${tx.description}</td>
                <td><b>${tx.amount.toFixed(2)} ${tx.currency}</b></td>
                <td>${account ? account.name : 'Brak'}</td>
                <td>${category ? category.name : 'Brak'}</td>
                <td class="actions">
                    <button class="edit-tx" data-id="${tx.id}">Edytuj</button>
                    <button class="duplicate-tx" data-id="${tx.id}">Duplikuj</button>
                    <button class="delete-tx delete-button" data-id="${tx.id}">Usuń</button>
                </td>
            `;
            transactionsList.appendChild(row);
        });
    }

    function updateAccountDropdowns() {
        const options = state.accounts.map(acc => `<option value="${acc.id}">${acc.name} (${acc.currency})</option>`).join('');
        cardAccountSelect.innerHTML = options;
        transactionAccountSelect.innerHTML = options;
        transactionToAccountSelect.innerHTML = options;
    }

    // --- Cancel Edit ---
    function cancelEdit() {
        state.editing = null;

        addAccountForm.reset();
        addAccountForm.querySelector('button').textContent = 'Dodaj konto';
        addCardForm.reset();
        addCardForm.querySelector('button').textContent = 'Dodaj kartę';
        addCreditForm.reset();
        addCreditForm.querySelector('button').textContent = 'Dodaj kredyt';
        addCategoryForm.reset();
        addCategoryForm.querySelector('button').textContent = 'Dodaj kategorię';
        addTransactionForm.reset();
        addTransactionForm.querySelector('button[type="submit"]').textContent = 'Dodaj transakcję';
        transactionToAccountSection.style.display = 'none';
    }


    // --- Start Editing Functions ---
    function startEditAccount(id) {
        const account = state.accounts.find(a => a.id === id);
        if (!account) return;

        state.editing = { type: 'account', id };
        accountNameInput.value = account.name;
        accountBalanceInput.value = account.balance;
        accountCurrencyInput.value = account.currency;
        addAccountForm.querySelector('button').textContent = 'Zapisz zmiany';
    }

    function startEditCard(id) {
        const card = state.cards.find(c => c.id === id);
        if (!card) return;

        state.editing = { type: 'card', id };
        cardNameInput.value = card.name;
        cardAccountSelect.value = card.accountId;
        addCardForm.querySelector('button').textContent = 'Zapisz zmiany';
    }

    function startEditCredit(id) {
        const credit = state.credits.find(c => c.id === id);
        if (!credit) return;

        state.editing = { type: 'credit', id };
        creditNameInput.value = credit.name;
        creditAmountInput.value = credit.amount;
        creditCurrencyInput.value = credit.currency;
        addCreditForm.querySelector('button').textContent = 'Zapisz zmiany';
    }

    function startEditCategory(id) {
        const category = state.categories.find(c => c.id === id);
        if (!category) return;

        state.editing = { type: 'category', id };
        categoryNameInput.value = category.name;
        addCategoryForm.querySelector('button').textContent = 'Zapisz zmiany';
    }

    function startEditTransaction(id) {
        const tx = state.transactions.find(t => t.id === id);
        if (!tx) return;

        state.editing = { type: 'transaction', id };

        transactionTypeSelect.value = tx.type;
        transactionAmountInput.value = tx.amount;
        transactionCurrencySelect.value = tx.currency;
        transactionAccountSelect.value = tx.accountId;
        transactionCategorySelect.value = tx.categoryId;
        transactionDescriptionInput.value = tx.description;
        if (tx.type === 'transfer') {
            transactionToAccountSection.style.display = 'block';
            transactionToAccountSelect.value = tx.toAccountId;
        } else {
            transactionToAccountSection.style.display = 'none';
        }

        addTransactionForm.querySelector('button[type="submit"]').textContent = 'Zapisz zmiany';
    }


    // --- Event Handlers ---
    addAccountForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = accountNameInput.value;
        const balance = parseFloat(accountBalanceInput.value);
        const currency = accountCurrencyInput.value;
        if (!name || isNaN(balance)) return;

        if (state.editing && state.editing.type === 'account') {
            // Update existing account
            const account = state.accounts.find(a => a.id === state.editing.id);
            if (account) {
                account.name = name;
                account.balance = balance;
                account.currency = currency;
            }
        } else {
            // Add new account
            state.accounts.push({ id: Date.now(), name, balance, currency });
        }

        saveData();
        render();
        cancelEdit();
    });

    addCardForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = cardNameInput.value;
        const accountId = parseInt(cardAccountSelect.value);
        if (!name || !accountId) return;

        if (state.editing && state.editing.type === 'card') {
            const card = state.cards.find(c => c.id === state.editing.id);
            if (card) {
                card.name = name;
                card.accountId = accountId;
            }
        } else {
            state.cards.push({ id: Date.now(), name, accountId });
        }

        saveData();
        render();
        cancelEdit();
    });

    addCreditForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = creditNameInput.value;
        const amount = parseFloat(creditAmountInput.value);
        const currency = creditCurrencyInput.value;
        if (!name || isNaN(amount)) return;

        if (state.editing && state.editing.type === 'credit') {
            const credit = state.credits.find(c => c.id === state.editing.id);
            if (credit) {
                credit.name = name;
                credit.amount = amount;
                credit.currency = currency;
            }
        } else {
            state.credits.push({ id: Date.now(), name, amount, currency });
        }

        saveData();
        render();
        cancelEdit();
    });

    addCategoryForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = categoryNameInput.value;
        if (!name) return;

        if (state.editing && state.editing.type === 'category') {
            const category = state.categories.find(c => c.id === state.editing.id);
            if (category) {
                category.name = name;
            }
        } else {
            state.categories.push({ id: Date.now(), name });
        }

        saveData();
        render();
        cancelEdit();
    });

    transactionTypeSelect.addEventListener('change', () => {
        if (transactionTypeSelect.value === 'transfer') {
            transactionToAccountSection.style.display = 'block';
        } else {
            transactionToAccountSection.style.display = 'none';
        }
    });

    addTransactionForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const type = transactionTypeSelect.value;
        const amount = parseFloat(transactionAmountInput.value);
        const currency = transactionCurrencySelect.value;
        const accountId = parseInt(transactionAccountSelect.value);
        const categoryId = parseInt(transactionCategorySelect.value);
        const description = transactionDescriptionInput.value;
        const toAccountId = parseInt(transactionToAccountSelect.value);

        if (isNaN(amount) || !accountId) return;

        if (state.editing && state.editing.type === 'transaction') {
            // --- Update existing transaction ---
            const tx = state.transactions.find(t => t.id === state.editing.id);
            if (!tx) return cancelEdit();

            // 1. Revert old transaction's effect on balance
            const oldAccount = state.accounts.find(a => a.id === tx.accountId);
            if(oldAccount) {
                if (tx.type === 'income') oldAccount.balance -= tx.amount;
                else if (tx.type === 'expense') oldAccount.balance += tx.amount;
                else if (tx.type === 'transfer') {
                    const oldToAccount = state.accounts.find(a => a.id === tx.toAccountId);
                    oldAccount.balance += tx.amount;
                    if(oldToAccount) oldToAccount.balance -= tx.amount;
                }
            }

            // 2. Apply new transaction's effect on balance
            const newAccount = state.accounts.find(a => a.id === accountId);
            if(newAccount) {
                if (type === 'income') newAccount.balance += amount;
                else if (type === 'expense') newAccount.balance -= amount;
                else if (type === 'transfer') {
                    const newToAccount = state.accounts.find(a => a.id === toAccountId);
                    if (!newToAccount || toAccountId === accountId) return cancelEdit(); // Invalid transfer
                    newAccount.balance -= amount;
                    newToAccount.balance += amount;
                    tx.toAccountId = toAccountId;
                }
            }

            // 3. Update transaction data
            tx.type = type;
            tx.amount = amount;
            tx.currency = currency;
            tx.accountId = accountId;
            tx.categoryId = categoryId;
            tx.description = description;

        } else {
            // --- Add new transaction ---
            const transaction = {
                id: Date.now(), type, amount, currency, accountId, categoryId, description,
            };

            const account = state.accounts.find(a => a.id === accountId);
            if (!account) return;

            if (type === 'income') {
                account.balance += amount;
            } else if (type === 'expense') {
                account.balance -= amount;
            } else if (type === 'transfer') {
                const toAccount = state.accounts.find(a => a.id === toAccountId);
                if (!toAccount || toAccountId === accountId) return;
                account.balance -= amount;
                toAccount.balance += amount;
                transaction.toAccountId = toAccountId;
            }
            state.transactions.push(transaction);
        }

        saveData();
        render();
        cancelEdit();
    });

    // --- Deletion and modification handlers (event delegation) ---
    document.body.addEventListener('click', (e) => {
        const id = parseInt(e.target.dataset.id);
        let actionTaken = false;

        if (e.target.classList.contains('edit-account')) {
            startEditAccount(id);
        } else if (e.target.classList.contains('edit-card')) {
            startEditCard(id);
        } else if (e.target.classList.contains('edit-credit')) {
            startEditCredit(id);
        } else if (e.target.classList.contains('edit-category')) {
            startEditCategory(id);
        } else if (e.target.classList.contains('edit-tx')) {
            startEditTransaction(id);
        } else if (e.target.classList.contains('delete-account')) {
            state.accounts = state.accounts.filter(acc => acc.id !== id);
            actionTaken = true;
        } else if (e.target.classList.contains('delete-card')) {
            state.cards = state.cards.filter(card => card.id !== id);
            actionTaken = true;
        } else if (e.target.classList.contains('delete-credit')) {
            state.credits = state.credits.filter(credit => credit.id !== id);
            actionTaken = true;
        } else if (e.target.classList.contains('delete-category')) {
            state.categories = state.categories.filter(cat => cat.id !== id);
            actionTaken = true;
        } else if (e.target.classList.contains('delete-tx')) {
            const txToDelete = state.transactions.find(tx => tx.id === id);
            if (txToDelete) {
                const account = state.accounts.find(a => a.id === txToDelete.accountId);
                if (account) {
                    if (txToDelete.type === 'income') {
                        account.balance -= txToDelete.amount;
                    } else if (txToDelete.type === 'expense') {
                        account.balance += txToDelete.amount;
                    } else if (txToDelete.type === 'transfer') {
                        const toAccount = state.accounts.find(a => a.id === txToDelete.toAccountId);
                        account.balance += txToDelete.amount;
                        if (toAccount) toAccount.balance -= txToDelete.amount;
                    }
                }
            }
            state.transactions = state.transactions.filter(tx => tx.id !== id);
            actionTaken = true;
        } else if (e.target.classList.contains('duplicate-tx')) {
            const txToDuplicate = state.transactions.find(tx => tx.id === id);
            if (txToDuplicate) {
                // Duplication shouldn't affect balance, user has to add it manually
                const newTxData = { ...txToDuplicate, id: undefined };
                transactionTypeSelect.value = newTxData.type;
                transactionAmountInput.value = newTxData.amount;
                transactionCurrencySelect.value = newTxData.currency;
                transactionAccountSelect.value = newTxData.accountId;
                transactionCategorySelect.value = newTxData.categoryId;
                transactionDescriptionInput.value = newTxData.description;
                if (newTxData.type === 'transfer') {
                    transactionToAccountSection.style.display = 'block';
                    transactionToAccountSelect.value = newTxData.toAccountId;
                }
            }
        }

        if(actionTaken){
            saveData();
            render();
        }
    });

    // --- Import / Export ---
    exportButton.addEventListener('click', () => {
        const dataStr = JSON.stringify(state, null, 2);
        const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
        const exportFileDefaultName = 'budget-data.json';
        const linkElement = document.createElement('a');
        linkElement.setAttribute('href', dataUri);
        linkElement.setAttribute('download', exportFileDefaultName);
        linkElement.click();
    });

    importInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) {
            return;
        }
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const importedState = JSON.parse(event.target.result);
                // Basic validation
                if (importedState && typeof importedState === 'object' &&
                    Array.isArray(importedState.accounts) &&
                    Array.isArray(importedState.cards) &&
                    Array.isArray(importedState.credits) &&
                    Array.isArray(importedState.categories) &&
                    Array.isArray(importedState.transactions)) {
                    state = importedState;
                    saveData();
                    render();
                    alert('Data imported successfully!');
                } else {
                    alert('Invalid file format.');
                }
            } catch (error) {
                alert('Error reading or parsing file.');
                console.error(error);
            }
        };
        reader.readAsText(file);
    });

    // --- Init ---
    loadData();
    render();
});
