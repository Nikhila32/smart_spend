let expenses = JSON.parse(localStorage.getItem('expenses')) || [];

function saveExpenses() { localStorage.setItem('expenses', JSON.stringify(expenses)); }
function formatINR(n){ try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(n||0)); } catch { return `₹${Number(n||0).toFixed(2)}`; } }
function formatDate(d){ return new Date(d).toLocaleDateString(); }

function renderExpenses(){
  const tbody = document.getElementById('expenses-table-body');
  if (!tbody) return;
  tbody.innerHTML = '';
  const q = (document.getElementById('expense-search')?.value || '').trim().toLowerCase();
  const data = [...expenses]
    .sort((a,b)=> new Date(b.date) - new Date(a.date))
    .filter(e=>{
      if (!q) return true;
      const dateStr = formatDate(e.date).toLowerCase();
      const amountStr = String(e.amount);
      return (
        (e.description || '').toLowerCase().includes(q) ||
        (e.category || '').toLowerCase().includes(q) ||
        dateStr.includes(q) ||
        amountStr.includes(q)
      );
    });
  data.forEach(e=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${formatDate(e.date)}</td>
      <td>${e.description}</td>
      <td><span class="category-tag">${e.category}</span></td>
      <td>${formatINR(e.amount)}</td>
      <td><button class="btn-danger" onclick="deleteExpense('${e.id}')">Delete</button></td>
    `;
    tbody.appendChild(tr);
  });
}

function openAddModal(){
  document.getElementById('expenseModal').style.display='block';
  const date = document.getElementById('date');
  if (date) date.valueAsDate = new Date();
}
function closeModal(){ document.getElementById('expenseModal').style.display='none'; }

async function addExpense(ev){
  ev.preventDefault();
  const expense = {
    amount: parseFloat(document.getElementById('amount').value),
    category: document.getElementById('category').value,
    date: document.getElementById('date').value,
    description: document.getElementById('description').value
  };
  try {
    await api.addExpense(expense);
    await loadExpenses();
    closeModal();
    ev.target.reset();
  } catch (err) {
    alert(`Failed to save expense: ${err.message || err}`);
  }
}

async function deleteExpense(id){
  if (!confirm('Delete this expense?')) return;
  try {
    await api.deleteExpense(id);
    await loadExpenses();
  } catch (err) {
    alert(`Failed to delete expense: ${err.message || err}`);
  }
}

async function loadExpenses(){
  try {
    expenses = await api.getExpenses();
  } catch {
    expenses = JSON.parse(localStorage.getItem('expenses')) || [];
  }
  renderExpenses();
}

document.addEventListener('DOMContentLoaded', async ()=>{
  await loadExpenses();
  const input = document.getElementById('expense-search');
  if (input){
    let t;
    input.addEventListener('input', ()=>{
      clearTimeout(t);
      t = setTimeout(renderExpenses, 150);
    });
  }
});
