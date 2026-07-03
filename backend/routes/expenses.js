const express = require('express');
const router = express.Router();
const db = require('../config/db');
const auth = require('../middleware/auth');

// Supported categories validation list
const VALID_CATEGORIES = [
  'Food',
  'Transport',
  'Shopping',
  'Bills',
  'Entertainment',
  'Health',
  'Education',
  'Investments',
  'Other'
];

async function checkBudgetAlert(userId, category) {
  try {
    const limitQuery = await db.query(
      'SELECT monthly_limit FROM budget_limits WHERE user_id = $1 AND category = $2',
      [userId, category]
    );
    if (limitQuery.rows.length === 0) return null;
    const limit_amount = parseFloat(limitQuery.rows[0].monthly_limit);
    if (limit_amount <= 0) return null;

    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
    
    const spendQuery = await db.query(
      'SELECT SUM(amount) as total FROM expenses WHERE user_id = $1 AND category = $2 AND date >= $3 AND date <= $4',
      [userId, category, start, end]
    );
    const spent_amount = parseFloat(spendQuery.rows[0].total) || 0;
    
    const percentage_used = parseFloat(((spent_amount / limit_amount) * 100).toFixed(1));
    const remaining_amount = parseFloat((limit_amount - spent_amount).toFixed(2));
    
    let alert_level = 'Safe';
    let status = 'Safe';
    let message = '';

    if (percentage_used > 100) {
      alert_level = 'Exceeded';
      status = 'Exceeded';
      message = `You have exceeded your ${category} budget of ₹${limit_amount} (Used: ${percentage_used.toFixed(0)}%).`;
    } else if (percentage_used > 90) {
      alert_level = 'Danger';
      status = 'Danger';
      message = `You have used ${percentage_used.toFixed(0)}% of your ${category} budget.`;
    } else if (percentage_used >= 70) {
      alert_level = 'Warning';
      status = 'Warning';
      message = `You have used ${percentage_used.toFixed(0)}% of your ${category} budget.`;
    } else {
      alert_level = 'Safe';
      status = 'Safe';
      message = `You have used ${percentage_used.toFixed(0)}% of your ${category} budget.`;
    }

    return {
      category,
      status,
      message,
      spent_amount,
      limit_amount,
      percentage_used,
      remaining_amount,
      alert_level
    };
  } catch (err) {
    console.error('Check Budget Alert Error:', err.message);
    return null;
  }
}

// @route   GET api/expenses
// @desc    Get all user expenses (with optional filters)
// @access  Private
router.get('/', auth, async (req, res) => {
  const userId = req.user.id;
  const { category, startDate, endDate, limit, offset } = req.query;

  try {
    let queryText = 'SELECT * FROM expenses WHERE user_id = $1';
    const queryParams = [userId];
    let paramCounter = 2;

    if (category && VALID_CATEGORIES.includes(category)) {
      queryText += ` AND category = $${paramCounter}`;
      queryParams.push(category);
      paramCounter++;
    }

    if (startDate) {
      queryText += ` AND date >= $${paramCounter}`;
      queryParams.push(startDate);
      paramCounter++;
    }

    if (endDate) {
      queryText += ` AND date <= $${paramCounter}`;
      queryParams.push(endDate);
      paramCounter++;
    }

    // Sort order
    queryText += ' ORDER BY date DESC, id DESC';

    // Pagination
    if (limit) {
      queryText += ` LIMIT $${paramCounter}`;
      queryParams.push(parseInt(limit));
      paramCounter++;
    }

    if (offset) {
      queryText += ` OFFSET $${paramCounter}`;
      queryParams.push(parseInt(offset));
      paramCounter++;
    }

    const expensesQuery = await db.query(queryText, queryParams);
    
    // Parse amounts as floats
    const expenses = expensesQuery.rows.map(row => ({
      ...row,
      amount: parseFloat(row.amount)
    }));

    res.json(expenses);
  } catch (err) {
    console.error('Fetch Expenses Error:', err.message);
    res.status(500).json({ message: 'Server error retrieving expenses.' });
  }
});

// @route   POST api/expenses
// @desc    Create a new expense
// @access  Private
router.post('/', auth, async (req, res) => {
  const userId = req.user.id;
  const { amount, category, description, date } = req.body;

  // Validation
  if (amount === undefined || amount === null || isNaN(amount) || amount < 0) {
    return res.status(400).json({ message: 'Valid positive expense amount is required' });
  }
  if (!category || !VALID_CATEGORIES.includes(category)) {
    return res.status(400).json({ message: `Invalid category. Supported: ${VALID_CATEGORIES.join(', ')}` });
  }
  if (!date) {
    return res.status(400).json({ message: 'Expense date is required' });
  }

  try {
    const insertQuery = await db.query(
      'INSERT INTO expenses (user_id, amount, category, description, date) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [userId, parseFloat(amount), category, description || '', date]
    );

    const newExpense = insertQuery.rows[0];
    const budgetAlert = await checkBudgetAlert(userId, category);

    res.status(201).json({
      ...newExpense,
      amount: parseFloat(newExpense.amount),
      budgetAlert
    });
  } catch (err) {
    console.error('Create Expense Error:', err.message);
    res.status(500).json({ message: 'Server error saving expense details.' });
  }
});

// @route   PUT api/expenses/:id
// @desc    Update an existing expense
// @access  Private
router.put('/:id', auth, async (req, res) => {
  const userId = req.user.id;
  const expenseId = req.params.id;
  const { amount, category, description, date } = req.body;

  // Validations
  if (amount !== undefined && (isNaN(amount) || amount < 0)) {
    return res.status(400).json({ message: 'Expense amount must be a positive number' });
  }
  if (category && !VALID_CATEGORIES.includes(category)) {
    return res.status(400).json({ message: `Invalid category. Supported: ${VALID_CATEGORIES.join(', ')}` });
  }

  try {
    // Check if expense exists and belongs to user
    const checkQuery = await db.query('SELECT * FROM expenses WHERE id = $1 AND user_id = $2', [expenseId, userId]);
    if (checkQuery.rows.length === 0) {
      return res.status(404).json({ message: 'Expense not found or unauthorized' });
    }

    const currentExpense = checkQuery.rows[0];

    const updatedAmount = amount !== undefined ? parseFloat(amount) : parseFloat(currentExpense.amount);
    const updatedCategory = category !== undefined ? category : currentExpense.category;
    const updatedDescription = description !== undefined ? description : currentExpense.description;
    const updatedDate = date !== undefined ? date : currentExpense.date;

    const updateQuery = await db.query(
      'UPDATE expenses SET amount = $1, category = $2, description = $3, date = $4 WHERE id = $5 AND user_id = $6 RETURNING *',
      [updatedAmount, updatedCategory, updatedDescription, updatedDate, expenseId, userId]
    );

    const updatedExpense = updateQuery.rows[0];
    const budgetAlert = await checkBudgetAlert(userId, updatedCategory);

    res.json({
      ...updatedExpense,
      amount: parseFloat(updatedExpense.amount),
      budgetAlert
    });
  } catch (err) {
    console.error('Update Expense Error:', err.message);
    res.status(500).json({ message: 'Server error modifying expense records.' });
  }
});

// @route   DELETE api/expenses/:id
// @desc    Delete an expense
// @access  Private
router.delete('/:id', auth, async (req, res) => {
  const userId = req.user.id;
  const expenseId = req.params.id;

  try {
    const checkQuery = await db.query('SELECT * FROM expenses WHERE id = $1 AND user_id = $2', [expenseId, userId]);
    if (checkQuery.rows.length === 0) {
      return res.status(404).json({ message: 'Expense not found or unauthorized' });
    }

    await db.query('DELETE FROM expenses WHERE id = $1 AND user_id = $2', [expenseId, userId]);
    res.json({ message: 'Expense successfully deleted', id: expenseId });
  } catch (err) {
    console.error('Delete Expense Error:', err.message);
    res.status(500).json({ message: 'Server error deleting expense log.' });
  }
});

module.exports = router;
