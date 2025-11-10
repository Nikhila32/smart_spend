// Dashboard page logic
let expenses = JSON.parse(localStorage.getItem('expenses')) || [];
let budgets = JSON.parse(localStorage.getItem('budgets')) || {};
let user = JSON.parse(localStorage.getItem('user')) || { name: 'User' };

let weeklyChartInstance = null;

function saveAll() {
  localStorage.setItem('expenses', JSON.stringify(expenses));
  localStorage.setItem('budgets', JSON.stringify(budgets));
  localStorage.setItem('user', JSON.stringify(user));
}

function formatINR(n){
  try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(n||0)); }
  catch { return `₹${Number(n||0).toFixed(2)}`; }
}

function isThisMonth(date) {
  const now = new Date();
  return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
}

function formatDate(d) {
  return new Date(d).toLocaleDateString();
}

function calcTotals() {
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const month = expenses.filter(e => isThisMonth(new Date(e.date))).reduce((s, e) => s + e.amount, 0);
  let budgetLeft = 0;
  Object.keys(budgets).forEach(cat => {
    const b = budgets[cat] || 0;
    const spent = expenses.filter(e => e.category === cat).reduce((s, e) => s + e.amount, 0);
    budgetLeft += Math.max(0, b - spent);
  });
  const totalEl = document.getElementById('total-spent');
  const monthEl = document.getElementById('monthly-total');
  const budgetLeftEl = document.getElementById('budget-left');
  if (totalEl) totalEl.textContent = formatINR(total);
  if (monthEl) monthEl.textContent = formatINR(month);
  if (budgetLeftEl) budgetLeftEl.textContent = formatINR(budgetLeft);
}

function updateAlerts() {
  const alertsList = document.getElementById('alerts-list');
  if (!alertsList) return;
  alertsList.innerHTML = '';
  let count = 0;
  Object.keys(budgets).forEach(cat => {
    const b = budgets[cat];
    const spent = expenses.filter(e => e.category === cat).reduce((s, e) => s + e.amount, 0);
    if (spent > b) {
      count++;
      const el = document.createElement('div');
      el.className = 'alert alert-danger';
      el.textContent = `🚨 You've exceeded your ${cat} budget! (${formatINR(spent)} / ${formatINR(b)})`;
      alertsList.appendChild(el);
    } else if (spent > b * 0.8) {
      count++;
      const el = document.createElement('div');
      el.className = 'alert alert-warning';
      el.textContent = `⚠️ Approaching ${cat} budget limit! (${formatINR(spent)} / ${formatINR(b)})`;
      alertsList.appendChild(el);
    }
  });
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const recentSpending = expenses.filter(e => isThisMonth(new Date(e.date))).reduce((s, e) => s + e.amount, 0);
  const avg = expenses.length ? total / expenses.length : 0;
  if (avg && recentSpending > avg * 1.5) {
    count++;
    const el = document.createElement('div');
    el.className = 'alert alert-warning';
    el.textContent = '📈 Your spending this month is higher than usual!';
    alertsList.appendChild(el);
  }
  const countEl = document.getElementById('alert-count');
  if (countEl) countEl.textContent = count;
}

function renderWeeklyChart() {
  const ctx = document.getElementById('weeklyChart');
  if (!ctx) return;
  const labels = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const sums = new Array(7).fill(0);
  expenses.forEach(e => {
    const d = new Date(e.date);
    const day = (d.getDay() + 6) % 7; // Mon=0
    sums[day] += e.amount;
  });
  if (weeklyChartInstance) weeklyChartInstance.destroy();
  weeklyChartInstance = new Chart(ctx, {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Spending', data: sums, backgroundColor: '#667eea' }] },
    options: { responsive: true, plugins: { legend: { display: false } } }
  });
}

function renderRecentExpenses() {
  const list = document.getElementById('recent-expenses-list');
  if (!list) return;
  list.innerHTML = '';
  const recent = [...expenses].sort((a,b)=> new Date(b.date)-new Date(a.date)).slice(0,5);
  recent.forEach(e => {
    const row = document.createElement('div');
    row.className = 'expense-item';
    row.innerHTML = `
      <div class="expense-info">
        <span class="expense-category">${e.category}</span>
        <span>${e.description}</span>
      </div>
      <div class="expense-amount">${formatINR(e.amount)} • ${formatDate(e.date)}</div>
    `;
    list.appendChild(row);
  });
}

function exportQuickReport() { alert('Quick export would be implemented here.'); }

function showLogin(){ const m = document.getElementById('loginModal'); if (m) m.style.display = 'block'; }
function showSignup(){ const m = document.getElementById('signupModal'); if (m) m.style.display = 'block'; }

async function login(event){
  event.preventDefault();
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;
  try {
    const res = await api.login({ email, password });
    user = res.user; saveAll();
    closeModal('loginModal');
    await initDashboard();
  } catch (e) {
    alert('Login failed');
  }
}

async function signup(event){
  event.preventDefault();
  const name = document.getElementById('signup-name').value;
  const email = document.getElementById('signup-email').value;
  const password = document.getElementById('signup-password').value;
  try {
    const res = await api.signup({ name, email, password });
    user = res.user; saveAll();
    closeModal('signupModal');
    await initDashboard();
  } catch (e) {
    alert('Signup failed');
  }
}

function logout() { api.logout(); user = null; saveAll(); updateAuthUI(); }

async function addExpense(event){
  event.preventDefault();
  const expense = {
    amount: parseFloat(document.getElementById('amount').value),
    category: document.getElementById('category').value,
    date: document.getElementById('date').value,
    description: document.getElementById('description').value
  };
  await api.addExpense(expense);
  await loadData();
  closeModal('expenseModal');
  event.target.reset();
}

function closeModal(id){ const el = document.getElementById(id); if (el) el.style.display = 'none'; }

async function loadData(){
  try {
    const [e, b] = await Promise.all([api.getExpenses(), api.getBudgets()]);
    expenses = e; budgets = b;
  } catch {
    expenses = JSON.parse(localStorage.getItem('expenses')) || [];
    budgets = JSON.parse(localStorage.getItem('budgets')) || {};
  }
}

async function initDashboard() {
  await loadData();
  // Check auth state from API token
  try {
    const me = await api.me();
    user = me.user || null;
  } catch { /* ignore */ }
  const nameSpan = document.getElementById('userName');
  const welcomeName = document.getElementById('welcomeName');
  if (nameSpan) nameSpan.textContent = (user && user.name) || 'Guest';
  if (welcomeName) welcomeName.textContent = (user && user.name) || 'User';
  updateAuthUI();
  calcTotals();
  updateAlerts();
  renderWeeklyChart();
  renderRecentExpenses();
}

document.addEventListener('DOMContentLoaded', initDashboard);

function updateAuthUI(){
  const btnLogin = document.getElementById('btnLogin');
  const btnSignup = document.getElementById('btnSignup');
  const btnLogout = document.getElementById('btnLogout');
  const isAuthed = !!(user && user.name);
  if (btnLogin) btnLogin.style.display = isAuthed ? 'none' : 'inline-block';
  if (btnSignup) btnSignup.style.display = isAuthed ? 'none' : 'inline-block';
  if (btnLogout) btnLogout.style.display = isAuthed ? 'inline-block' : 'none';
}
