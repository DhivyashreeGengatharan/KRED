const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const connectionString = process.env.DATABASE_URL;
const DB_FILE = path.join(__dirname, '..', 'database.json');

// Initialize database.json if not present
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify({
    users: [],
    expenses: [],
    retirement_scores: [],
    budget_limits: [],
    future_projection_history: [],
    coach_conversations: [],
    coach_goals: [],
    coach_insights: [],
    coach_tasks: []
  }, null, 2));
} else {
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    let dirty = false;
    if (!parsed.budget_limits) {
      parsed.budget_limits = [];
      dirty = true;
    }
    if (!parsed.future_projection_history) {
      parsed.future_projection_history = [];
      dirty = true;
    }
    if (!parsed.coach_conversations) {
      parsed.coach_conversations = [];
      dirty = true;
    }
    if (!parsed.coach_goals) {
      parsed.coach_goals = [];
      dirty = true;
    }
    if (!parsed.coach_insights) {
      parsed.coach_insights = [];
      dirty = true;
    }
    if (!parsed.coach_tasks) {
      parsed.coach_tasks = [];
      dirty = true;
    }
    if (dirty) {
      fs.writeFileSync(DB_FILE, JSON.stringify(parsed, null, 2));
    }
  } catch (err) {
    // Ignore errors
  }
}

let useFallback = false;

const pool = new Pool({
  connectionString: connectionString,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Test connection on startup
pool.connect((err, client, release) => {
  if (err) {
    console.log('================================================================');
    console.log('POSTGRES CONNECT ERROR: Switching to Local JSON Database Fallback.');
    console.log('Local Database file:', DB_FILE);
    console.log('KRED is 100% functional on localhost using local storage.');
    console.log('================================================================');
    useFallback = true;
  } else {
    console.log('Successfully connected to PostgreSQL database.');
    client.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255) UNIQUE;
      ALTER TABLE expenses ADD COLUMN IF NOT EXISTS source VARCHAR(50) DEFAULT 'manual';
      CREATE TABLE IF NOT EXISTS budget_limits (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        category VARCHAR(50) NOT NULL,
        monthly_limit NUMERIC(15, 2) NOT NULL CHECK (monthly_limit >= 0),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT unique_user_category UNIQUE (user_id, category)
      );
      CREATE TABLE IF NOT EXISTS future_projection_history (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        projection_data JSONB NOT NULL,
        fire_results JSONB NOT NULL,
        scenarios JSONB NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS coach_conversations (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role VARCHAR(50) NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS coach_goals (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        goal_type VARCHAR(50) NOT NULL,
        target_amount NUMERIC(15, 2) NOT NULL CHECK (target_amount >= 0),
        target_date VARCHAR(50) NOT NULL,
        monthly_savings_needed NUMERIC(15, 2) NOT NULL CHECK (monthly_savings_needed >= 0),
        strategy TEXT NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS coach_insights (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        brief_data JSONB NOT NULL,
        review_data JSONB NOT NULL,
        alerts_data JSONB NOT NULL,
        health_score_data JSONB NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS coach_tasks (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        description TEXT NOT NULL,
        category VARCHAR(50) NOT NULL,
        status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        completed_at TIMESTAMP WITH TIME ZONE
      );
    `).then(() => {
      console.log('Database migration complete: verified source column, budget_limits, future, and coach tables.');
    }).catch(migrationErr => {
      console.error('Database migration error:', migrationErr.message);
    }).finally(() => {
      release();
    });
  }
});

function loadData() {
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    return { users: [], expenses: [], retirement_scores: [] };
  }
}

function saveData(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

async function queryFallback(text, params = []) {
  const data = loadData();
  const sql = text.trim().replace(/\s+/g, ' ');

  // 1. Users table: Sign Up / Check Duplicate Email or Google ID
  if (sql.includes('FROM users') && sql.includes('email =')) {
    const email = params[0].toLowerCase();
    const rows = data.users.filter(u => u.email === email);
    return { rows };
  }

  if (sql.includes('FROM users') && sql.includes('google_id =')) {
    const googleId = params[0];
    const rows = data.users.filter(u => u.google_id === googleId);
    return { rows };
  }

  // 2. Users table: Insert New User (including optional google_id)
  if (sql.includes('INSERT INTO users')) {
    const [name, email, password, income, google_id] = params;
    const newUser = {
      id: data.users.length + 1,
      name,
      email: email.toLowerCase(),
      password,
      income: parseFloat(income) || 0.00,
      google_id: google_id || null,
      created_at: new Date().toISOString()
    };
    data.users.push(newUser);
    saveData(data);
    return { rows: [newUser] };
  }

  // 3. Users table: Fetch Profile Details
  if (sql.includes('FROM users') && sql.includes('id =') && !sql.includes('UPDATE')) {
    const id = parseInt(params[0]);
    const user = data.users.find(u => u.id === id);
    if (!user) return { rows: [] };
    
    // Return structured object containing all requested fields
    return {
      rows: [{
        id: user.id,
        name: user.name,
        email: user.email,
        income: parseFloat(user.income) || 0.00,
        google_id: user.google_id || null,
        created_at: user.created_at
      }]
    };
  }

  // 3.5 Users table: Link Google Account
  if (sql.includes('UPDATE users SET google_id =')) {
    const [googleId, id] = params;
    const userId = parseInt(id);
    const userIndex = data.users.findIndex(u => u.id === userId);
    if (userIndex !== -1) {
      data.users[userIndex].google_id = googleId;
      saveData(data);
      return { rows: [data.users[userIndex]] };
    }
    return { rows: [] };
  }

  // 4. Users table: Update Profile Settings
  if (sql.includes('UPDATE users')) {
    const [name, email, income, password, id] = params;
    const userId = parseInt(id);
    const userIndex = data.users.findIndex(u => u.id === userId);
    
    if (userIndex === -1) return { rows: [] };
    
    data.users[userIndex].name = name;
    data.users[userIndex].email = email.toLowerCase();
    data.users[userIndex].income = parseFloat(income);
    if (password) {
      data.users[userIndex].password = password;
    }
    
    saveData(data);
    
    const updated = {
      id: data.users[userIndex].id,
      name: data.users[userIndex].name,
      email: data.users[userIndex].email,
      income: data.users[userIndex].income,
      created_at: data.users[userIndex].created_at
    };
    return { rows: [updated] };
  }

  // 5. Expenses table: Fetch Single Expense by ID
  if (sql.includes('FROM expenses') && /\bid\s*=/i.test(sql) && !sql.includes('DELETE') && !sql.includes('UPDATE')) {
    const expenseId = parseInt(params[0]);
    const userId = parseInt(params[1]);
    const rows = data.expenses.filter(e => e.id === expenseId && e.user_id === userId);
    return {
      rows: rows.map(e => ({
        ...e,
        source: e.source || 'manual'
      }))
    };
  }

  // 6. Expenses table: Fetch Expenses (Select all or filtered)
  if (sql.includes('FROM expenses') && sql.includes('user_id =') && !sql.includes('DELETE') && !sql.includes('UPDATE')) {
    const userId = parseInt(params[0]);
    let rows = data.expenses.filter(e => e.user_id === userId);

    let category = null;
    let startDate = null;
    let endDate = null;

    // Detect category parameter index
    const catMatch = sql.match(/category\s*=\s*\$(\d+)/i);
    if (catMatch) {
      const idx = parseInt(catMatch[1]) - 1;
      category = params[idx];
    }

    // Detect startDate parameter index
    const startMatch = sql.match(/date\s*>=\s*\$(\d+)/i);
    if (startMatch) {
      const idx = parseInt(startMatch[1]) - 1;
      startDate = params[idx];
    }

    // Detect endDate parameter index
    const endMatch = sql.match(/date\s*<=\s*\$(\d+)/i);
    if (endMatch) {
      const idx = parseInt(endMatch[1]) - 1;
      endDate = params[idx];
    }

    // Apply filtering
    if (category) {
      rows = rows.filter(e => e.category === category);
    }
    if (startDate) {
      const start = new Date(startDate);
      rows = rows.filter(e => new Date(e.date) >= start);
    }
    if (endDate) {
      const end = new Date(endDate);
      rows = rows.filter(e => new Date(e.date) <= end);
    }

    // Sort order: date DESC, id DESC, or ASC if specified
    if (sql.includes('ORDER BY date ASC')) {
      rows.sort((a, b) => new Date(a.date) - new Date(b.date));
    } else {
      rows.sort((a, b) => {
        const dateDiff = new Date(b.date) - new Date(a.date);
        if (dateDiff !== 0) return dateDiff;
        return b.id - a.id;
      });
    }

    return {
      rows: rows.map(e => ({
        ...e,
        source: e.source || 'manual'
      }))
    };
  }

  // 7. Expenses table: Insert New Expense
  if (sql.includes('INSERT INTO expenses')) {
    const [userId, amount, category, description, date, source] = params;
    const maxId = data.expenses.reduce((max, e) => Math.max(max, e.id), 0);
    const newExpense = {
      id: maxId + 1,
      user_id: parseInt(userId),
      amount: parseFloat(amount),
      category,
      description: description || '',
      date,
      source: source || 'manual',
      created_at: new Date().toISOString()
    };
    data.expenses.push(newExpense);
    saveData(data);
    return { rows: [newExpense] };
  }

  // 8. Expenses table: Update Expense Record
  if (sql.includes('UPDATE expenses')) {
    const [amount, category, description, date, expenseId, userId] = params;
    const expId = parseInt(expenseId);
    const uId = parseInt(userId);
    const expenseIndex = data.expenses.findIndex(e => e.id === expId && e.user_id === uId);
    
    if (expenseIndex === -1) return { rows: [] };
    
    data.expenses[expenseIndex].amount = parseFloat(amount);
    data.expenses[expenseIndex].category = category;
    data.expenses[expenseIndex].description = description || '';
    data.expenses[expenseIndex].date = date;
    
    saveData(data);
    return { rows: [data.expenses[expenseIndex]] };
  }

  // 9. Expenses table: Delete Expense Record
  if (sql.includes('DELETE FROM expenses')) {
    const [expenseId, userId] = params;
    const expId = parseInt(expenseId);
    const uId = parseInt(userId);
    data.expenses = data.expenses.filter(e => !(e.id === expId && e.user_id === uId));
    saveData(data);
    return { rows: [] };
  }

  // 10. Retirement Scores table: Log score
  if (sql.includes('INSERT INTO retirement_scores')) {
    const [userId, score, savings_rate, investment_rate, emergency_fund_months, spending_discipline_score, explanation, suggestions] = params;
    const newScore = {
      id: data.retirement_scores.length + 1,
      user_id: parseInt(userId),
      score: parseInt(score),
      savings_rate: parseFloat(savings_rate),
      investment_rate: parseFloat(investment_rate),
      emergency_fund_months: parseFloat(emergency_fund_months),
      spending_discipline_score: parseInt(spending_discipline_score),
      explanation,
      suggestions: typeof suggestions === 'string' ? JSON.parse(suggestions) : suggestions,
      created_at: new Date().toISOString()
    };
    data.retirement_scores.push(newScore);
    saveData(data);
    return { rows: [newScore] };
  }

  // 11. Budget Limits table: Fetch Limits
  if (sql.includes('FROM budget_limits') && sql.includes('user_id =') && !sql.includes('INSERT') && !sql.includes('DELETE')) {
    const userId = parseInt(params[0]);
    if (!data.budget_limits) data.budget_limits = [];
    const rows = data.budget_limits.filter(b => b.user_id === userId);
    return {
      rows: rows.map(b => ({
        ...b,
        monthly_limit: parseFloat(b.monthly_limit)
      }))
    };
  }

  // 12. Budget Limits table: Upsert Limit
  if (sql.includes('INSERT INTO budget_limits')) {
    const [userId, category, monthlyLimit] = params;
    const uId = parseInt(userId);
    const limit = parseFloat(monthlyLimit);
    
    if (!data.budget_limits) data.budget_limits = [];
    
    const existingIndex = data.budget_limits.findIndex(b => b.user_id === uId && b.category === category);
    let record;
    if (existingIndex !== -1) {
      data.budget_limits[existingIndex].monthly_limit = limit;
      record = data.budget_limits[existingIndex];
    } else {
      const maxId = data.budget_limits.reduce((max, b) => Math.max(max, b.id), 0);
      record = {
        id: maxId + 1,
        user_id: uId,
        category,
        monthly_limit: limit,
        created_at: new Date().toISOString()
      };
      data.budget_limits.push(record);
    }
    saveData(data);
    return {
      rows: [{
        ...record,
        monthly_limit: parseFloat(record.monthly_limit)
      }]
    };
  }

  // 13. Budget Limits table: Delete Limit
  if (sql.includes('DELETE FROM budget_limits')) {
    const [userId, category] = params;
    const uId = parseInt(userId);
    if (!data.budget_limits) data.budget_limits = [];
    data.budget_limits = data.budget_limits.filter(b => !(b.user_id === uId && b.category === category));
    saveData(data);
    return { rows: [] };
  }

  // 14. Future Projection History: Fetch History
  if (sql.includes('FROM future_projection_history') && sql.includes('user_id =') && !sql.includes('INSERT') && !sql.includes('DELETE')) {
    const userId = parseInt(params[0]);
    if (!data.future_projection_history) data.future_projection_history = [];
    const rows = data.future_projection_history.filter(p => p.user_id === userId);
    
    // Sort by created_at DESC (newest first)
    rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    
    return {
      rows: rows.map(r => ({
        ...r,
        projection_data: typeof r.projection_data === 'string' ? JSON.parse(r.projection_data) : r.projection_data,
        fire_results: typeof r.fire_results === 'string' ? JSON.parse(r.fire_results) : r.fire_results,
        scenarios: typeof r.scenarios === 'string' ? JSON.parse(r.scenarios) : r.scenarios
      }))
    };
  }

  // 15. Future Projection History: Insert Entry
  if (sql.includes('INSERT INTO future_projection_history')) {
    const [userId, projectionData, fireResults, scenarios] = params;
    const uId = parseInt(userId);
    
    if (!data.future_projection_history) data.future_projection_history = [];
    
    const maxId = data.future_projection_history.reduce((max, r) => Math.max(max, r.id), 0);
    const newEntry = {
      id: maxId + 1,
      user_id: uId,
      projection_data: typeof projectionData === 'string' ? JSON.parse(projectionData) : projectionData,
      fire_results: typeof fireResults === 'string' ? JSON.parse(fireResults) : fireResults,
      scenarios: typeof scenarios === 'string' ? JSON.parse(scenarios) : scenarios,
      created_at: new Date().toISOString()
    };
    
    data.future_projection_history.push(newEntry);
    saveData(data);
    
    return {
      rows: [newEntry]
    };
  }

  // 16. Coach Conversations: Fetch History
  if (sql.includes('FROM coach_conversations') && sql.includes('user_id =') && !sql.includes('INSERT') && !sql.includes('DELETE')) {
    const userId = parseInt(params[0]);
    if (!data.coach_conversations) data.coach_conversations = [];
    const rows = data.coach_conversations.filter(c => c.user_id === userId);
    rows.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    return { rows };
  }

  // 17. Coach Conversations: Insert Entry
  if (sql.includes('INSERT INTO coach_conversations')) {
    const [userId, role, content] = params;
    if (!data.coach_conversations) data.coach_conversations = [];
    const maxId = data.coach_conversations.reduce((max, c) => Math.max(max, c.id), 0);
    const newEntry = {
      id: maxId + 1,
      user_id: parseInt(userId),
      role,
      content,
      created_at: new Date().toISOString()
    };
    data.coach_conversations.push(newEntry);
    saveData(data);
    return { rows: [newEntry] };
  }

  // 18. Coach Goals: Fetch Goals
  if (sql.includes('FROM coach_goals') && sql.includes('user_id =') && !sql.includes('INSERT') && !sql.includes('DELETE')) {
    const userId = parseInt(params[0]);
    if (!data.coach_goals) data.coach_goals = [];
    const rows = data.coach_goals.filter(g => g.user_id === userId);
    rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return { rows };
  }

  // 19. Coach Goals: Insert Goal
  if (sql.includes('INSERT INTO coach_goals')) {
    const [userId, goal_type, target_amount, target_date, monthly_savings_needed, strategy] = params;
    if (!data.coach_goals) data.coach_goals = [];
    const maxId = data.coach_goals.reduce((max, g) => Math.max(max, g.id), 0);
    const newEntry = {
      id: maxId + 1,
      user_id: parseInt(userId),
      goal_type,
      target_amount: parseFloat(target_amount),
      target_date,
      monthly_savings_needed: parseFloat(monthly_savings_needed),
      strategy,
      created_at: new Date().toISOString()
    };
    data.coach_goals.push(newEntry);
    saveData(data);
    return { rows: [newEntry] };
  }

  // 20. Coach Goals: Delete Goal
  if (sql.includes('DELETE FROM coach_goals')) {
    const [goalId, userId] = params;
    const gId = parseInt(goalId);
    const uId = parseInt(userId);
    if (!data.coach_goals) data.coach_goals = [];
    data.coach_goals = data.coach_goals.filter(g => !(g.id === gId && g.user_id === uId));
    saveData(data);
    return { rows: [] };
  }

  // 21. Coach Insights: Fetch Insights
  if (sql.includes('FROM coach_insights') && sql.includes('user_id =') && !sql.includes('INSERT') && !sql.includes('DELETE')) {
    const userId = parseInt(params[0]);
    if (!data.coach_insights) data.coach_insights = [];
    const rows = data.coach_insights.filter(i => i.user_id === userId);
    rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return {
      rows: rows.map(r => ({
        ...r,
        brief_data: typeof r.brief_data === 'string' ? JSON.parse(r.brief_data) : r.brief_data,
        review_data: typeof r.review_data === 'string' ? JSON.parse(r.review_data) : r.review_data,
        alerts_data: typeof r.alerts_data === 'string' ? JSON.parse(r.alerts_data) : r.alerts_data,
        health_score_data: typeof r.health_score_data === 'string' ? JSON.parse(r.health_score_data) : r.health_score_data
      }))
    };
  }

  // 22. Coach Insights: Insert Insights
  if (sql.includes('INSERT INTO coach_insights')) {
    const [userId, brief_data, review_data, alerts_data, health_score_data] = params;
    if (!data.coach_insights) data.coach_insights = [];
    const maxId = data.coach_insights.reduce((max, i) => Math.max(max, i.id), 0);
    const newEntry = {
      id: maxId + 1,
      user_id: parseInt(userId),
      brief_data: typeof brief_data === 'string' ? JSON.parse(brief_data) : brief_data,
      review_data: typeof review_data === 'string' ? JSON.parse(review_data) : review_data,
      alerts_data: typeof alerts_data === 'string' ? JSON.parse(alerts_data) : alerts_data,
      health_score_data: typeof health_score_data === 'string' ? JSON.parse(health_score_data) : health_score_data,
      created_at: new Date().toISOString()
    };
    data.coach_insights.push(newEntry);
    saveData(data);
    return { rows: [newEntry] };
  }

  // 23. Coach Tasks: Fetch Tasks
  if (sql.includes('FROM coach_tasks') && sql.includes('user_id =') && !sql.includes('INSERT') && !sql.includes('UPDATE')) {
    const userId = parseInt(params[0]);
    if (!data.coach_tasks) data.coach_tasks = [];
    const rows = data.coach_tasks.filter(t => t.user_id === userId);
    rows.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    return { rows };
  }

  // 24. Coach Tasks: Insert Task
  if (sql.includes('INSERT INTO coach_tasks')) {
    const [userId, description, category, status] = params;
    if (!data.coach_tasks) data.coach_tasks = [];
    const maxId = data.coach_tasks.reduce((max, t) => Math.max(max, t.id), 0);
    const newEntry = {
      id: maxId + 1,
      user_id: parseInt(userId),
      description,
      category,
      status: status || 'pending',
      created_at: new Date().toISOString(),
      completed_at: null
    };
    data.coach_tasks.push(newEntry);
    saveData(data);
    return { rows: [newEntry] };
  }

  // 25. Coach Tasks: Update Task (complete)
  if (sql.includes('UPDATE coach_tasks')) {
    const [status, completed_at, taskId, userId] = params;
    const tId = parseInt(taskId);
    const uId = parseInt(userId);
    if (!data.coach_tasks) data.coach_tasks = [];
    const idx = data.coach_tasks.findIndex(t => t.id === tId && t.user_id === uId);
    if (idx !== -1) {
      data.coach_tasks[idx].status = status;
      data.coach_tasks[idx].completed_at = completed_at;
      saveData(data);
      return { rows: [data.coach_tasks[idx]] };
    }
    return { rows: [] };
  }

  return { rows: [] };
}

module.exports = {
  query: (text, params) => {
    if (useFallback) {
      return queryFallback(text, params);
    }
    return pool.query(text, params);
  },
  pool
};
