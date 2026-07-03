const express = require('express');
const router = express.Router();
const db = require('../config/db');
const auth = require('../middleware/auth');

// Helper to format date relative to current time (Offset in years/months)
function getFutureDateString(yearsOffset, monthsOffset = 0) {
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const now = new Date();
  
  let targetMonth = now.getMonth() + monthsOffset;
  let targetYear = now.getFullYear() + yearsOffset;
  
  if (targetMonth > 11) {
    targetYear += Math.floor(targetMonth / 12);
    targetMonth = targetMonth % 12;
  }
  
  return `${MONTHS[targetMonth]} ${targetYear}`;
}

// Projection simulation calculations engine helper
function runProjectionMath(inputs) {
  const {
    age,
    retAge,
    income,
    expenses,
    savings,
    investments,
    salaryGrowth,
    returnRate,
    netWorth
  } = inputs;

  const N = Math.max(1, retAge - age);
  const inflationRate = 6.0; // standard 6% inflation

  // Splitting net worth: 70% in investments portfolio, 30% in cash liquid savings
  let portfolioValue = 0.7 * netWorth;
  let cashSavings = 0.3 * netWorth;

  const projection = [];
  
  // Wealth milestone trackers (Age cross targets)
  let ageCross10L = null;
  let ageCross25L = null;
  let ageCross50L = null;
  let ageCross1Cr = null;
  let ageCross5Cr = null;

  for (let year = 1; year <= N; year++) {
    const currentYearAge = age + year - 1;
    
    // Future growth variables
    const salaryGrowthFactor = Math.pow(1 + salaryGrowth / 100, year - 1);
    const inflationFactor = Math.pow(1 + inflationRate / 100, year - 1);

    const yearIncome = income * 12 * salaryGrowthFactor;
    const yearExpenses = expenses * 12 * inflationFactor;
    const yearSavings = savings * 12 * salaryGrowthFactor;
    const yearInvestments = investments * 12 * salaryGrowthFactor;

    // Compound Portfolio monthly
    const rMonthly = (returnRate / 100) / 12;
    const monthlyInvestAmt = (investments * salaryGrowthFactor);
    
    for (let m = 0; m < 12; m++) {
      portfolioValue = (portfolioValue + monthlyInvestAmt) * (1 + rMonthly);
    }

    // Accumulate basic cash savings
    cashSavings += yearSavings;
    const yearEndNetWorth = portfolioValue + cashSavings;

    // Check Milestones (First time net worth crosses targets)
    if (!ageCross10L && yearEndNetWorth >= 1000000) ageCross10L = currentYearAge + 1;
    if (!ageCross25L && yearEndNetWorth >= 2500000) ageCross25L = currentYearAge + 1;
    if (!ageCross50L && yearEndNetWorth >= 5000000) ageCross50L = currentYearAge + 1;
    if (!ageCross1Cr && yearEndNetWorth >= 10000000) ageCross1Cr = currentYearAge + 1;
    if (!ageCross5Cr && yearEndNetWorth >= 50000000) ageCross5Cr = currentYearAge + 1;

    projection.push({
      year,
      age: currentYearAge,
      salary: Math.round(yearIncome),
      expenses: Math.round(yearExpenses),
      savings: Math.round(yearSavings),
      portfolio: Math.round(portfolioValue),
      netWorth: Math.round(yearEndNetWorth)
    });
  }

  const retirementCorpus = projection[projection.length - 1].netWorth;

  // Resolve milestone date strings
  const milestoneDates = {
    cross10L: ageCross10L ? getFutureDateString(ageCross10L - age) : 'Projected > 40 Yrs',
    cross25L: ageCross25L ? getFutureDateString(ageCross25L - age) : 'Projected > 40 Yrs',
    cross50L: ageCross50L ? getFutureDateString(ageCross50L - age) : 'Projected > 40 Yrs',
    cross1Cr: ageCross1Cr ? getFutureDateString(ageCross1Cr - age) : 'Projected > 40 Yrs',
    cross5Cr: ageCross5Cr ? getFutureDateString(ageCross5Cr - age) : 'Projected > 40 Yrs'
  };

  return { projection, retirementCorpus, milestoneDates };
}

// Core Math processor of all indicators
function compileFutureIntelligence(inputs) {
  const {
    age,
    retAge,
    income,
    expenses,
    savings,
    investments,
    salaryGrowth,
    returnRate,
    netWorth
  } = inputs;

  const { projection, retirementCorpus, milestoneDates } = runProjectionMath(inputs);

  // 1. FIRE Number (25x current annual expenses)
  const annualExpenses = expenses * 12;
  const fireNumber = annualExpenses * 25;

  // Find Expected FIRE Age
  let fireAge = null;
  for (let i = 0; i < projection.length; i++) {
    if (projection[i].netWorth >= fireNumber) {
      fireAge = projection[i].age;
      break;
    }
  }
  
  if (!fireAge) {
    // If not reached by retirement age, check if savings are compounding upward
    if (savings + investments > 0 && returnRate > 0) {
      // Extrapolate up to 80 years old
      let portfolioVal = projection[projection.length - 1].portfolio;
      let cashVal = projection[projection.length - 1].savings * projection.length;
      let currentExtrapolatedNetWorth = portfolioVal + cashVal;
      
      for (let extYear = retAge + 1; extYear <= 80; extYear++) {
        const factor = Math.pow(1 + salaryGrowth / 100, extYear - age);
        portfolioVal = (portfolioVal + investments * 12 * factor) * (1 + returnRate/100);
        cashVal += savings * 12 * factor;
        currentExtrapolatedNetWorth = portfolioVal + cashVal;
        
        if (currentExtrapolatedNetWorth >= fireNumber) {
          fireAge = extYear;
          break;
        }
      }
    }
  }
  
  const expectedFireAge = fireAge || retAge + 15; // default fallback
  const yearsRemainingToFire = Math.max(0, expectedFireAge - age);
  const expectedFireDate = getFutureDateString(yearsRemainingToFire);

  // Aggressive FIRE Date (assumes expenses cut 20%, returns up 3%)
  const aggressiveAnnualExpenses = expenses * 0.8 * 12;
  const aggressiveFireNumber = aggressiveAnnualExpenses * 25;
  let aggFireAge = null;
  
  // Re-run projection math with Aggressive params
  const aggResult = runProjectionMath({
    ...inputs,
    expenses: expenses * 0.8,
    investments: investments + (expenses * 0.2), // redirect saved food/shop to investments
    returnRate: returnRate + 3.0
  });
  
  for (let i = 0; i < aggResult.projection.length; i++) {
    if (aggResult.projection[i].netWorth >= aggressiveFireNumber) {
      aggFireAge = aggResult.projection[i].age;
      break;
    }
  }
  const aggressiveFireAge = aggFireAge || Math.max(age + 2, expectedFireAge - 5);
  const aggressiveFireDate = getFutureDateString(Math.max(0, aggressiveFireAge - age));

  // Conservative FIRE Date (assumes returns down 2%, salary growth down 2%)
  const consResult = runProjectionMath({
    ...inputs,
    salaryGrowth: Math.max(0, salaryGrowth - 2.0),
    returnRate: Math.max(2.0, returnRate - 2.0)
  });
  let consFireAge = null;
  for (let i = 0; i < consResult.projection.length; i++) {
    if (consResult.projection[i].netWorth >= fireNumber) {
      consFireAge = consResult.projection[i].age;
      break;
    }
  }
  const conservativeFireAge = consFireAge || expectedFireAge + 5;
  const conservativeFireDate = getFutureDateString(Math.max(0, conservativeFireAge - age));

  // 2. Career Trajectory Paths (Expected vs Conservative vs Aggressive)
  const trajectoryPaths = [];
  for (let year = 1; year <= 10; year++) {
    trajectoryPaths.push({
      year,
      label: `Yr ${year}`,
      expected: Math.round(income * 12 * Math.pow(1 + salaryGrowth/100, year - 1)),
      conservative: Math.round(income * 12 * Math.pow(1 + (salaryGrowth * 0.6)/100, year - 1)),
      aggressive: Math.round(income * 12 * Math.pow(1 + (salaryGrowth * 1.4)/100, year - 1))
    });
  }

  // 3. Retirement Probability Score (0-100)
  // Weighted: savingsRate (25), investmentRate (25), target corpus safety (30), timeline buffer (20)
  const savingsRate = income > 0 ? (savings / income) * 100 : 0;
  const investmentRate = income > 0 ? (investments / income) * 100 : 0;

  let scoreSavings = Math.min(25, (savingsRate / 40) * 25);
  let scoreInvest = Math.min(25, (investmentRate / 20) * 25);
  
  // Corpus safety: is retirement corpus >= 25x of retirement year expenses?
  const retExpenses = expenses * 12 * Math.pow(1 + 0.06, retAge - age);
  const targetRetCorpus = retExpenses * 25;
  let scoreCorpus = Math.min(30, (retirementCorpus / Math.max(1, targetRetCorpus)) * 30);
  
  let scoreTimeline = Math.min(20, ((retAge - age) / 20) * 20);

  const probabilityScore = Math.max(10, Math.min(100, Math.round(scoreSavings + scoreInvest + scoreCorpus + scoreTimeline)));
  let probabilityLabel = 'Poor';
  if (probabilityScore >= 85) probabilityLabel = 'Excellent';
  else if (probabilityScore >= 65) probabilityLabel = 'Strong';
  else if (probabilityScore >= 40) probabilityLabel = 'Moderate';

  // 4. Future Risk Analysis
  // Inflation Risk
  const inflationRiskScore = returnRate <= 6 ? 90 : returnRate <= 10 ? 55 : 20;
  const inflationRiskRec = returnRate <= 6 
    ? 'High Inflation Vulnerability: Your returns are matching or trailing average inflation (6%). Shift cash allocations toward equity mutual funds or index stocks.'
    : 'Moderate Inflation Protection: Portfolio beats basic inflation benchmarks. Keep compounding.';

  // Low Savings Risk
  const savingsRiskScore = savingsRate < 10 ? 95 : savingsRate < 25 ? 50 : 15;
  const savingsRiskRec = savingsRate < 10
    ? 'Critical Low Savings Rate: Saving less than 10% of monthly income increases your retirement timeline. Cut discretionary spends (food/shopping) by 20%.'
    : 'Healthy Savings Rate: You maintain strong savings. Optimize by directing more cash to active investments.';

  // Overspending Risk
  const overspendingRatio = income > 0 ? (expenses / income) * 100 : 100;
  const overspendingRiskScore = overspendingRatio > 70 ? 85 : overspendingRatio > 50 ? 50 : 10;
  const overspendingRiskRec = overspendingRatio > 70
    ? 'Severe Overspending Pattern: Outflows take up over 70% of monthly income. Audit bills and cancel unused subscriptions immediately.'
    : 'Controlled Outflows: Spending levels are healthy. Set category limits to prevent lifestyle creep.';

  // Delayed Retirement Risk
  const delayRiskScore = expectedFireAge >= retAge ? 80 : 25;
  const delayRiskRec = expectedFireAge >= retAge
    ? 'Delayed Retirement Alert: Expected financial freedom age is at or after retirement age. Increase monthly investment rates by 10% to speed up timeline.'
    : 'Early Financial Freedom: On track to hit FIRE targets ahead of standard retirement age.';

  const risks = {
    inflation: { score: inflationRiskScore, label: inflationRiskScore > 70 ? 'High' : inflationRiskScore > 40 ? 'Medium' : 'Low', recommendation: inflationRiskRec },
    savings: { score: savingsRiskScore, label: savingsRiskScore > 70 ? 'High' : savingsRiskScore > 40 ? 'Medium' : 'Low', recommendation: savingsRiskRec },
    overspending: { score: overspendingRiskScore, label: overspendingRiskScore > 70 ? 'High' : overspendingRiskScore > 40 ? 'Medium' : 'Low', recommendation: overspendingRiskRec },
    delayedRetirement: { score: delayRiskScore, label: delayRiskScore > 70 ? 'High' : delayRiskScore > 40 ? 'Medium' : 'Low', recommendation: delayRiskRec }
  };

  // 5. Scenarios (Feature 4 Comparison Grid)
  // Scenario A: Current Behaviour
  const scenarioA = {
    name: 'Current Path',
    retirementCorpus,
    fireAge: expectedFireAge,
    yearsSaved: 0,
    recommendation: 'Maintain standard budget targets.'
  };

  // Scenario B: Reduce Food Spending by 20%
  // Assume food is 20% of expenses. Deduct 20% of food spent (4% of total expenses) and redirect to investments.
  const foodSaved = expenses * 0.04;
  const bResult = runProjectionMath({
    ...inputs,
    expenses: expenses - foodSaved,
    investments: investments + foodSaved
  });
  let bFireAge = null;
  for (let i = 0; i < bResult.projection.length; i++) {
    if (bResult.projection[i].netWorth >= fireNumber) {
      bFireAge = bResult.projection[i].age;
      break;
    }
  }
  const scenarioB = {
    name: 'Reduce Food -20%',
    retirementCorpus: bResult.retirementCorpus,
    fireAge: bFireAge || expectedFireAge,
    yearsSaved: Math.max(0, expectedFireAge - (bFireAge || expectedFireAge)),
    recommendation: `Saves ₹${Math.round(foodSaved)}/mo. Redirects to compound returns.`
  };

  // Scenario C: Reduce Shopping Spending by 25%
  // Assume shopping is 20% of expenses. Deduct 25% of shopping (5% of total expenses) and redirect to investments.
  const shopSaved = expenses * 0.05;
  const cResult = runProjectionMath({
    ...inputs,
    expenses: expenses - shopSaved,
    investments: investments + shopSaved
  });
  let cFireAge = null;
  for (let i = 0; i < cResult.projection.length; i++) {
    if (cResult.projection[i].netWorth >= fireNumber) {
      cFireAge = cResult.projection[i].age;
      break;
    }
  }
  const scenarioC = {
    name: 'Reduce Shop -25%',
    retirementCorpus: cResult.retirementCorpus,
    fireAge: cFireAge || expectedFireAge,
    yearsSaved: Math.max(0, expectedFireAge - (cFireAge || expectedFireAge)),
    recommendation: `Saves ₹${Math.round(shopSaved)}/mo by limiting non-essential luxury items.`
  };

  // Scenario D: Increase Investments by 10%
  // Transfer 10% of monthly savings to investments
  const transferAmt = savings * 0.1;
  const dResult = runProjectionMath({
    ...inputs,
    savings: Math.max(0, savings - transferAmt),
    investments: investments + transferAmt
  });
  let dFireAge = null;
  for (let i = 0; i < dResult.projection.length; i++) {
    if (dResult.projection[i].netWorth >= fireNumber) {
      dFireAge = dResult.projection[i].age;
      break;
    }
  }
  const scenarioD = {
    name: 'Increase Invest +10%',
    retirementCorpus: dResult.retirementCorpus,
    fireAge: dFireAge || expectedFireAge,
    yearsSaved: Math.max(0, expectedFireAge - (dFireAge || expectedFireAge)),
    recommendation: 'Shifts lazy cash savings into active compounding assets.'
  };

  // Scenario E: Aggressive Wealth Builder
  // Deduct 15% of expenses, increase active investments, return rate boost (+1.5% due to aggressive asset reallocation)
  const expenseCut = expenses * 0.15;
  const eResult = runProjectionMath({
    ...inputs,
    expenses: expenses - expenseCut,
    investments: investments + expenseCut + savings * 0.2,
    savings: Math.max(0, savings * 0.8),
    returnRate: returnRate + 1.5
  });
  let eFireAge = null;
  for (let i = 0; i < eResult.projection.length; i++) {
    if (eResult.projection[i].netWorth >= fireNumber) {
      eFireAge = eResult.projection[i].age;
      break;
    }
  }
  const scenarioE = {
    name: 'Aggressive Builder',
    retirementCorpus: eResult.retirementCorpus,
    fireAge: eFireAge || expectedFireAge,
    yearsSaved: Math.max(0, expectedFireAge - (eFireAge || expectedFireAge)),
    recommendation: 'Maximized savings, dynamic reallocations, and equity-heavy portfolio targets.'
  };

  const scenarios = [scenarioA, scenarioB, scenarioC, scenarioD, scenarioE];

  // 6. General Life Impact Insights (Feature 5)
  const generalInsights = [];
  const dailyFoodSavingsOpportunity = 150; // saving ₹150 daily on ordering
  const optCostDaily = dailyFoodSavingsOpportunity * 365 * 20;
  const optCostVal = Math.round(dailyFoodSavingsOpportunity * 30.5 * ((Math.pow(1 + (12/100)/12, 20*12) - 1) / ((12/100)/12)));
  generalInsights.push(
    `Reducing dining expenses by ₹${dailyFoodSavingsOpportunity}/day can generate ₹${(optCostVal / 100000).toFixed(0)} Lakhs over 20 years if invested at 12% expected return.`
  );
  
  const additionalSIP = 3000;
  const sipResult = Math.round(additionalSIP * ((Math.pow(1 + (returnRate/100)/12, 15*12) - 1) / ((returnRate/100)/12)));
  const yearsSavedSIP = Math.max(1, Math.round(yearsRemainingToFire * 0.2));
  generalInsights.push(
    `Investing an additional ₹${additionalSIP.toLocaleString('en-IN')}/month could advance your Financial Independence (FIRE) timeline by ${yearsSavedSIP} years.`
  );
  
  const missedWealth = Math.round(expenses * 0.1 * 12 * 20); // 10% wasteful spends over 20 years
  generalInsights.push(
    `Your current spending pattern may cost ₹${(missedWealth / 100000).toFixed(0)} Lakhs in missed wealth creation over the next 20 years due to lifestyle leakage.`
  );

  return {
    inputs,
    projection,
    retirementCorpus,
    milestoneDates,
    fireResults: {
      fireNumber: Math.round(fireNumber),
      expectedFireAge,
      expectedFireDate,
      aggressiveFireAge,
      aggressiveFireDate,
      conservativeFireAge,
      conservativeFireDate,
      yearsRemainingToFire
    },
    trajectoryPaths,
    probabilityDetails: {
      score: probabilityScore,
      label: probabilityLabel
    },
    risks,
    scenarios,
    insights: generalInsights
  };
}

// @route   POST api/future/run
// @desc    Simulate, record, and return future projections with MoM trend comparisons
// @access  Private
router.post('/run', auth, async (req, res) => {
  const userId = req.user.id;
  
  const {
    current_age,
    retirement_age,
    monthly_income,
    monthly_expenses,
    monthly_savings,
    monthly_investments,
    salary_growth,
    investment_return,
    current_net_worth
  } = req.body;

  // Validations
  const age = parseInt(current_age);
  const retAge = parseInt(retirement_age);
  const income = parseFloat(monthly_income);
  const expenses = parseFloat(monthly_expenses);
  const savings = parseFloat(monthly_savings);
  const investments = parseFloat(monthly_investments);
  const salaryGrowth = parseFloat(salary_growth);
  const returnRate = parseFloat(investment_return);
  const netWorth = parseFloat(current_net_worth);

  if (
    isNaN(age) || isNaN(retAge) || isNaN(income) || isNaN(expenses) ||
    isNaN(savings) || isNaN(investments) || isNaN(salaryGrowth) ||
    isNaN(returnRate) || isNaN(netWorth)
  ) {
    return res.status(400).json({ message: 'All parameters must be valid numeric values.' });
  }

  if (age >= retAge) {
    return res.status(400).json({ message: 'Retirement age must be greater than current age.' });
  }

  try {
    // 1. Calculate future planning statistics
    const outputs = compileFutureIntelligence({
      age,
      retAge,
      income,
      expenses,
      savings,
      investments,
      salaryGrowth,
      returnRate,
      netWorth
    });

    // 2. Query previous runs to compile MoM trends
    const previousRunsQuery = await db.query(
      'SELECT id, projection_data FROM future_projection_history WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
      [userId]
    );

    let trendMessage = 'Your initial financial future trajectory has been compiled successfully.';
    let corpusDifference = 0;

    if (previousRunsQuery.rows.length > 0) {
      const prevData = previousRunsQuery.rows[0].projection_data;
      const prevCorpus = parseFloat(prevData.retirementCorpus || 0);
      
      corpusDifference = outputs.retirementCorpus - prevCorpus;
      const differenceLakhs = Math.abs(corpusDifference) / 100000;
      
      if (corpusDifference > 0) {
        trendMessage = `Your projected retirement corpus improved by ₹${differenceLakhs.toFixed(1)} Lakhs since last month.`;
      } else if (corpusDifference < 0) {
        trendMessage = `Your projected retirement corpus decreased by ₹${differenceLakhs.toFixed(1)} Lakhs since last month due to input adjustments.`;
      } else {
        trendMessage = `Your projected retirement corpus is unchanged since last check (Corpus: ₹${(outputs.retirementCorpus / 10000000).toFixed(2)} Cr).`;
      }
    }

    // 3. Save run in the projection history table
    const dbSaveQuery = await db.query(
      'INSERT INTO future_projection_history (user_id, projection_data, fire_results, scenarios) VALUES ($1, $2, $3, $4) RETURNING *',
      [
        userId,
        JSON.stringify({ projection: outputs.projection, retirementCorpus: outputs.retirementCorpus, milestoneDates: outputs.milestoneDates, inputs: outputs.inputs, probabilityDetails: outputs.probabilityDetails, risks: outputs.risks, insights: outputs.insights, trajectoryPaths: outputs.trajectoryPaths }),
        JSON.stringify(outputs.fireResults),
        JSON.stringify(outputs.scenarios)
      ]
    );

    res.status(201).json({
      ...outputs,
      trend: {
        message: trendMessage,
        difference: corpusDifference
      }
    });
  } catch (err) {
    console.error('Run Projections Error:', err.message);
    res.status(500).json({ message: 'Server error processing projections.' });
  }
});

// @route   GET api/future/latest
// @desc    Fetch latest saved projection parameters and status
// @access  Private
router.get('/latest', auth, async (req, res) => {
  const userId = req.user.id;

  try {
    const latestQuery = await db.query(
      'SELECT id, projection_data, fire_results, scenarios, created_at FROM future_projection_history WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
      [userId]
    );

    if (latestQuery.rows.length === 0) {
      // Return empty status to indicate onboarding
      return res.json({ hasProjection: false });
    }

    const row = latestQuery.rows[0];
    const projData = typeof row.projection_data === 'string' ? JSON.parse(row.projection_data) : row.projection_data;
    const fireResults = typeof row.fire_results === 'string' ? JSON.parse(row.fire_results) : row.fire_results;
    const scenarios = typeof row.scenarios === 'string' ? JSON.parse(row.scenarios) : row.scenarios;

    // Fetch previous run to attach trend string
    const previousQuery = await db.query(
      'SELECT projection_data FROM future_projection_history WHERE user_id = $1 AND id != $2 ORDER BY created_at DESC LIMIT 1',
      [userId, row.id]
    );

    let trendMessage = 'Your initial financial future trajectory has been compiled successfully.';
    if (previousQuery.rows.length > 0) {
      const prevData = previousQuery.rows[0].projection_data;
      const prevCorpus = parseFloat(prevData.retirementCorpus || 0);
      const currCorpus = parseFloat(projData.retirementCorpus || 0);
      const diff = currCorpus - prevCorpus;
      if (diff > 0) {
        trendMessage = `Your projected retirement corpus improved by ₹${(diff / 100000).toFixed(1)} Lakhs since last month.`;
      } else if (diff < 0) {
        trendMessage = `Your projected retirement corpus decreased by ₹${(Math.abs(diff) / 100000).toFixed(1)} Lakhs since last month.`;
      } else {
        trendMessage = `Your projected retirement corpus is holding steady compared to previous runs.`;
      }
    }

    res.json({
      hasProjection: true,
      id: row.id,
      inputs: projData.inputs,
      projection: projData.projection,
      retirementCorpus: projData.retirementCorpus,
      milestoneDates: projData.milestoneDates,
      trajectoryPaths: projData.trajectoryPaths,
      fireResults,
      probabilityDetails: projData.probabilityDetails,
      risks: projData.risks,
      scenarios,
      insights: projData.insights,
      trend: {
        message: trendMessage
      },
      created_at: row.created_at
    });

  } catch (err) {
    console.error('Fetch Latest Projection Error:', err.message);
    res.status(500).json({ message: 'Server error loading latest projection details.' });
  }
});

// @route   GET api/future/projection
// @desc    On-the-fly projections calculation or latest parameters query
// @access  Private
router.get('/projection', auth, async (req, res) => {
  const userId = req.user.id;

  try {
    const latestQuery = await db.query(
      'SELECT projection_data FROM future_projection_history WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
      [userId]
    );

    if (latestQuery.rows.length === 0) {
      return res.status(404).json({ message: 'No projections record found. Run /run first.' });
    }

    const projData = typeof latestQuery.rows[0].projection_data === 'string' 
      ? JSON.parse(latestQuery.rows[0].projection_data) 
      : latestQuery.rows[0].projection_data;

    res.json({
      inputs: projData.inputs,
      projection: projData.projection,
      milestoneDates: projData.milestoneDates
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @route   GET api/future/fire
// @desc    Returns target FIRE numbers and timeline estimations
// @access  Private
router.get('/fire', auth, async (req, res) => {
  const userId = req.user.id;

  try {
    const latestQuery = await db.query(
      'SELECT fire_results, projection_data FROM future_projection_history WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
      [userId]
    );

    if (latestQuery.rows.length === 0) {
      return res.status(404).json({ message: 'No projections record found.' });
    }

    const fireResults = typeof latestQuery.rows[0].fire_results === 'string' 
      ? JSON.parse(latestQuery.rows[0].fire_results) 
      : latestQuery.rows[0].fire_results;

    res.json(fireResults);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @route   GET api/future/scenarios
// @desc    Returns budget variance scenarios comparison array
// @access  Private
router.get('/scenarios', auth, async (req, res) => {
  const userId = req.user.id;

  try {
    const latestQuery = await db.query(
      'SELECT scenarios FROM future_projection_history WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
      [userId]
    );

    if (latestQuery.rows.length === 0) {
      return res.status(404).json({ message: 'No projections record found.' });
    }

    const scenarios = typeof latestQuery.rows[0].scenarios === 'string' 
      ? JSON.parse(latestQuery.rows[0].scenarios) 
      : latestQuery.rows[0].scenarios;

    res.json(scenarios);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @route   GET api/future/insights
// @desc    Returns risk factors metrics and advice
// @access  Private
router.get('/insights', auth, async (req, res) => {
  const userId = req.user.id;

  try {
    const latestQuery = await db.query(
      'SELECT projection_data FROM future_projection_history WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
      [userId]
    );

    if (latestQuery.rows.length === 0) {
      return res.status(404).json({ message: 'No projections record found.' });
    }

    const projData = typeof latestQuery.rows[0].projection_data === 'string' 
      ? JSON.parse(latestQuery.rows[0].projection_data) 
      : latestQuery.rows[0].projection_data;

    res.json({
      risks: projData.risks,
      insights: projData.insights
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
