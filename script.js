// Sample data storage (in real app, this would be from backend)
let expenses = JSON.parse(localStorage.getItem('expenses')) || [];
let budgets = JSON.parse(localStorage.getItem('budgets')) || {};
let user = JSON.parse(localStorage.getItem('user')) || null;

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    updateDashboard();
    renderExpenses();
    renderBudgetProgress();
});

// Navigation
function showSection(sectionId) {
    // Hide all sections
    document.querySelectorAll('.section').forEach(section => {
        section.classList.remove('active');
    });
    
    // Remove active class from all nav links
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });
    
    // Show selected section and activate nav link
    document.getElementById(sectionId).classList.add('active');
    document.querySelector(`[href="#${sectionId}"]`).classList.add('active');
}

// Add click event listeners to navigation links
document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', function(e) {
        const href = this.getAttribute('href') || '';
        if (href.startsWith('#')) {
            e.preventDefault();
            const sectionId = href.substring(1);
            showSection(sectionId);
        }
        // For non-hash links, allow default navigation
    });
});

// Modal functions
function showExpenseForm() {
    document.getElementById('expenseModal').style.display = 'block';
    document.getElementById('date').valueAsDate = new Date();
}

function showLogin() {
    document.getElementById('loginModal').style.display = 'block';
}

function showSignup() {
    document.getElementById('signupModal').style.display = 'block';
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

// Close modals when clicking outside
window.onclick = function(event) {
    if (event.target.classList.contains('modal')) {
        event.target.style.display = 'none';
    }
}

// Expense Management
function addExpense(event) {
    event.preventDefault();
    
    const expense = {
        id: Date.now(),
        amount: parseFloat(document.getElementById('amount').value),
        category: document.getElementById('category').value,
        date: document.getElementById('date').value,
        description: document.getElementById('description').value
    };
    
    expenses.push(expense);
    saveData();
    updateDashboard();
    renderExpenses();
    closeModal('expenseModal');
    event.target.reset();
    
    showAlert('Expense added successfully!', 'success');
}

function deleteExpense(id) {
    if (confirm('Are you sure you want to delete this expense?')) {
        expenses = expenses.filter(expense => expense.id !== id);
        saveData();
        updateDashboard();
        renderExpenses();
        showAlert('Expense deleted successfully!', 'success');
    }
}

function renderExpenses() {
    const tbody = document.getElementById('expenses-table-body');
    tbody.innerHTML = '';
    
    expenses.sort((a, b) => new Date(b.date) - new Date(a.date));
    
    expenses.forEach(expense => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${formatDate(expense.date)}</td>
            <td>${expense.description}</td>
            <td><span class="category-tag">${expense.category}</span></td>
            <td>$${expense.amount.toFixed(2)}</td>
            <td>
                <button class="btn-danger" onclick="deleteExpense(${expense.id})">Delete</button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

// Budget Management
function setBudget(event) {
    event.preventDefault();
    
    const category = document.getElementById('budget-category').value;
    const amount = parseFloat(document.getElementById('budget-amount').value);
    
    budgets[category] = amount;
    saveData();
    updateDashboard();
    renderBudgetProgress();
    event.target.reset();
    
    showAlert(`Budget set for ${category}!`, 'success');
}

function renderBudgetProgress() {
    const container = document.getElementById('budget-progress-container');
    container.innerHTML = '';
    
    Object.keys(budgets).forEach(category => {
        const budget = budgets[category];
        const spent = expenses
            .filter(exp => exp.category === category)
            .reduce((sum, exp) => sum + exp.amount, 0);
        
        const percentage = Math.min((spent / budget) * 100, 100);
        let progressClass = 'progress-safe';
        
        if (percentage > 80) progressClass = 'progress-warning';
        if (percentage > 100) progressClass = 'progress-danger';
        
        const progressItem = document.createElement('div');
        progressItem.className = 'progress-item';
        progressItem.innerHTML = `
            <div class="progress-header">
                <span>${category}</span>
                <span>$${spent.toFixed(2)} / $${budget.toFixed(2)}</span>
            </div>
            <div class="progress-bar">
                <div class="progress-fill ${progressClass}" style="width: ${percentage}%"></div>
            </div>
        `;
        container.appendChild(progressItem);
    });
}

// Dashboard Updates
function updateDashboard() {
    // Calculate totals
    const totalSpent = expenses.reduce((sum, exp) => sum + exp.amount, 0);
    const monthlyTotal = expenses
        .filter(exp => isThisMonth(new Date(exp.date)))
        .reduce((sum, exp) => sum + exp.amount, 0);
    
    // Update summary cards
    document.getElementById('total-spent').textContent = `$${totalSpent.toFixed(2)}`;
    document.getElementById('monthly-total').textContent = `$${monthlyTotal.toFixed(2)}`;
    
    // Update charts
    updateCharts();
    updateAlerts();
}

function updateCharts() {
    // Category chart
    const categoryData = {};
    expenses.forEach(expense => {
        categoryData[expense.category] = (categoryData[expense.category] || 0) + expense.amount;
    });
    
    const ctx = document.getElementById('categoryChart').getContext('2d');
    new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(categoryData),
            datasets: [{
                data: Object.values(categoryData),
                backgroundColor: [
                    '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0',
                    '#9966FF', '#FF9F40', '#FF6384'
                ]
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: {
                    position: 'bottom'
                }
            }
        }
    });
}

function updateAlerts() {
    const alertsList = document.getElementById('alerts-list');
    alertsList.innerHTML = '';
    
    let alertCount = 0;
    
    // Check budget alerts
    Object.keys(budgets).forEach(category => {
        const budget = budgets[category];
        const spent = expenses
            .filter(exp => exp.category === category)
            .reduce((sum, exp) => sum + exp.amount, 0);
        
        if (spent > budget) {
            alertCount++;
            const alert = document.createElement('div');
            alert.className = 'alert alert-danger';
            alert.innerHTML = `🚨 You've exceeded your ${category} budget! ($${spent.toFixed(2)} / $${budget.toFixed(2)})`;
            alertsList.appendChild(alert);
        } else if (spent > budget * 0.8) {
            alertCount++;
            const alert = document.createElement('div');
            alert.className = 'alert alert-warning';
            alert.innerHTML = `⚠️ Approaching ${category} budget limit! ($${spent.toFixed(2)} / $${budget.toFixed(2)})`;
            alertsList.appendChild(alert);
        }
    });
    
    // Spending pattern alerts (simplified)
    const recentSpending = expenses
        .filter(exp => isThisMonth(new Date(exp.date)))
        .reduce((sum, exp) => sum + exp.amount, 0);

    const totalForAvg = expenses.reduce((sum, exp) => sum + exp.amount, 0);
    const avgSpending = totalForAvg / Math.max(1, expenses.length);

    if (recentSpending > avgSpending * 1.5) {
        alertCount++;
        const alert = document.createElement('div');
        alert.className = 'alert alert-warning';
        alert.innerHTML = '📈 Your spending this month is higher than usual!';
        alertsList.appendChild(alert);
    }
    
    document.getElementById('alert-count').textContent = alertCount;
}

// Utility Functions
function formatDate(dateString) {
    return new Date(dateString).toLocaleDateString();
}

function isThisMonth(date) {
    const now = new Date();
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
}

function saveData() {
    localStorage.setItem('expenses', JSON.stringify(expenses));
    localStorage.setItem('budgets', JSON.stringify(budgets));
    localStorage.setItem('user', JSON.stringify(user));
}

function showAlert(message, type) {
    // Simple alert implementation
    alert(message);
}

function initializeApp() {
    // Set today's date as default in expense form
    document.getElementById('date').valueAsDate = new Date();
}

// Export functions (simplified)
function exportPDF() {
    alert('PDF export functionality would be implemented here!');
}

function exportCSV() {
    alert('CSV export functionality would be implemented here!');
}

// Auth functions (simplified)
function login(event) {
    event.preventDefault();
    // Simulate login
    user = { name: 'Demo User', email: 'demo@example.com' };
    saveData();
    closeModal('loginModal');
    showAlert('Login successful!', 'success');
}

function signup(event) {
    event.preventDefault();
    // Simulate signup
    user = { 
        name: document.getElementById('signup-name').value,
        email: document.getElementById('signup-email').value
    };
    saveData();
    closeModal('signupModal');
    showAlert('Account created successfully!', 'success');
}