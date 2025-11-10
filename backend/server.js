const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { nanoid } = require('nanoid');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// ---- MongoDB / Mongoose setup ----
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/smart-spend';
mongoose.set('strictQuery', true);
mongoose.connect(MONGODB_URI).then(()=>{
  console.log('Connected to MongoDB');
}).catch(err=>{
  console.error('MongoDB connection error:', err.message);
});

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, index: true },
  passwordHash: { type: String, required: true },
}, { timestamps: true });

const expenseSchema = new mongoose.Schema({
  amount: { type: Number, required: true },
  category: { type: String, required: true },
  date: { type: String, required: true },
  description: { type: String, required: true },
  userId: { type: String, default: null },
}, { timestamps: true });

const budgetSchema = new mongoose.Schema({
  category: { type: String, required: true },
  amount: { type: Number, required: true },
  userId: { type: String, default: null },
}, { timestamps: true });

const User = mongoose.model('User', userSchema);
const Expense = mongoose.model('Expense', expenseSchema);
const Budget = mongoose.model('Budget', budgetSchema);

// Health check
app.get('/api/health', async (req, res) => {
  const mongoOk = mongoose.connection.readyState === 1;
  res.json({ ok: true, mongo: mongoOk });
});

// ===== Auth (JWT) =====
const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';
const REQUIRE_AUTH = String(process.env.REQUIRE_AUTH || 'false').toLowerCase() === 'true';

function signToken(payload){
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

async function hashPassword(pw){
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(pw, salt);
}

async function verifyPassword(pw, hash){
  return bcrypt.compare(pw, hash);
}

function authOptional(req, _res, next){
  const header = req.headers['authorization'] || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (token){
    try { req.user = jwt.verify(token, JWT_SECRET); } catch(_e) { /* ignore bad token */ }
  }
  next();
}

function requireAuth(req, res, next){
  if (!REQUIRE_AUTH) return next();
  const header = req.headers['authorization'] || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

app.post('/api/auth/signup', async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'name, email, password required' });
  const exists = await User.findOne({ email: new RegExp(`^${String(email)}$`, 'i') }).lean();
  if (exists) return res.status(409).json({ error: 'Email already registered' });
  const passwordHash = await hashPassword(password);
  const userDoc = await User.create({ name, email, passwordHash });
  const user = { id: String(userDoc._id), name: userDoc.name, email: userDoc.email };
  const token = signToken(user);
  res.status(201).json({ token, user });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'email, password required' });
  const userDoc = await User.findOne({ email: new RegExp(`^${String(email)}$`, 'i') });
  if (!userDoc) return res.status(401).json({ error: 'Invalid credentials' });
  const ok = await verifyPassword(password, userDoc.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
  const user = { id: String(userDoc._id), name: userDoc.name, email: userDoc.email };
  const token = signToken(user);
  res.json({ token, user });
});

app.get('/api/me', authOptional, (req, res) => {
  if (!req.user) return res.status(200).json({ user: null });
  res.json({ user: req.user });
});

// Expenses
app.get('/api/expenses', authOptional, async (req, res) => {
  const filter = (REQUIRE_AUTH && req.user) ? { userId: req.user.id } : {};
  const items = await Expense.find(filter).sort({ date: -1, createdAt: -1 }).lean();
  res.json(items.map(d => ({ id: String(d._id), amount: d.amount, category: d.category, date: d.date, description: d.description, userId: d.userId || null })));
});

app.post('/api/expenses', requireAuth, async (req, res) => {
  const { amount, category, date, description } = req.body || {};
  if (typeof amount !== 'number' || !category || !date || !description) {
    return res.status(400).json({ error: 'amount(number), category, date, description are required' });
  }
  const doc = await Expense.create({ amount, category, date, description, userId: req.user?.id || null });
  const expense = { id: String(doc._id), amount: doc.amount, category: doc.category, date: doc.date, description: doc.description, userId: doc.userId || null };
  res.status(201).json(expense);
});

app.put('/api/expenses/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const filter = { _id: id };
  if (REQUIRE_AUTH) filter.userId = req.user.id;
  const update = { ...req.body };
  delete update.id;
  const doc = await Expense.findOneAndUpdate(filter, update, { new: true });
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json({ id: String(doc._id), amount: doc.amount, category: doc.category, date: doc.date, description: doc.description, userId: doc.userId || null });
});

app.delete('/api/expenses/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const filter = { _id: id };
  if (REQUIRE_AUTH) filter.userId = req.user.id;
  const result = await Expense.deleteOne(filter);
  if (result.deletedCount === 0) return res.status(404).json({ error: 'Not found' });
  res.status(204).end();
});

// Budgets
app.get('/api/budgets', authOptional, async (req, res) => {
  const filter = (REQUIRE_AUTH && req.user) ? { userId: req.user.id } : {};
  const docs = await Budget.find(filter).lean();
  const map = {};
  docs.forEach(b => { map[b.category] = b.amount; });
  res.json(map);
});

app.put('/api/budgets/:category', requireAuth, async (req, res) => {
  const { category } = req.params;
  const { amount } = req.body || {};
  if (typeof amount !== 'number') return res.status(400).json({ error: 'amount must be number' });
  const filter = { category, userId: REQUIRE_AUTH ? req.user.id : null };
  const doc = await Budget.findOneAndUpdate(filter, { category, amount, userId: filter.userId }, { new: true, upsert: true, setDefaultsOnInsert: true });
  res.json({ category: doc.category, amount: doc.amount });
});

app.delete('/api/budgets/:category', requireAuth, async (req, res) => {
  const { category } = req.params;
  const filter = { category };
  if (REQUIRE_AUTH) filter.userId = req.user.id;
  const result = await Budget.deleteOne(filter);
  if (result.deletedCount === 0) return res.status(404).json({ error: 'Not found' });
  res.status(204).end();
});

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
