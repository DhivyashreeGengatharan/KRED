const express = require('express');
const router = express.Router();
const db = require('../config/db');
const auth = require('../middleware/auth');
const { OpenAI } = require('openai');

require('dotenv').config();

// Initialize OpenAI client if key is present
let openai = null;
if (process.env.OPENAI_API_KEY) {
  openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  console.log('OpenAI API client configured successfully.');
} else {
  console.log('No OpenAI API key found. KRED will run in Local/Mock AI Insights mode.');
}

// Helper: Calculate opportunity cost for reels/insights
function calculateOpportunityCost(dailyAmount, years = 20, rate = 12) {
  const daysInYear = 365.25;
  const monthlyAmount = (dailyAmount * daysInYear) / 12;
  const rMonthly = (rate / 100) / 12;
  const months = years * 12;
  
  if (rMonthly === 0) return monthlyAmount * months;
  const futureValue = monthlyAmount * ((Math.pow(1 + rMonthly, months) - 1) / rMonthly);
  return {
    spent: Math.round(dailyAmount * daysInYear * years),
    futureValue: Math.round(futureValue),
    opportunityCost: Math.round(futureValue - (dailyAmount * daysInYear * years))
  };
}

// @route   GET api/ai/insights
// @desc    Generate AI behavior analysis insights
// @access  Private
router.get('/insights', auth, async (req, res) => {
  const userId = req.user.id;

  try {
    // 1. Fetch user expenses
    const expensesQuery = await db.query(
      'SELECT amount, category, description, date FROM expenses WHERE user_id = $1 ORDER BY date DESC',
      [userId]
    );
    const expenses = expensesQuery.rows.map(row => ({
      amount: parseFloat(row.amount),
      category: row.category,
      description: row.description,
      date: new Date(row.date)
    }));

    // 2. Fetch user profile (for income reference)
    const userQuery = await db.query('SELECT income, name FROM users WHERE id = $1', [userId]);
    const userIncome = userQuery.rows[0] ? parseFloat(userQuery.rows[0].income) : 0;
    const userName = userQuery.rows[0] ? userQuery.rows[0].name : 'User';

    // If no expenses, return helpful empty state prompts
    if (expenses.length === 0) {
      return res.json([
        {
          id: 1,
          type: 'tip',
          category: 'General',
          title: 'Start Tracking to Unlock AI Insights',
          content: 'Add your daily expenses in the Expense Tracker. Our AI will analyze your spending habits and project your future wealth.',
          badge: 'Setup'
        },
        {
          id: 2,
          type: 'calculator',
          category: 'Investments',
          title: 'Opportunity Cost Power',
          content: 'Did you know? Saving just ₹100/day and investing it at 12% expected annual return could grow to over ₹8.2 Lakhs in 20 years.',
          badge: 'Insight'
        }
      ]);
    }

    // Attempt to generate using OpenAI if key is configured
    if (openai) {
      try {
        const response = await openai.chat.completions.create({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: 'You are KRED AI, an elite financial intelligence assistant. Analyze the user\'s transaction logs and profile to output actionable, highly specific insights. Return ONLY a JSON array of objects. Each object must have: id (number), type (e.g. "warning", "success", "tip"), category (string), title (string), content (string), and badge (string). Keep responses concise and focused on opportunity costs, spending discipline, and retirement impact. Do not output code block wrappers like ```json.'
            },
            {
              role: 'user',
              content: JSON.stringify({
                user: { name: userName, monthlyIncome: userIncome },
                expenses: expenses.slice(0, 50) // Send recent 50 transactions
              })
            }
          ],
          temperature: 0.7
        });

        const insightsText = response.choices[0].message.content.trim();
        // Parse and return OpenAI result
        const cleanedText = insightsText.replace(/^```json\s*/i, '').replace(/```$/, '');
        const parsedInsights = JSON.parse(cleanedText);
        return res.json(parsedInsights);
      } catch (aiErr) {
        console.error('OpenAI Error, falling back to local analysis engine:', aiErr.message);
      }
    }

    // Local / Fallback Rules Engine (Dynamic Mock AI)
    // We calculate actual metrics on user's logged data to give real insights!
    const insights = [];
    const totalSpent = expenses.reduce((acc, curr) => acc + curr.amount, 0);

    // Group by category
    const categoryTotals = {};
    expenses.forEach(e => {
      categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.amount;
    });

    // Check weekend vs weekday spending
    let weekendSpend = 0;
    let weekdaySpend = 0;
    let weekendDaysCount = 0;
    let weekdayDaysCount = 0;

    const daysTracked = new Set();
    expenses.forEach(e => {
      const dateStr = e.date.toISOString().split('T')[0];
      daysTracked.add(dateStr);
      const day = e.date.getDay();
      const isWeekend = (day === 0 || day === 6); // Sun or Sat
      if (isWeekend) {
        weekendSpend += e.amount;
      } else {
        weekdaySpend += e.amount;
      }
    });

    // Estimate categories
    const foodSpend = categoryTotals['Food'] || 0;
    const shoppingSpend = categoryTotals['Shopping'] || 0;
    const entertainmentSpend = categoryTotals['Entertainment'] || 0;
    const discretionarySpend = foodSpend + shoppingSpend + entertainmentSpend;

    // Insight 1: Weekend Spending Pattern
    if (weekendSpend > 0 && weekdaySpend > 0) {
      const weekendRatio = weekendSpend / (weekendSpend + weekdaySpend);
      if (weekendRatio > 0.4) {
        insights.push({
          id: 1,
          type: 'warning',
          category: 'Behavioral',
          title: 'Weekend Spending Surge',
          content: `You spend about ${Math.round(weekendRatio * 100)}% of your money on weekends. Consider setting a specific Saturday-Sunday entertainment cap.`,
          badge: 'Weekend Alert'
        });
      }
    }

    // Insight 2: Discretionary Spending & Opportunity Cost
    if (discretionarySpend > 0) {
      const discPercent = Math.round((discretionarySpend / (totalSpent || 1)) * 100);
      const dailyDiscAvg = discretionarySpend / Math.max(1, daysTracked.size);
      const optCost = calculateOpportunityCost(dailyDiscAvg, 20, 12);
      
      if (discPercent > 25) {
        insights.push({
          id: 2,
          type: 'warning',
          category: 'Opportunity Cost',
          title: 'Discretionary Wealth Drain',
          content: `Food, shopping, and entertainment account for ${discPercent}% of your spending. If you redirect just half of this (₹${Math.round(dailyDiscAvg / 2)}/day) into investments at 12% return, you could build ₹${(optCost.futureValue / 200000).toFixed(1)} Lakhs in 20 years.`,
          badge: 'Future Wealth'
        });
      } else {
        insights.push({
          id: 2,
          type: 'success',
          category: 'Discipline',
          title: 'Excellent Budget Discipline',
          content: `Your discretionary spending (food, shopping, fun) is only ${discPercent}% of total expenses. Maintaining this high savings focus speeds up your retirement.`,
          badge: 'Healthy Budget'
        });
      }
    }

    // Insight 3: Category specific warning (Food / Eating out)
    if (foodSpend > 0 && foodSpend / totalSpent > 0.25) {
      const foodDaily = foodSpend / Math.max(1, daysTracked.size);
      const opt = calculateOpportunityCost(foodDaily * 0.3, 15, 12); // Save 30% on food
      insights.push({
        id: 3,
        type: 'tip',
        category: 'Food Spending',
        title: 'Optimize Dining Out',
        content: `Dining and food delivery take up ${Math.round((foodSpend / totalSpent) * 100)}% of your expenses. Reducing food bills by 30% (saving ₹${Math.round(foodDaily * 0.3)}/day) could yield ₹${(opt.futureValue / 100000).toFixed(1)} Lakhs if invested over 15 years.`,
        badge: 'Meal Prep'
      });
    }

    // Insight 4: General investment reminder or health check
    const investSpend = categoryTotals['Investments'] || 0;
    if (investSpend === 0) {
      insights.push({
        id: 4,
        type: 'warning',
        category: 'Investments',
        title: 'Zero Investment Activities',
        content: 'You have not categorized any expenses under Investments this month. Start regular mutual fund or index stock investments to compound your long-term wealth.',
        badge: 'Wealth Building'
      });
    } else {
      const investPercent = Math.round((investSpend / (userIncome || 1)) * 100);
      insights.push({
        id: 4,
        type: 'success',
        category: 'Investments',
        title: 'Active Compounding Active',
        content: `You invested ${investPercent}% of your income. Compounding is working in your favor. Continue this discipline.`,
        badge: 'Compound Focus'
      });
    }

    // Ensure we return at least 2 insights
    res.json(insights.slice(0, 4));
  } catch (err) {
    console.error('Insights Engine Error:', err.message);
    res.status(500).json({ message: 'Server error generating AI insights.' });
  }
});

// @route   GET api/ai/reels
// @desc    Get swipeable KRED Reels (AI-Powered brief cards)
// @access  Private
router.get('/reels', auth, async (req, res) => {
  const userId = req.user.id;

  try {
    // Fetch expenses to create real insights
    const expensesQuery = await db.query(
      'SELECT amount, category, description, date FROM expenses WHERE user_id = $1 ORDER BY date DESC',
      [userId]
    );
    const expenses = expensesQuery.rows.map(row => ({
      amount: parseFloat(row.amount),
      category: row.category,
      date: new Date(row.date)
    }));

    const totalSpent = expenses.reduce((acc, curr) => acc + curr.amount, 0);

    // Group by category
    const categoryTotals = {};
    expenses.forEach(e => {
      categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.amount;
    });

    const foodSpend = categoryTotals['Food'] || 0;
    const shoppingSpend = categoryTotals['Shopping'] || 0;
    const billsSpend = categoryTotals['Bills'] || 0;
    const entertainmentSpend = categoryTotals['Entertainment'] || 0;
    const transportSpend = categoryTotals['Transport'] || 0;

    // Define mock baseline reels if no transactions
    if (expenses.length === 0) {
      return res.json([
        {
          id: 'reel_1',
          title: 'The Coffee Opportunity',
          metric: '₹150 / day',
          description: 'A daily ₹150 specialty coffee costs ₹54,750 a year.',
          opportunityCost: 'Could become ₹12.3 Lakhs if invested at 12% return for 20 years instead.',
          suggestion: 'Brew at home 3 days a week to start saving.',
          bgColor: 'from-amber-600 to-amber-900'
        },
        {
          id: 'reel_2',
          title: 'Subscription Creep',
          metric: '₹2,500 / month',
          description: 'Unused software or streaming subscriptions add up quickly.',
          opportunityCost: 'Could become ₹2.5 Lakhs in 5 years if invested in an index fund.',
          suggestion: 'Audit your bank statement and cancel 2 unused subscriptions.',
          bgColor: 'from-blue-600 to-indigo-900'
        },
        {
          id: 'reel_3',
          title: 'Start Compounding Early',
          metric: 'Age 25 vs 35',
          description: 'Investing ₹5,000/month starting at age 25 leads to over ₹3.5 Crore by age 60.',
          opportunityCost: 'Starting at age 35 yields only ₹1.1 Crore. A 10-year delay costs you ₹2.4 Crore!',
          suggestion: 'Set up an automated monthly SIP transfer today.',
          bgColor: 'from-emerald-600 to-emerald-950'
        }
      ]);
    }

    // Dynamic Reels based on user spending
    const userReels = [];

    // Reel 1: Food spend opportunity cost
    if (foodSpend > 0) {
      const foodDaily = Math.round(foodSpend / 30);
      const opt = calculateOpportunityCost(foodDaily * 0.5, 20, 12); // Reduce 50%
      userReels.push({
        id: 'reel_user_food',
        title: 'Dining Optimization',
        metric: `₹${Math.round(foodSpend)} this month`,
        description: `You spend about ₹${foodDaily} daily on food and dining delivery.`,
        opportunityCost: `Reducing this by half and investing it could accumulate ₹${(opt.futureValue / 100000).toFixed(1)} Lakhs in 20 years (at 12% yield).`,
        suggestion: 'Prepare meals at home on weekdays and order out only on weekends.',
        bgColor: 'from-amber-600 to-yellow-800'
      });
    }

    // Reel 2: Shopping / Entertainment opportunity cost
    const funSpend = shoppingSpend + entertainmentSpend;
    if (funSpend > 0) {
      const funDaily = Math.round(funSpend / 30);
      const opt = calculateOpportunityCost(funDaily, 15, 12);
      userReels.push({
        id: 'reel_user_shopping',
        title: 'Impulse Cost Projection',
        metric: `₹${Math.round(funSpend)}/mo`,
        description: `Your shopping and entertainment spending averages ₹${funDaily} per day.`,
        opportunityCost: `Investing this monthly spending instead would build ₹${(opt.futureValue / 100000).toFixed(1)} Lakhs in 15 years.`,
        suggestion: 'Wait 48 hours before purchasing non-essential items to check if you still want them.',
        bgColor: 'from-purple-600 to-purple-950'
      });
    }

    // Reel 3: Investment discipline
    const investSpend = categoryTotals['Investments'] || 0;
    if (investSpend > 0) {
      const opt = calculateOpportunityCost(investSpend / 30, 25, 12);
      userReels.push({
        id: 'reel_user_invest',
        title: 'Your Investments at 25 Years',
        metric: `₹${Math.round(investSpend)}/mo`,
        description: `Your investment amount of ₹${Math.round(investSpend)} per month is active.`,
        opportunityCost: `At 12% compounding return, this monthly sum will grow to ₹${(opt.futureValue / 100000).toFixed(1)} Lakhs in 25 years.`,
        suggestion: 'Increase your monthly investment by 10% each year to supercharge compounding.',
        bgColor: 'from-emerald-600 to-emerald-950'
      });
    } else {
      userReels.push({
        id: 'reel_user_no_invest',
        title: 'Uninvested Savings Loss',
        metric: '₹0 Saved & Invested',
        description: 'Keeping all money in a basic savings account loses value due to inflation.',
        opportunityCost: 'Investing ₹5,000/mo instead at 12% yields ₹50 Lakhs in 20 years.',
        suggestion: 'Open a demat account or register for mutual funds to beat inflation.',
        bgColor: 'from-red-700 to-amber-900'
      });
    }

    // Reel 4: General Fixed Cost (Bills)
    if (billsSpend > 0) {
      userReels.push({
        id: 'reel_user_bills',
        title: 'Fixed Subscription Audit',
        metric: `₹${Math.round(billsSpend)} Bills`,
        description: 'Fixed monthly bills and utility statements represent recurring financial commitments.',
        opportunityCost: 'Every ₹1,000 shaved off recurring bills monthly becomes ₹10 Lakhs in 25 years (at 12% return).',
        suggestion: 'Cancel subscriptions you haven\'t used this week and review insurance policies for cheaper quotes.',
        bgColor: 'from-blue-600 to-indigo-950'
      });
    }

    res.json(userReels.slice(0, 3));
  } catch (err) {
    console.error('KRED Reels Engine Error:', err.message);
    res.status(500).json({ message: 'Server error generating KRED Reels.' });
  }
});

module.exports = router;
