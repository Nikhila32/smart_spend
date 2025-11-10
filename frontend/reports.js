let expenses = JSON.parse(localStorage.getItem('expenses')) || [];
let budgets = JSON.parse(localStorage.getItem('budgets')) || {};

let monthlyChartInstance = null;
let categoryChartInstance = null;

function groupByMonth(){
  const map = new Map();
  expenses.forEach(e=>{
    const d = new Date(e.date);
    const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
    map.set(key, (map.get(key)||0)+e.amount);
  });
  return [...map.entries()].sort();
}

function renderMonthly(){
  const ctx = document.getElementById('monthlyChart');
  if (!ctx) return;
  const data = groupByMonth();
  const labels = data.map(([k])=>k);
  const values = data.map(([,v])=>v);
  if (monthlyChartInstance) monthlyChartInstance.destroy();
  monthlyChartInstance = new Chart(ctx, {
    type: 'line',
    data: { labels, datasets: [{ label: 'Monthly Total', data: values, borderColor: '#667eea', backgroundColor: 'rgba(102, 126, 234, 0.2)', tension: 0.3, fill: true }] },
    options: { responsive: true }
  });
}

function renderCategories(){
  const ctx = document.getElementById('categoryChart');
  if (!ctx) return;
  const cat = {};
  expenses.forEach(e => { cat[e.category] = (cat[e.category]||0) + e.amount; });
  if (categoryChartInstance) categoryChartInstance.destroy();
  categoryChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: { labels: Object.keys(cat), datasets: [{ data: Object.values(cat), backgroundColor: ['#FF6384','#36A2EB','#FFCE56','#4BC0C0','#9966FF','#FF9F40','#48BB78'] }] },
    options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
  });
}

function exportPDF(){ alert('PDF export would be implemented here.'); }
function exportCSV(){
  const headers = ['id','amount','category','date','description'];
  const rows = expenses.map(e=> [e.id,e.amount,e.category,e.date,`"${(e.description||'').replace(/"/g,'""')}"`].join(','));
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'expenses.csv'; a.click();
  URL.revokeObjectURL(url);
}

async function loadData(){
  try {
    const [e, b] = await Promise.all([api.getExpenses(), api.getBudgets()]);
    expenses = e; budgets = b;
    localStorage.setItem('expenses', JSON.stringify(expenses));
    localStorage.setItem('budgets', JSON.stringify(budgets));
  } catch {
    expenses = JSON.parse(localStorage.getItem('expenses')) || [];
    budgets = JSON.parse(localStorage.getItem('budgets')) || {};
  }
}

async function init(){
  await loadData();
  renderMonthly();
  renderCategories();
}

document.addEventListener('DOMContentLoaded', init);
