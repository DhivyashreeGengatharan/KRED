const express = require('express');
const router = express.Router();
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const db = require('../config/db');
const auth = require('../middleware/auth');

// Helper to run python prediction process
function runPredictCluster(features) {
  return new Promise((resolve, reject) => {
    const scriptPath = path.join(__dirname, '..', 'ml', 'predict_cluster.py');
    
    // Command string invoking python alias 'py'
    const cmd = `py "${scriptPath}" ` +
      `--income ${features.income} ` +
      `--expenses ${features.expenses} ` +
      `--savings_rate ${features.savings_rate} ` +
      `--investment_rate ${features.investment_rate} ` +
      `--food_percent ${features.food_percent} ` +
      `--shopping_percent ${features.shopping_percent} ` +
      `--entertainment_percent ${features.entertainment_percent} ` +
      `--emergency_fund_ratio ${features.emergency_fund_ratio}`;

    exec(cmd, (error, stdout, stderr) => {
      if (error) {
        console.error('ML Python Exec Error:', error.message, stderr);
        return reject(new Error('Failed to compute ML behavior clustering.'));
      }
      try {
        const result = JSON.parse(stdout.trim());
        if (result.error) {
          return reject(new Error(result.error));
        }
        resolve(result);
      } catch (parseErr) {
        console.error('ML Parser Error. Raw stdout:', stdout);
        reject(new Error('Failed to parse ML behavior segmentation results.'));
      }
    });
  });
}

// @route   POST api/ml/segment-user
// @desc    Predict user segment manually based on inputs
// @access  Public
router.post('/segment-user', async (req, res) => {
  const { 
    income, 
    expenses, 
    savings_rate, 
    investment_rate, 
    food_percent, 
    shopping_percent, 
    entertainment_percent, 
    emergency_fund_ratio 
  } = req.body;

  // Validate parameters
  if (
    income === undefined || expenses === undefined || 
    savings_rate === undefined || investment_rate === undefined ||
    food_percent === undefined || shopping_percent === undefined || 
    entertainment_percent === undefined || emergency_fund_ratio === undefined
  ) {
    return res.status(400).json({ message: 'All 8 user financial features are required.' });
  }

  try {
    const prediction = await runPredictCluster({
      income: parseFloat(income),
      expenses: parseFloat(expenses),
      savings_rate: parseFloat(savings_rate),
      investment_rate: parseFloat(investment_rate),
      food_percent: parseFloat(food_percent),
      shopping_percent: parseFloat(shopping_percent),
      entertainment_percent: parseFloat(entertainment_percent),
      emergency_fund_ratio: parseFloat(emergency_fund_ratio)
    });

    res.json(prediction);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @route   GET api/ml/my-segment
// @desc    Aggregates logged-in user data and resolves predicted cluster along with charts datasets
// @access  Private
router.get('/my-segment', auth, async (req, res) => {
  const userId = req.user.id;

  try {
    // 1. Fetch user income
    const userQuery = await db.query('SELECT income, created_at FROM users WHERE id = $1', [userId]);
    if (userQuery.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    const user = userQuery.rows[0];
    const income = parseFloat(user.income) || 50000.00; // default baseline fallback

    // 2. Fetch all expenses
    const expensesQuery = await db.query('SELECT amount, category, date FROM expenses WHERE user_id = $1', [userId]);
    const expenses = expensesQuery.rows.map(row => ({
      amount: parseFloat(row.amount),
      category: row.category,
      date: row.date
    }));

    // 3. Compute dynamic user features
    // Monthly expenses (filter current month)
    const now = new Date();
    const currentMonthExpenses = expenses.filter(e => {
      const d = new Date(e.date);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });
    const monthlyExpensesTotal = currentMonthExpenses.reduce((sum, e) => sum + e.amount, 0) || 20000.00; // default baseline fallback

    // Savings Rate
    const savingsAmount = Math.max(0, income - monthlyExpensesTotal);
    const savingsRate = Math.min(100, Math.max(-50, (savingsAmount / income) * 100));

    // Investment Rate
    const investmentsTotal = currentMonthExpenses
      .filter(e => e.category === 'Investments')
      .reduce((sum, e) => sum + e.amount, 0);
    const investmentRate = Math.min(100, (investmentsTotal / income) * 100);

    // Food, Shopping, Entertainment, Others percentages
    const foodTotal = currentMonthExpenses.filter(e => e.category === 'Food').reduce((sum, e) => sum + e.amount, 0);
    const shoppingTotal = currentMonthExpenses.filter(e => e.category === 'Shopping').reduce((sum, e) => sum + e.amount, 0);
    const entertainmentTotal = currentMonthExpenses.filter(e => e.category === 'Entertainment').reduce((sum, e) => sum + e.amount, 0);

    const foodPercent = monthlyExpensesTotal > 0 ? (foodTotal / monthlyExpensesTotal) * 100 : 0;
    const shoppingPercent = monthlyExpensesTotal > 0 ? (shoppingTotal / monthlyExpensesTotal) * 100 : 0;
    const entertainmentPercent = monthlyExpensesTotal > 0 ? (entertainmentTotal / monthlyExpensesTotal) * 100 : 0;

    // Emergency Fund status
    const totalHistoricExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
    const uniqueMonths = new Set(expenses.map(e => {
      const d = new Date(e.date);
      return `${d.getFullYear()}-${d.getMonth()}`;
    }));
    const monthsCount = Math.max(1, uniqueMonths.size);
    const avgMonthlyExpense = totalHistoricExpenses / monthsCount || 30000;

    let emergencyFundRatio = 0;
    if (savingsRate > 0) {
      emergencyFundRatio = (savingsAmount * monthsCount) / avgMonthlyExpense;
      emergencyFundRatio = Math.min(12, parseFloat(emergencyFundRatio.toFixed(1)));
    }

    const computedFeatures = {
      income: Math.round(income),
      expenses: Math.round(monthlyExpensesTotal),
      savings_rate: Math.round(savingsRate),
      investment_rate: Math.round(investmentRate),
      food_percent: Math.round(foodPercent),
      shopping_percent: Math.round(shoppingPercent),
      entertainment_percent: Math.round(entertainmentPercent),
      emergency_fund_ratio: parseFloat(emergencyFundRatio.toFixed(1))
    };

    // 4. Call predictor
    const prediction = await runPredictCluster(computedFeatures);

    // 5. Load metadata and training points for Recharts plotting
    const mlDir = path.join(__dirname, '..', 'ml');
    const metadataPath = path.join(mlDir, 'cluster_metadata.json');
    const datasetPath = path.join(mlDir, 'dataset.csv');

    let distribution = [];
    let scatterData = [];

    if (fs.existsSync(metadataPath) && fs.existsSync(datasetPath)) {
      const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
      const datasetText = fs.readFileSync(datasetPath, 'utf8');
      const lines = datasetText.split(/\r?\n/);
      
      // Parse header indices
      const headers = lines[0].split(',');
      const saveIdx = headers.indexOf('savings_rate');
      const investIdx = headers.indexOf('investment_rate');

      // Initialize cluster counts for distribution bar chart
      const counts = {};
      Object.values(metadata).forEach(m => {
        counts[m.name] = 0;
      });

      // Sample dataset records (limit to 60 items for clean scatter rendering)
      const dataPoints = [];
      const stepSize = Math.max(1, Math.floor((lines.length - 1) / 60));

      for (let i = 1; i < lines.length; i += stepSize) {
        if (!lines[i]) continue;
        const vals = lines[i].split(',');
        if (vals.length < headers.length) continue;

        const xVal = parseFloat(vals[saveIdx]) || 0;
        const yVal = parseFloat(vals[investIdx]) || 0;
        
        dataPoints.push({ x: xVal, y: yVal });
      }

      // Read cluster assignments for sampled points using metadata centroids
      // To simulate other users, we can find their closest centroid in scaled space (or simplified distance in 2D space)
      const sampledScatterPoints = dataPoints.map(p => {
        let closestCluster = 'Other';
        let minDist = Infinity;
        
        Object.values(metadata).forEach(m => {
          const cx = m.centroid.savings_rate;
          const cy = m.centroid.investment_rate;
          const dist = Math.pow(p.x - cx, 2) + Math.pow(p.y - cy, 2);
          if (dist < minDist) {
            minDist = dist;
            closestCluster = m.name;
          }
        });
        
        counts[closestCluster] += 1;
        
        return {
          x: Math.round(p.x),
          y: Math.round(p.y),
          cluster: closestCluster
        };
      });

      // Map cluster counts to distribution array
      distribution = Object.entries(counts).map(([name, count]) => ({
        name,
        users: count
      }));

      // Add user point
      scatterData = sampledScatterPoints;
    }

    res.json({
      user_segment: prediction,
      user_features: computedFeatures,
      cluster_distribution: distribution,
      scatter_data: scatterData
    });

  } catch (err) {
    console.error('My Segment aggregation/prediction error:', err.message);
    res.status(500).json({ message: err.message || 'Error executing machine learning behavior clustering.' });
  }
});

module.exports = router;
