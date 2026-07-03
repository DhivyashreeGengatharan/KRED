const express = require('express');
const router = express.Router();
const db = require('../config/db');
const auth = require('../middleware/auth');

// @route   POST api/calculator/opportunity-cost
// @desc    Calculate opportunity cost of daily expenses
// @access  Public
router.post('/opportunity-cost', (req, res) => {
  const { dailyAmount, years, expectedReturn } = req.body;

  // Validation
  const pDaily = parseFloat(dailyAmount);
  const nYears = parseInt(years);
  const rAnnual = parseFloat(expectedReturn);

  if (isNaN(pDaily) || pDaily <= 0) {
    return res.status(400).json({ message: 'Daily amount must be a positive number' });
  }
  if (isNaN(nYears) || nYears <= 0 || nYears > 50) {
    return res.status(400).json({ message: 'Years must be a positive integer between 1 and 50' });
  }
  if (isNaN(rAnnual) || rAnnual < 0 || rAnnual > 100) {
    return res.status(400).json({ message: 'Expected return must be a percentage between 0 and 100' });
  }

  const daysInYear = 365.25;
  const monthlyAmount = (pDaily * daysInYear) / 12;
  const rMonthly = (rAnnual / 100) / 12;
  const totalMonths = nYears * 12;

  // Calculate year by year breakdown
  const yearlyBreakdown = [];
  let totalSpent = 0;
  let futureValue = 0;

  for (let year = 1; year <= nYears; year++) {
    const months = year * 12;
    const spent = pDaily * daysInYear * year;
    
    let fv = 0;
    if (rMonthly === 0) {
      fv = monthlyAmount * months;
    } else {
      // Ordinary Annuity compounding monthly: PMT * [((1+r)^n - 1) / r]
      fv = monthlyAmount * ((Math.pow(1 + rMonthly, months) - 1) / rMonthly);
    }

    yearlyBreakdown.push({
      year,
      cumulativeSpent: Math.round(spent),
      cumulativeValue: Math.round(fv),
      opportunityCost: Math.round(fv - spent)
    });

    if (year === nYears) {
      totalSpent = spent;
      futureValue = fv;
    }
  }

  res.json({
    dailyAmount: pDaily,
    years: nYears,
    expectedReturn: rAnnual,
    totalSpent: Math.round(totalSpent),
    futureValue: Math.round(futureValue),
    opportunityCost: Math.round(futureValue - totalSpent),
    yearlyBreakdown
  });
});

// @route   POST api/calculator/simulator
// @desc    Micro Life Simulator - compares current spending path vs optimized path
// @access  Public (Uses optional req.user if authenticated to fetch user income)
router.post('/simulator', async (req, res) => {
  const { currentSpending, increasedSavings, returnRate, income } = req.body;

  // Validations
  const monthlySpending = parseFloat(currentSpending);
  const extraSavings = parseFloat(increasedSavings);
  const rAnnual = parseFloat(returnRate);
  
  if (isNaN(monthlySpending) || monthlySpending < 0) {
    return res.status(400).json({ message: 'Current monthly spending must be a positive number' });
  }
  if (isNaN(extraSavings) || extraSavings < 0) {
    return res.status(400).json({ message: 'Increased savings must be a positive number' });
  }
  if (isNaN(rAnnual) || rAnnual < 0 || rAnnual > 100) {
    return res.status(400).json({ message: 'Expected annual return must be a percentage between 0 and 100' });
  }

  // Base monthly income used for savings rates. Default to a standard baseline if not provided.
  let monthlyIncome = parseFloat(income);
  if (isNaN(monthlyIncome) || monthlyIncome <= 0) {
    monthlyIncome = Math.max(monthlySpending * 1.5, 50000); // Sensible default based on spending
  }

  // Current Monthly Savings = Income - Spending (capped at minimum 0)
  const currentMonthlySavings = Math.max(0, monthlyIncome - monthlySpending);
  
  // Optimized Monthly Savings = Current Monthly Savings + Extra savings
  const optimizedMonthlySavings = currentMonthlySavings + extraSavings;

  const rMonthly = (rAnnual / 100) / 12;
  const years = 30;
  const yearlyBreakdown = [];

  const getFutureValue = (pmt, months, rate) => {
    if (pmt <= 0) return 0;
    if (rate === 0) return pmt * months;
    return pmt * ((Math.pow(1 + rate, months) - 1) / rate);
  };

  for (let year = 1; year <= years; year++) {
    const months = year * 12;
    const currentWealth = getFutureValue(currentMonthlySavings, months, rMonthly);
    const optimizedWealth = getFutureValue(optimizedMonthlySavings, months, rMonthly);

    yearlyBreakdown.push({
      year,
      currentPathWealth: Math.round(currentWealth),
      optimizedPathWealth: Math.round(optimizedWealth),
      difference: Math.round(optimizedWealth - currentWealth)
    });
  }

  res.json({
    monthlyIncome: Math.round(monthlyIncome),
    currentSpending: Math.round(monthlySpending),
    currentMonthlySavings: Math.round(currentMonthlySavings),
    optimizedMonthlySavings: Math.round(optimizedMonthlySavings),
    expectedReturn: rAnnual,
    wealth10Year: {
      current: Math.round(getFutureValue(currentMonthlySavings, 10 * 12, rMonthly)),
      optimized: Math.round(getFutureValue(optimizedMonthlySavings, 10 * 12, rMonthly))
    },
    wealth20Year: {
      current: Math.round(getFutureValue(currentMonthlySavings, 20 * 12, rMonthly)),
      optimized: Math.round(getFutureValue(optimizedMonthlySavings, 20 * 12, rMonthly))
    },
    wealth30Year: {
      current: Math.round(getFutureValue(currentMonthlySavings, 30 * 12, rMonthly)),
      optimized: Math.round(getFutureValue(optimizedMonthlySavings, 30 * 12, rMonthly))
    },
    yearlyBreakdown
  });
});

module.exports = router;
