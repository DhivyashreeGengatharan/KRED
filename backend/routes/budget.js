const express = require('express');
const router = express.Router();
const db = require('../config/db');
const auth = require('../middleware/auth');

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

// Helper to get date ranges
function getMonthRanges() {
  const now = new Date();
  
  // Current month
  const currStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
  const currEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
  
  // Previous month
  const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split('T')[0];
  const prevEnd = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().split('T')[0];
  
  return { currStart, currEnd, prevStart, prevEnd };
}

// @route   POST api/budget
// @desc    Create or update a category spending limit
// @access  Private
router.post('/', auth, async (req, res) => {
  const userId = req.user.id;
  const { category, monthly_limit } = req.body;

  if (!category || !VALID_CATEGORIES.includes(category)) {
    return res.status(400).json({ message: `Invalid category. Supported: ${VALID_CATEGORIES.join(', ')}` });
  }

  const limitVal = parseFloat(monthly_limit);
  if (isNaN(limitVal) || limitVal < 0) {
    return res.status(400).json({ message: 'Monthly limit must be a positive number' });
  }

  try {
    const queryText = `
      INSERT INTO budget_limits (user_id, category, monthly_limit)
      VALUES ($1, $2, $3)
      ON CONFLICT (user_id, category)
      DO UPDATE SET monthly_limit = EXCLUDED.monthly_limit
      RETURNING *
    `;
    const result = await db.query(queryText, [userId, category, limitVal]);
    
    res.json({
      ...result.rows[0],
      monthly_limit: parseFloat(result.rows[0].monthly_limit)
    });
  } catch (err) {
    console.error('Upsert Budget Limit Error:', err.message);
    res.status(500).json({ message: 'Server error saving budget limit details.' });
  }
});

// @route   GET api/budget
// @desc    Fetch all limits defined by user
// @access  Private
router.get('/', auth, async (req, res) => {
  const userId = req.user.id;

  try {
    const result = await db.query(
      'SELECT id, category, monthly_limit, created_at FROM budget_limits WHERE user_id = $1 ORDER BY category ASC',
      [userId]
    );
    const limits = result.rows.map(row => ({
      ...row,
      monthly_limit: parseFloat(row.monthly_limit)
    }));
    res.json(limits);
  } catch (err) {
    console.error('Fetch Budget Limits Error:', err.message);
    res.status(500).json({ message: 'Server error retrieving budget limits.' });
  }
});

// @route   DELETE api/budget/:category
// @desc    Delete a budget limit
// @access  Private
router.delete('/:category', auth, async (req, res) => {
  const userId = req.user.id;
  const category = req.params.category;

  try {
    await db.query(
      'DELETE FROM budget_limits WHERE user_id = $1 AND category = $2',
      [userId, category]
    );
    res.json({ message: `Successfully deleted budget limit for ${category}`, category });
  } catch (err) {
    console.error('Delete Budget Limit Error:', err.message);
    res.status(500).json({ message: 'Server error deleting budget limit.' });
  }
});

// @route   GET api/budget/status
// @desc    Get status of spending vs limits and analytics recommendations
// @access  Private
router.get('/status', auth, async (req, res) => {
  const userId = req.user.id;
  const { currStart, currEnd, prevStart, prevEnd } = getMonthRanges();

  try {
    // 1. Fetch user budget limits
    const limitsQuery = await db.query(
      'SELECT category, monthly_limit FROM budget_limits WHERE user_id = $1',
      [userId]
    );
    const limitsMap = {};
    limitsQuery.rows.forEach(r => {
      limitsMap[r.category] = parseFloat(r.monthly_limit);
    });

    // 2. Fetch current month total expenses grouped by category
    const currentSpendQuery = await db.query(
      'SELECT category, SUM(amount) as total FROM expenses WHERE user_id = $1 AND date >= $2 AND date <= $3 GROUP BY category',
      [userId, currStart, currEnd]
    );
    const currentSpendsMap = {};
    currentSpendQuery.rows.forEach(r => {
      currentSpendsMap[r.category] = parseFloat(r.total);
    });

    // 3. Compile status list for all configured categories or all valid categories
    const budgetStatus = [];
    
    // We include categories that have a limit OR some current spending
    const categoriesToEvaluate = new Set([
      ...Object.keys(limitsMap),
      ...Object.keys(currentSpendsMap)
    ]);

    categoriesToEvaluate.forEach(category => {
      const limit_amount = limitsMap[category] || 0;
      const spent_amount = currentSpendsMap[category] || 0;
      
      // Calculate metrics only if limit exists or there is spending
      if (limit_amount > 0 || spent_amount > 0) {
        const percentage_used = limit_amount > 0 ? parseFloat(((spent_amount / limit_amount) * 100).toFixed(1)) : 0;
        const remaining_amount = limit_amount > 0 ? parseFloat((limit_amount - spent_amount).toFixed(2)) : 0;
        
        let alert_level = 'Safe';
        if (limit_amount > 0) {
          if (percentage_used > 100) {
            alert_level = 'Exceeded';
          } else if (percentage_used > 90) {
            alert_level = 'Danger';
          } else if (percentage_used >= 70) {
            alert_level = 'Warning';
          }
        } else {
          // No limit configured but has spends
          alert_level = 'Safe';
        }

        budgetStatus.push({
          category,
          spent_amount,
          limit_amount,
          percentage_used,
          remaining_amount,
          alert_level
        });
      }
    });

    // 4. Fetch previous month spending for variance analysis recommendations
    const prevSpendQuery = await db.query(
      'SELECT category, SUM(amount) as total FROM expenses WHERE user_id = $1 AND date >= $2 AND date <= $3 GROUP BY category',
      [userId, prevStart, prevEnd]
    );
    const prevSpendsMap = {};
    prevSpendQuery.rows.forEach(r => {
      prevSpendsMap[r.category] = parseFloat(r.total);
    });

    // 5. Generate AI Spending Recommendations
    const recommendations = [];

    // Rule A: Dynamic budget threshold warnings
    budgetStatus.forEach(status => {
      const { category, spent_amount, limit_amount, alert_level, remaining_amount } = status;
      if (limit_amount > 0) {
        if (alert_level === 'Exceeded') {
          const overspent = Math.round(spent_amount - limit_amount);
          recommendations.push(
            `You have exceeded your ${category} budget by ₹${overspent} this month. Consider cutting down on discretionary items to re-balance.`
          );
        } else if (alert_level === 'Danger') {
          const buffer = Math.round(limit_amount - spent_amount);
          const recommendationReduction = Math.round(limit_amount * 0.15); // suggest 15% reduction
          recommendations.push(
            `You have used ${status.percentage_used}% of your ${category} budget. Reduce ${category.toLowerCase()} spending by ₹${recommendationReduction} to remain safe (Remaining buffer: ₹${buffer}).`
          );
        } else if (alert_level === 'Warning') {
          recommendations.push(
            `Warning: ${category} spending is approaching its limit (Used: ${status.percentage_used}%). Track your daily additions closely.`
          );
        }
      }
    });

    // Rule B: Month-over-Month Variance Analysis
    VALID_CATEGORIES.forEach(category => {
      const prevSpent = prevSpendsMap[category] || 0;
      const currSpent = currentSpendsMap[category] || 0;

      if (prevSpent > 1000 && currSpent > prevSpent) {
        // Only trigger warning on significant expenses and variance (>15%)
        const increasePercent = Math.round(((currSpent - prevSpent) / prevSpent) * 100);
        if (increasePercent >= 15) {
          recommendations.push(
            `${category} spending increased ${increasePercent}% compared to last month (₹${Math.round(currSpent)} vs ₹${Math.round(prevSpent)}).`
          );
        }
      }
    });

    // Default general advice if list is empty
    if (recommendations.length === 0) {
      recommendations.push('Excellent spending control! All budgets are within safe thresholds.');
      recommendations.push('Set additional budget limits in settings to project future wealth goals.');
    }

    res.json({
      status: budgetStatus,
      recommendations
    });

  } catch (err) {
    console.error('Fetch Budget Status Error:', err.message);
    res.status(500).json({ message: 'Server error loading budget status statistics.' });
  }
});

module.exports = router;
