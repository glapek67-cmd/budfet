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
    };

    // --- Data Persistence ---
    function saveData() {
        localStorage.setItem('budgetData', JSON.stringify(state));
    }

    function loadData() {
        const data = JSON.parse(localStorage.getItem('budgetData'));
        if (data) {
            state = data;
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
            li.innerHTML = `${account.name} - ${account.balance.toFixed(2)} ${account.currency} <button class="delete-account" data-id="${account.id}">Usuń</button>`;
            accountsList.appendChild(li);
        });
    }

    function renderCards() {
        cardsList.innerHTML = '';
        state.cards.forEach(card => {
            const account = state.accounts.find(a => a.id === card.accountId);
            const li = document.createElement('li');
            li.innerHTML = `${card.name} (Konto: ${account ? account.name : 'Brak'}) <button class="delete-card" data-id="${card.id}">Usuń</button>`;
            cardsList.appendChild(li);
        });
    }

    function renderCredits() {
        creditsList.innerHTML = '';
        state.credits.forEach(credit => {
            const li = document.createElement('li');
            li.innerHTML = `${credit.name} - ${credit.amount.toFixed(2)} ${credit.currency} <button class="delete-credit" data-id="${credit.id}">Usuń</button>`;
            creditsList.appendChild(li);
        });
    }

    function renderCategories() {
        categoriesList.innerHTML = '';
        transactionCategorySelect.innerHTML = '<option value="">Wybierz kategorię</option>';
        state.categories.forEach(category => {
            // Render list
            const li = document.createElement('li');
            li.innerHTML = `${category.name} <button class="delete-category" data-id="${category.id}">Usuń</button>`;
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
                <td>${tx.amount.toFixed(2)} ${tx.currency}</td>
                <td>${account ? account.name : 'Brak'}</td>
                <td>${category ? category.name : 'Brak'}</td>
                <td>
                    <button class="edit-tx" data-id="${tx.id}">Edytuj</button>
                    <button class="duplicate-tx" data-id="${tx.id}">Duplikuj</button>
                    <button class="delete-tx" data-id="${tx.id}">Usuń</button>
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


    // --- Event Handlers ---
    addAccountForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = accountNameInput.value;
        const balance = parseFloat(accountBalanceInput.value);
        const currency = accountCurrencyInput.value;
        if (name && !isNaN(balance)) {
            state.accounts.push({ id: Date.now(), name, balance, currency });
            saveData();
            render();
            addAccountForm.reset();
        }
    });

    addCardForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = cardNameInput.value;
        const accountId = parseInt(cardAccountSelect.value);
        if (name && accountId) {
            state.cards.push({ id: Date.now(), name, accountId });
            saveData();
            render();
            addCardForm.reset();
        }
    });

    addCreditForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = creditNameInput.value;
        const amount = parseFloat(creditAmountInput.value);
        const currency = creditCurrencyInput.value;
        if (name && !isNaN(amount)) {
            state.credits.push({ id: Date.now(), name, amount, currency });
            saveData();
            render();
            addCreditForm.reset();
        }
    });

    addCategoryForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = categoryNameInput.value;
        if (name) {
            state.categories.push({ id: Date.now(), name });
            saveData();
            render();
            addCategoryForm.reset();
        }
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

        if (isNaN(amount) || !accountId) return;

        const transaction = {
            id: Date.now(),
            type,
            amount,
            currency,
            accountId,
            categoryId,
            description,
        };

        const account = state.accounts.find(a => a.id === accountId);
        if (!account) return;

        if (type === 'income') {
            account.balance += amount;
        } else if (type === 'expense') {
            account.balance -= amount;
        } else if (type === 'transfer') {
            const toAccountId = parseInt(transactionToAccountSelect.value);
            const toAccount = state.accounts.find(a => a.id === toAccountId);
            if (!toAccount || toAccountId === accountId) return;
            // For simplicity, we assume transfer is in the 'from' account's currency.
            // Real-world scenario would require currency conversion.
            account.balance -= amount;
            toAccount.balance += amount;
            transaction.toAccountId = toAccountId;
        }

        state.transactions.push(transaction);
        saveData();
        render();
        addTransactionForm.reset();
        transactionToAccountSection.style.display = 'none';
    });

    // --- Deletion and modification handlers (event delegation) ---
    document.body.addEventListener('click', (e) => {
        const id = parseInt(e.target.dataset.id);
        let actionTaken = false;

        if (e.target.classList.contains('delete-account')) {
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
        } else if (e.target.classList.contains('edit-tx')) {
            const txToEdit = state.transactions.find(tx => tx.id === id);
            if (txToEdit) {
                // Revert balance
                const account = state.accounts.find(a => a.id === txToEdit.accountId);
                if (account) {
                    if (txToEdit.type === 'income') {
                        account.balance -= txToEdit.amount;
                    } else if (txToEdit.type === 'expense') {
                        account.balance += txToEdit.amount;
                    } else if (txToEdit.type === 'transfer') {
                        const toAccount = state.accounts.find(a => a.id === txToEdit.toAccountId);
                        account.balance += txToEdit.amount;
                        if (toAccount) toAccount.balance -= txToEdit.amount;
                    }
                }

                // Populate form
                transactionTypeSelect.value = txToEdit.type;
                transactionAmountInput.value = txToEdit.amount;
                transactionCurrencySelect.value = txToEdit.currency;
                transactionAccountSelect.value = txToEdit.accountId;
                transactionCategorySelect.value = txToEdit.categoryId;
                transactionDescriptionInput.value = txToEdit.description;
                if (txToEdit.type === 'transfer') {
                    transactionToAccountSection.style.display = 'block';
                    transactionToAccountSelect.value = txToEdit.toAccountId;
                }

                // Remove old transaction
                state.transactions = state.transactions.filter(tx => tx.id !== id);
                actionTaken = true;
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
