const express = require('express');
const router = express.Router();
const db = require('../config/db');
const auth = require('../middleware/auth');

// Helper to get start and end dates of the current month
function getCurrentMonthRange() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return {
    start: start.toISOString().split('T')[0],
    end: end.toISOString().split('T')[0]
  };
}

// Helper to format month name
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Calculate Retirement Score
function computeRetirementScore(income, expensesList, userCreatedAt) {
  // If income is 0, default score is low since savings rate can't be calculated
  if (income <= 0) {
    return {
      score: 30,
      savingsRate: 0,
      investmentRate: 0,
      emergencyFundMonths: 0,
      spendingDiscipline: 40,
      explanation: 'Your monthly income is not configured. KRED cannot evaluate your savings rate or investment potential accurately.',
      suggestions: [
        'Update your monthly income in your profile settings to get an accurate retirement score.',
        'Track all fixed bills and essential items to establish a baseline budget.'
      ]
    };
  }

  // Calculate monthly expenses
  const now = new Date();
  const currentMonthExpenses = expensesList.filter(e => {
    const d = new Date(e.date);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  });

  const monthlyExpenseTotal = currentMonthExpenses.reduce((sum, e) => sum + e.amount, 0);

  // 1. Savings Rate: (Income - Expenses) / Income
  const savingsAmount = Math.max(0, income - monthlyExpenseTotal);
  const savingsRate = (savingsAmount / income) * 100;

  // 2. Investment Rate: Investments / Income
  const investmentsTotal = currentMonthExpenses
    .filter(e => e.category === 'Investments')
    .reduce((sum, e) => sum + e.amount, 0);
  const investmentRate = (investmentsTotal / income) * 100;

  // 3. Emergency Fund Status
  // Let's estimate emergency fund. We assume they save their savingsAmount.
  // We can look at cumulative savings or assume an emergency fund exists based on historic data.
  // For a robust simulation: let's calculate total savings over all logged months or default to an estimate.
  // Let's look at expenses to estimate average monthly expenses
  const totalHistoricExpenses = expensesList.reduce((sum, e) => sum + e.amount, 0);
  
  // Find number of unique months in database with expenses
  const uniqueMonths = new Set(expensesList.map(e => {
    const d = new Date(e.date);
    return `${d.getFullYear()}-${d.getMonth()}`;
  }));
  const monthsCount = Math.max(1, uniqueMonths.size);
  const avgMonthlyExpense = totalHistoricExpenses / monthsCount || 30000;

  // Estimate emergency fund as: (cumulative savings rate value) or default to 3 months if they have positive savings rate
  let emergencyFundMonths = 0;
  if (savingsRate > 0) {
    // If they have positive savings rate, give them a starting emergency fund scale based on savings rate consistency
    emergencyFundMonths = (savingsAmount * monthsCount) / avgMonthlyExpense;
    emergencyFundMonths = Math.min(8, parseFloat(emergencyFundMonths.toFixed(1)));
  }

  // 4. Spending Discipline (Lower discretionary spending relative to income)
  // Discretionary: Food, Shopping, Entertainment, Other
  const discretionaryTotal = currentMonthExpenses
    .filter(e => ['Food', 'Shopping', 'Entertainment', 'Other'].includes(e.category))
    .reduce((sum, e) => sum + e.amount, 0);
  
  const discretionaryRate = (discretionaryTotal / income) * 100;
  
  // Calculate sub-scores
  // A. Savings Rate Score (Max 35)
  // Target: 30%+ savings rate gets full points
  let savingsScore = 0;
  if (savingsRate >= 30) savingsScore = 35;
  else if (savingsRate > 0) savingsScore = (savingsRate / 30) * 35;

  // B. Investment Rate Score (Max 25)
  // Target: 15%+ investment rate gets full points
  let investmentScore = 0;
  if (investmentRate >= 15) investmentScore = 25;
  else if (investmentRate > 0) investmentScore = (investmentRate / 15) * 25;

  // C. Emergency Fund Score (Max 20)
  // Target: 6 months of average expenses covered gets full points
  let emergencyScore = 0;
  if (emergencyFundMonths >= 6) emergencyScore = 20;
  else if (emergencyFundMonths > 0) emergencyScore = (emergencyFundMonths / 6) * 20;

  // D. Spending Discipline Score (Max 20)
  // Target: Discretionary expenses <= 20% of income. If > 60%, 0 points.
  let disciplineScore = 0;
  if (discretionaryRate <= 20) disciplineScore = 20;
  else if (discretionaryRate < 60) {
    disciplineScore = 20 - ((discretionaryRate - 20) / 40) * 20;
  }

  const rawScore = Math.round(savingsScore + investmentScore + emergencyScore + disciplineScore);
  const score = Math.max(10, Math.min(100, rawScore));

  // Determine explanation & suggestions
  let explanation = '';
  const suggestions = [];

  if (score >= 80) {
    explanation = 'Exceptional retirement readiness! Your high savings rate combined with healthy investments and low discretionary spending puts you on a fast track to financial independence.';
    suggestions.push('Optimize tax-saving investment instruments to maximize post-tax compound growth.');
    suggestions.push('Consider setting up dynamic investment targets for windfall incomes.');
  } else if (score >= 60) {
    explanation = 'Good progress, but room for optimization. Your savings rate is healthy, but you can achieve retirement security faster by converting more savings into active investments.';
    if (investmentRate < 8) {
      suggestions.push('Increase your investment rate by setting up automatic SIPs in low-cost index funds.');
    }
    if (emergencyFundMonths < 4) {
      suggestions.push('Build your liquid cash emergency fund to cover at least 3-6 months of expenses before expanding riskier assets.');
    }
    suggestions.push('Audit your recurring bills to find services you can negotiate or cancel.');
  } else {
    explanation = 'Retirement readiness requires attention. A combination of low savings rate, high discretionary spending, or lack of investments suggests vulnerability in the long term.';
    if (savingsRate < 10) {
      suggestions.push('Focus on saving at least 15% of your income by capping food delivery and luxury shopping.');
    }
    if (investmentsTotal === 0) {
      suggestions.push('Start investing with small amounts (even ₹1,000/month) to begin harness the power of compound interest.');
    }
    if (emergencyFundMonths < 2) {
      suggestions.push('Create a dedicated emergency bank account and automate savings to fund 3 months of basic living costs.');
    }
  }

  return {
    score,
    savingsRate: parseFloat(savingsRate.toFixed(1)),
    investmentRate: parseFloat(investmentRate.toFixed(1)),
    emergencyFundMonths,
    spendingDiscipline: Math.round(disciplineScore * 5), // 0-100 scale
    explanation,
    suggestions
  };
}

// @route   GET api/dashboard/stats
// @desc    Retrieve core KPI summaries
// @access  Private
router.get('/stats', auth, async (req, res) => {
  const userId = req.user.id;

  try {
    // 1. Get user income and creation date
    const userQuery = await db.query('SELECT income, created_at FROM users WHERE id = $1', [userId]);
    if (userQuery.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    const user = userQuery.rows[0];
    const income = parseFloat(user.income);

    // 2. Get current month range & calculate expenses
    const { start, end } = getCurrentMonthRange();
    const currentMonthExpensesQuery = await db.query(
      'SELECT amount, category, date FROM expenses WHERE user_id = $1 AND date >= $2 AND date <= $3',
      [userId, start, end]
    );
    const currentMonthExpenses = currentMonthExpensesQuery.rows.map(row => ({
      amount: parseFloat(row.amount),
      category: row.category,
      date: row.date
    }));

    const monthlyExpensesSum = currentMonthExpenses.reduce((sum, e) => sum + e.amount, 0);

    // 3. Fetch all expenses (for historic calculation of retirement score)
    const allExpensesQuery = await db.query(
      'SELECT amount, category, date FROM expenses WHERE user_id = $1',
      [userId]
    );
    const allExpenses = allExpensesQuery.rows.map(row => ({
      amount: parseFloat(row.amount),
      category: row.category,
      date: row.date
    }));

    // Calculate Savings Rate
    const savingsAmount = Math.max(0, income - monthlyExpensesSum);
    const savingsRate = income > 0 ? (savingsAmount / income) * 100 : 0;

    // Calculate Retirement Score
    const retirementScoreDetails = computeRetirementScore(income, allExpenses, user.created_at);

    // Save latest score in the database for reference
    await db.query(
      'INSERT INTO retirement_scores (user_id, score, savings_rate, investment_rate, emergency_fund_months, spending_discipline_score, explanation, suggestions) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
      [
        userId,
        retirementScoreDetails.score,
        retirementScoreDetails.savingsRate,
        retirementScoreDetails.investmentRate,
        retirementScoreDetails.emergencyFundMonths,
        retirementScoreDetails.spendingDiscipline,
        retirementScoreDetails.explanation,
        JSON.stringify(retirementScoreDetails.suggestions)
      ]
    );

    res.json({
      monthlyIncome: income,
      monthlyExpenses: monthlyExpensesSum,
      savingsRate: parseFloat(savingsRate.toFixed(1)),
      retirementScore: retirementScoreDetails.score,
      retirementDetails: retirementScoreDetails
    });
  } catch (err) {
    console.error('Fetch Dashboard Stats Error:', err.message);
    res.status(500).json({ message: 'Server error loading dashboard stats.' });
  }
});

// @route   GET api/dashboard/charts
// @desc    Retrieve datasets for dashboard charts
// @access  Private
router.get('/charts', auth, async (req, res) => {
  const userId = req.user.id;

  try {
    // 1. Get all expenses
    const expensesQuery = await db.query(
      'SELECT amount, category, date FROM expenses WHERE user_id = $1 ORDER BY date ASC',
      [userId]
    );
    const expenses = expensesQuery.rows.map(row => ({
      amount: parseFloat(row.amount),
      category: row.category,
      date: new Date(row.date)
    }));

    // 2. Get user income
    const userQuery = await db.query('SELECT income FROM users WHERE id = $1', [userId]);
    const income = userQuery.rows[0] ? parseFloat(userQuery.rows[0].income) : 0;

    // A. Category breakdown (Pie Chart data)
    const categoryMap = {};
    expenses.forEach(e => {
      categoryMap[e.category] = (categoryMap[e.category] || 0) + e.amount;
    });

    const categoryBreakdown = Object.keys(categoryMap).map(cat => ({
      name: cat,
      value: Math.round(categoryMap[cat])
    }));

    // B. Monthly Spending Trend (Line Chart data)
    // We group by Year-Month for the last 6 months
    const monthlySpendingMap = {};
    const now = new Date();
    
    // Initialize last 6 months with 0
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear().toString().substring(2)}`;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlySpendingMap[key] = { label, amount: 0 };
    }

    expenses.forEach(e => {
      const year = e.date.getFullYear();
      const month = String(e.date.getMonth() + 1).padStart(2, '0');
      const key = `${year}-${month}`;
      
      if (monthlySpendingMap[key]) {
        monthlySpendingMap[key].amount += e.amount;
      }
    });

    const monthlySpendingTrend = Object.keys(monthlySpendingMap).map(key => ({
      month: monthlySpendingMap[key].label,
      amount: Math.round(monthlySpendingMap[key].amount)
    }));

    // C. Savings Growth Projections (Area Chart data)
    // Project compounding savings at 10% expected return over 30 years
    const currentMonthExpenses = expenses.filter(e => {
      return e.date.getFullYear() === now.getFullYear() && e.date.getMonth() === now.getMonth();
    });
    const monthlyExpensesSum = currentMonthExpenses.reduce((sum, e) => sum + e.amount, 0);
    const monthlySavings = Math.max(0, income - monthlyExpensesSum);

    const savingsGrowthProjection = [];
    const rAnnual = 10; // Default conservative compound rate
    const rMonthly = (rAnnual / 100) / 12;

    for (let year = 1; year <= 30; year++) {
      const months = year * 12;
      let totalWealth = 0;
      if (monthlySavings > 0) {
        totalWealth = monthlySavings * ((Math.pow(1 + rMonthly, months) - 1) / rMonthly);
      }
      // Cumulative cash savings without interest (opportunity comparison)
      const cashSavings = monthlySavings * months;

      savingsGrowthProjection.push({
        year: `Yr ${year}`,
        wealth: Math.round(totalWealth),
        cash: Math.round(cashSavings)
      });
    }

    res.json({
      categoryBreakdown,
      monthlySpendingTrend,
      savingsGrowthProjection
    });
  } catch (err) {
    console.error('Fetch Dashboard Charts Error:', err.message);
    res.status(500).json({ message: 'Server error loading chart datasets.' });
  }
});

module.exports = router;
