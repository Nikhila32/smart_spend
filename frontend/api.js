const API_BASE = 'http://localhost:3000/api';

function getToken(){ return localStorage.getItem('token') || null; }
function setToken(tok){ if (tok) localStorage.setItem('token', tok); else localStorage.removeItem('token'); }

async function apiRequest(path, options = {}){
  const controller = new AbortController();
  const id = setTimeout(()=>controller.abort(), 8000);
  try {
    const headers = { 'Content-Type': 'application/json', ...(options.headers||{}) };
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}${path}`, { ...options, headers, signal: controller.signal });
    clearTimeout(id);
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try { const j = await res.json(); if (j && j.error) msg = j.error; } catch {}
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    if (res.status === 204) return null;
    return await res.json();
  } catch (err) {
    clearTimeout(id);
    throw err;
  }
}

const storage = {
  getExpenses(){ return JSON.parse(localStorage.getItem('expenses')||'[]'); },
  setExpenses(v){ localStorage.setItem('expenses', JSON.stringify(v)); },
  getBudgets(){ return JSON.parse(localStorage.getItem('budgets')||'{}'); },
  setBudgets(v){ localStorage.setItem('budgets', JSON.stringify(v)); },
};

const api = {
  // Auth
  async signup({ name, email, password }){
    const res = await apiRequest('/auth/signup', { method: 'POST', body: JSON.stringify({ name, email, password }) });
    setToken(res.token);
    return res;
  },
  async login({ email, password }){
    const res = await apiRequest('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
    setToken(res.token);
    return res;
  },
  async me(){
    try { return await apiRequest('/me'); } catch { return { user: null }; }
  },
  logout(){ setToken(null); },

  async getExpenses(){
    try { const data = await apiRequest('/expenses'); storage.setExpenses(data); return data; }
    catch { return storage.getExpenses(); }
  },
  async addExpense(expense){
    const created = await apiRequest('/expenses', { method: 'POST', body: JSON.stringify(expense) });
    await this.getExpenses();
    return created;
  },
  async deleteExpense(id){
    await apiRequest(`/expenses/${id}`, { method: 'DELETE' });
    await this.getExpenses();
  },
  async getBudgets(){
    try { const data = await apiRequest('/budgets'); storage.setBudgets(data); return data; }
    catch { return storage.getBudgets(); }
  },
  async setBudget(category, amount){
    const res = await apiRequest(`/budgets/${encodeURIComponent(category)}`, { method: 'PUT', body: JSON.stringify({ amount }) });
    await this.getBudgets();
    return res;
  },
  async deleteBudget(category){
    await apiRequest(`/budgets/${encodeURIComponent(category)}`, { method: 'DELETE' });
    await this.getBudgets();
  }
};
