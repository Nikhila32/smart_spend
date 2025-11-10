let expenses = JSON.parse(localStorage.getItem('expenses')) || [];
let budgets = JSON.parse(localStorage.getItem('budgets')) || {};

function saveAll(){
  localStorage.setItem('expenses', JSON.stringify(expenses));
  localStorage.setItem('budgets', JSON.stringify(budgets));
}

function formatINR(n){
  try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(n||0)); }
  catch { return `₹${Number(n||0).toFixed(2)}`; }
}

function renderBudgetProgress(){
  const container = document.getElementById('budget-progress-container');
  if (!container) return;
  container.innerHTML = '';
  Object.keys(budgets).forEach(category => {
    const budget = budgets[category];
    const spent = expenses.filter(e=> e.category===category).reduce((s,e)=> s+e.amount,0);
    const pct = budget ? Math.min((spent / budget) * 100, 100) : 0;
    let cls = 'progress-safe';
    if (pct > 80) cls = 'progress-warning';
    if (spent > budget) cls = 'progress-danger';
    const div = document.createElement('div');
    div.className = 'progress-item';
    div.innerHTML = `
      <div class="progress-header">
        <span>${category}</span>
        <span>${formatINR(spent)} / ${formatINR(budget)}</span>
      </div>
      <div class="progress-bar">
        <div class="progress-fill ${cls}" style="width:${pct}%"></div>
      </div>
      <div style="margin-top:0.5rem;">
        <button class="btn-secondary" onclick="editBudget('${category}', ${budget})">Edit</button>
        <button class="btn-danger" style="margin-left:0.5rem;" onclick="deleteBudgetCategory('${category}')">Delete</button>
      </div>
    `;
    container.appendChild(div);
  });
}

async function setBudget(ev){
  ev.preventDefault();
  const cat = document.getElementById('budget-category').value;
  const amt = parseFloat(document.getElementById('budget-amount').value);
  await api.setBudget(cat, amt);
  await loadData();
  renderBudgetProgress();
  ev.target.reset();
  alert(`Budget set for ${cat}`);
}

async function loadData(){
  try {
    const [e, b] = await Promise.all([api.getExpenses(), api.getBudgets()]);
    expenses = e; budgets = b;
    saveAll();
  } catch {
    expenses = JSON.parse(localStorage.getItem('expenses')) || [];
    budgets = JSON.parse(localStorage.getItem('budgets')) || {};
  }
}

document.addEventListener('DOMContentLoaded', async ()=>{
  await loadData();
  renderBudgetProgress();
});

function editBudget(category, amount){
  const sel = document.getElementById('budget-category');
  const amt = document.getElementById('budget-amount');
  if (sel) sel.value = category;
  if (amt) { amt.value = amount; amt.focus(); }
  const form = document.querySelector('.budget-form');
  if (form && form.scrollIntoView) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function deleteBudgetCategory(category){
  if (!confirm(`Delete budget for ${category}?`)) return;
  await api.deleteBudget(category);
  await loadData();
  renderBudgetProgress();
}
