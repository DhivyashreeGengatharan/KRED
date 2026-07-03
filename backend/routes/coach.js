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
  console.log('Coach OpenAI client configured successfully.');
} else {
  console.log('No OpenAI API key found for Coach. KRED Coach will run in local rule-based fallback mode.');
}

// Gathers personalized context for the user
async function getUserCoachContext(userId) {
  const now = new Date();
  const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split('T')[0];
  const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().split('T')[0];

  // 1. Fetch user info
  const userQuery = await db.query('SELECT name, income, created_at FROM users WHERE id = $1', [userId]);
  const user = userQuery.rows[0] || { name: 'User', income: 50000 };
  const income = parseFloat(user.income) || 50000;

  // 2. Fetch expenses
  const currentMonthExpensesQuery = await db.query(
    'SELECT amount, category, description, date FROM expenses WHERE user_id = $1 AND date >= $2',
    [userId, currentMonthStart]
  );
  const currentMonthExpenses = currentMonthExpensesQuery.rows.map(r => ({
    amount: parseFloat(r.amount),
    category: r.category,
    description: r.description,
    date: r.date
  }));

  const lastMonthExpensesQuery = await db.query(
    'SELECT amount, category, date FROM expenses WHERE user_id = $1 AND date >= $2 AND date <= $3',
    [userId, lastMonthStart, lastMonthEnd]
  );
  const lastMonthExpenses = lastMonthExpensesQuery.rows.map(r => ({
    amount: parseFloat(r.amount),
    category: r.category,
    date: r.date
  }));

  // Group current month spending
  const currentSpent = currentMonthExpenses.reduce((sum, e) => sum + e.amount, 0);
  const lastSpent = lastMonthExpenses.reduce((sum, e) => sum + e.amount, 0);

  const categories = {};
  currentMonthExpenses.forEach(e => {
    categories[e.category] = (categories[e.category] || 0) + e.amount;
  });

  const lastMonthCategories = {};
  lastMonthExpenses.forEach(e => {
    lastMonthCategories[e.category] = (lastMonthCategories[e.category] || 0) + e.amount;
  });

  // Discretionary spends (Food, Shopping, Entertainment, Other)
  const discretionarySpent = (categories['Food'] || 0) + (categories['Shopping'] || 0) + (categories['Entertainment'] || 0) + (categories['Other'] || 0);

  // 3. Fetch budget status
  const budgetsQuery = await db.query('SELECT category, monthly_limit FROM budget_limits WHERE user_id = $1', [userId]);
  const budgets = budgetsQuery.rows.map(b => ({
    category: b.category,
    limit: parseFloat(b.monthly_limit)
  }));

  // 4. Fetch latest retirement score
  const retirementScoreQuery = await db.query(
    'SELECT score, explanation, suggestions, savings_rate, investment_rate FROM retirement_scores WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
    [userId]
  );
  const retirementScore = retirementScoreQuery.rows[0] || null;

  // 5. Fetch latest future projection run
  const projectionQuery = await db.query(
    'SELECT projection_data, fire_results, created_at FROM future_projection_history WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
    [userId]
  );
  const projection = projectionQuery.rows[0] ? {
    projection_data: typeof projectionQuery.rows[0].projection_data === 'string' ? JSON.parse(projectionQuery.rows[0].projection_data) : projectionQuery.rows[0].projection_data,
    fire_results: typeof projectionQuery.rows[0].fire_results === 'string' ? JSON.parse(projectionQuery.rows[0].fire_results) : projectionQuery.rows[0].fire_results,
    created_at: projectionQuery.rows[0].created_at
  } : null;

  // 6. Fetch previous runs for MoM changes (to see if projection corpus changed)
  const prevProjectionQuery = await db.query(
    'SELECT projection_data FROM future_projection_history WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1 OFFSET 1',
    [userId]
  );
  const prevProjection = prevProjectionQuery.rows[0] ? {
    projection_data: typeof prevProjectionQuery.rows[0].projection_data === 'string' ? JSON.parse(prevProjectionQuery.rows[0].projection_data) : prevProjectionQuery.rows[0].projection_data
  } : null;

  // 7. Get completed actions & memory triggers
  const completedTasksQuery = await db.query(
    'SELECT description, category, completed_at FROM coach_tasks WHERE user_id = $1 AND status = $2 ORDER BY completed_at DESC',
    [userId, 'completed']
  );
  const completedTasks = completedTasksQuery.rows.map(t => ({
    description: t.description,
    category: t.category,
    completed_at: t.completed_at
  }));

  // Mock personality cluster default if not set
  let cluster = 'Balanced Planner';
  try {
    // Try checking if ML segment can be loaded locally or default to Balanced Planner
    const mlQuery = await db.query('SELECT score FROM retirement_scores WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1', [userId]);
    if (mlQuery.rows.length > 0) {
      const score = mlQuery.rows[0].score;
      if (score >= 80) cluster = 'Wealth Builder';
      else if (score < 40) cluster = 'Impulsive Spender';
    }
  } catch (err) {
    // Fail silently
  }

  return {
    user,
    income,
    currentMonthExpenses,
    lastMonthExpenses,
    currentSpent,
    lastSpent,
    categories,
    lastMonthCategories,
    discretionarySpent,
    budgets,
    retirementScore,
    projection,
    prevProjection,
    completedTasks,
    cluster
  };
}

// Local Fallback Heuristics Engine
function generateFallbackAIResponse(prompt, context) {
  const cleanedPrompt = prompt.toLowerCase();
  const {
    user,
    income,
    currentSpent,
    categories,
    lastMonthCategories,
    discretionarySpent,
    budgets,
    retirementScore,
    projection,
    completedTasks,
    cluster
  } = context;

  const foodSpent = categories['Food'] || 0;
  const shopSpent = categories['Shopping'] || 0;
  const entSpent = categories['Entertainment'] || 0;
  const currentSavingsRate = income > 0 ? Math.round(((income - currentSpent) / income) * 100) : 0;

  // Build completed task context memory string
  let memoryStr = '';
  if (completedTasks.length > 0) {
    const lastTask = completedTasks[0];
    memoryStr = `\n\n*(Coach Memory: I see you completed the action "${lastTask.description}" recently! This is a great step toward optimizing your discretionary leaks.)*`;
  }

  // 1. Prompt: How can I save more money / save more
  if (cleanedPrompt.includes('save more') || cleanedPrompt.includes('save money')) {
    return `### KRED AI Financial Coaching: Savings Strategy

Hi **${user.name}**, here is a personalized roadmap to boost your savings rate based on your actual income of **₹${income.toLocaleString('en-IN')}/month**:

1. **Discretionary Spending Leaks**:
   - You spent **₹${foodSpent.toLocaleString('en-IN')}** on Food, **₹${shopSpent.toLocaleString('en-IN')}** on Shopping, and **₹${entSpent.toLocaleString('en-IN')}** on Entertainment this month.
   - Reducing these discretionary categories by just **15%** will redirect **₹${Math.round(discretionarySpent * 0.15).toLocaleString('en-IN')}** directly into compounding accounts.

2. **Automate the Savings Engine**:
   - Your current savings rate is **${currentSavingsRate}%**.
   - **Action Step**: Set up an auto-debit of **10%** of your income (₹${Math.round(income * 0.1).toLocaleString('en-IN')}) into an active mutual fund SIP on the day you get paid. Keep your savings out of sight to avoid spending temptation.${memoryStr}`;
  }

  // 2. Prompt: Can I retire early / FIRE / reach FIRE faster
  if (cleanedPrompt.includes('retire early') || cleanedPrompt.includes('fire') || cleanedPrompt.includes('faster')) {
    if (!projection) {
      return `### Early Retirement & FIRE Target

Hi **${user.name}**, you haven't run your **Future Projection** yet! 
To get exact retirement projections:
1. Navigate to the **Future Projection** page.
2. Enter your salary, investments, and expectations to build your compounding curve.
Once done, I will calculate your expected FIRE age, target corpus, and SIP reallocations here!`;
    }

    const fireResults = projection.fire_results;
    const expectedFIREAge = fireResults.expectedFireAge;
    const targetCorpus = fireResults.fireNumber;
    const yearsRemaining = fireResults.yearsRemainingToFire;

    return `### KRED AI Financial Coaching: FIRE Trajectory

Based on your latest wealth projections, you are on track to achieve Financial Independence (FIRE) at **Age ${expectedFIREAge}** (${fireResults.expectedFireDate}).

- **Target FIRE Corpus**: **₹${(targetCorpus / 10000000).toFixed(2)} Cr** (calculated as 25x of your annual expenses adjusted for basic cash levels).
- **Time Remaining**: **${yearsRemaining} Years**.

**AI Coach Strategic Recommendations to retire faster**:
1. **Redirect Discretionary Savings**: Moving ₹3,000 more per month from shopping and dining into a mutual fund compounding at 12% APY can trim **${Math.max(1, Math.round(yearsRemaining * 0.15))} years** off your FIRE date.
2. **Growth Re-alignment**: Reallocate low-yield savings accounts into equity index funds. If you raise your yield from 10% to 12%, your FIRE timeline moves up.`;
  }

  // 3. Prompt: Why is my retirement score low / retirement score
  if (cleanedPrompt.includes('retirement score')) {
    const score = retirementScore ? retirementScore.score : 45;
    const explanation = retirementScore ? retirementScore.explanation : 'Your savings rate and investment velocity need balancing.';
    const suggestions = retirementScore ? retirementScore.suggestions : [
      'Aim to save at least 25% of your income.',
      'Establish a basic 6-month emergency cash buffer.'
    ];

    return `### KRED AI Financial Coaching: Retirement Readiness

Your current KRED Retirement Score is **${score}/100**, which falls in the **${score >= 80 ? 'Excellent' : score >= 60 ? 'Strong' : score >= 40 ? 'Moderate' : 'Poor'}** range.

**Diagnostic Breakdown**:
- **Explanation**: ${explanation}
- **Top Suggestions**:
${suggestions.map(s => `  - ${s}`).join('\n')}${memoryStr}`;
  }

  // 4. Prompt: Which expenses hurt my future / expenses hurt
  if (cleanedPrompt.includes('expenses hurt') || cleanedPrompt.includes('hurt my future')) {
    const largestCategory = Object.entries(categories).reduce((max, curr) => curr[1] > max[1] ? curr : max, ['', 0]);
    
    return `### KRED AI Financial Coaching: Discretionary Analysis

Your total spending logged this month is **₹${currentSpent.toLocaleString('en-IN')}**. 
Here is what hurts your future wealth creation:

1. **Top Expense Driver**:
   - **${largestCategory[0] || 'None'}** accounts for **₹${Math.round(largestCategory[1]).toLocaleString('en-IN')}** of your total spending.
   - Redirecting just 20% of this category to an active equity investment portfolio compounding at 12% expected return over 20 years yields an opportunity value of **₹${Math.round((largestCategory[1] * 0.2) * 20 * 12 * 3).toLocaleString('en-IN')}**.

2. **Category Breaches**:
   - Discretionary spends on Dining, Shopping, and Entertainment make up **₹${discretionarySpent.toLocaleString('en-IN')}** of your cash outflows. Lifestyle inflation creep represents the biggest risk to your early retirement timeline.`;
  }

  // 5. Prompt: What should I do this month / improve / action plan / weakness / what am I doing well / strengths
  if (cleanedPrompt.includes('action plan') || cleanedPrompt.includes('improve') || cleanedPrompt.includes('weakness') || cleanedPrompt.includes('strengths') || cleanedPrompt.includes('doing well')) {
    const savingsRatio = income > 0 ? (discretionarySpent / income) * 100 : 0;
    
    let budgetBreaches = [];
    budgets.forEach(b => {
      const spent = categories[b.category] || 0;
      if (spent > b.limit) {
        budgetBreaches.push(`${b.category} (Spent ₹${spent} vs Limit ₹${b.limit})`);
      }
    });

    const hasBreaches = budgetBreaches.length > 0;

    return `### KRED AI Financial Coaching: 30-Day Action Plan & Health Analysis

Here is your dynamic financial diagnostics summary and step-by-step action plan:

#### 📊 Financial Diagnostics
- **Strengths**:
  - Predicted Cluster: **${cluster}**.
  - Current Savings Velocity is at **${currentSavingsRate}%**.
- **Weaknesses**:
  - Discretionary spending takes up **${Math.round(savingsRatio)}%** of your monthly income.
  - ${hasBreaches ? `Budget Breaches: You exceeded limits in ${budgetBreaches.join(', ')}.` : 'No critical category budget breaches logged this month.'}
- **Risks**:
  - Lifestyle inflation creep and uninvested cash erosion from inflation.

#### 📅 30-Day Action Plan
- 🏁 **Week 1: Budget Cap**
  - Limit discretionary dining and food ordering expenses by **₹1,000** this week. Track category limits.
- 📈 **Week 2: Auto-Invest Set**
  - Set up or increase your mutual fund SIP by **₹500**. Convert uninvested cash into assets.
- 🔍 **Week 3: Recurring Audit**
  - Review all unused entertainment and cloud subscriptions. Cancel at least one subscription.
- 🛡️ **Week 4: Emergency Reserve**
  - Verify your cash reserve holds at least 3 months of basic living expenses. Keep it liquid in a high-yield bank account.`;
  }

  // 6. Default Fallback response
  return `### KRED AI Conversational Coach

Hi **${user.name}**! I am your KRED AI Financial Coach. I analyze your income, budgets, expenses, and wealth projections to optimize your financial habits.

Here is your current snapshot:
- **Income**: ₹${income.toLocaleString('en-IN')}/month
- **Logged Expenses**: ₹${currentSpent.toLocaleString('en-IN')} this month
- **Savings Rate**: ${currentSavingsRate}%
- **Financial Personality Segment**: ${cluster}

You can ask me questions like:
- *"How can I save more money?"*
- *"Can I retire early?"*
- *"Why is my retirement score low?"*
- *"Which expenses hurt my future the most?"*
- *"What should I do this month?"*

Let me know what you would like to analyze today!`;
}

// ----------------------------------------------------
// API ROUTES
// ----------------------------------------------------

// @route   POST api/coach/chat
// @desc    Converational chat with OpenAI or Local Fallback
// @access  Private
router.post('/chat', auth, async (req, res) => {
  const userId = req.user.id;
  const { message } = req.body;

  if (!message) {
    return res.status(400).json({ message: 'User message is required.' });
  }

  try {
    // 1. Gather real user context
    const context = await getUserCoachContext(userId);
    
    // 2. Fetch recent conversation history for memory
    const historyQuery = await db.query(
      'SELECT role, content FROM coach_conversations WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10',
      [userId]
    );
    // Reverse to get chronological order for OpenAI prompt
    const chatHistory = historyQuery.rows.reverse();

    let coachResponse = '';

    if (openai) {
      try {
        // Compile system prompt embedding user numbers
        const systemMessage = {
          role: 'system',
          content: `You are the KRED AI Financial Coach, an expert, personalized financial advisor. You speak to the user dynamically based on their real financial metrics:
- User Name: ${context.user.name}
- Monthly Income: ₹${context.income}
- This Month Spent: ₹${context.currentSpent}
- Categorized Spends: ${JSON.stringify(context.categories)}
- Last Month Spends: ${JSON.stringify(context.lastMonthCategories)}
- Set Budget Limits: ${JSON.stringify(context.budgets)}
- Predicted Cluster Personality: ${context.cluster}
- Latest Retirement Score: ${context.retirementScore ? context.retirementScore.score : 'Not calculated'}
- FIRE expected age/date: ${context.projection ? context.projection.fire_results.expectedFireAge + ' (' + context.projection.fire_results.expectedFireDate + ')' : 'Not calculated'}
- Completed Actions Checklist: ${JSON.stringify(context.completedTasks)}

Be direct, friendly, and structured. Use Markdown formatting. If they completed actions, congratulate them. Refer to their past data points.`
        };

        const messages = [
          systemMessage,
          ...chatHistory.map(h => ({ role: h.role, content: h.content })),
          { role: 'user', content: message }
        ];

        const completion = await openai.chat.completions.create({
          model: 'gpt-4o-mini',
          messages,
          temperature: 0.7
        });

        coachResponse = completion.choices[0].message.content;
      } catch (err) {
        console.error('OpenAI API call failed, running local fallback engine:', err.message);
        coachResponse = generateFallbackAIResponse(message, context);
      }
    } else {
      // Local Heuristic Fallback
      coachResponse = generateFallbackAIResponse(message, context);
    }

    // Save user message
    await db.query(
      'INSERT INTO coach_conversations (user_id, role, content) VALUES ($1, $2, $3)',
      [userId, 'user', message]
    );

    // Save coach response
    const saveResponseQuery = await db.query(
      'INSERT INTO coach_conversations (user_id, role, content) VALUES ($1, $2, $3) RETURNING *',
      [userId, 'assistant', coachResponse]
    );

    res.json({
      reply: coachResponse,
      historyEntry: saveResponseQuery.rows[0]
    });

  } catch (err) {
    console.error('Coach Chat Error:', err.message);
    res.status(500).json({ message: 'Error processing chat dialogue.' });
  }
});

// @route   GET api/coach/history
// @desc    Fetch past chat history
// @access  Private
router.get('/history', auth, async (req, res) => {
  const userId = req.user.id;

  try {
    const historyQuery = await db.query(
      'SELECT id, role, content, created_at FROM coach_conversations WHERE user_id = $1 ORDER BY created_at ASC',
      [userId]
    );

    res.json(historyQuery.rows);
  } catch (err) {
    console.error('Get Coach History Error:', err.message);
    res.status(500).json({ message: 'Error loading conversation history.' });
  }
});

// @route   POST api/coach/goals
// @desc    Save/Calculate user financial goals
// @access  Private
router.post('/goals', auth, async (req, res) => {
  const userId = req.user.id;
  const { goal_type, target_amount, target_date } = req.body;

  const targetAmt = parseFloat(target_amount);
  if (!goal_type || isNaN(targetAmt) || targetAmt <= 0 || !target_date) {
    return res.status(400).json({ message: 'Valid goal type, target amount, and target date are required.' });
  }

  try {
    const now = new Date();
    const target = new Date(target_date);
    
    // Calculate months remaining
    let monthsRemaining = (target.getFullYear() - now.getFullYear()) * 12 + (target.getMonth() - now.getMonth());
    if (monthsRemaining <= 0) monthsRemaining = 1;

    // Fetch user net worth to compute net worth contributions
    let currentNetWorth = 0;
    const latestProj = await db.query(
      'SELECT projection_data FROM future_projection_history WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
      [userId]
    );
    if (latestProj.rows.length > 0) {
      const projData = typeof latestProj.rows[0].projection_data === 'string' 
        ? JSON.parse(latestProj.rows[0].projection_data) 
        : latestProj.rows[0].projection_data;
      currentNetWorth = parseFloat(projData.inputs?.netWorth || 0);
    }

    // Allocate 30% of current net worth toward this goal
    const nwContribution = Math.min(targetAmt * 0.5, currentNetWorth * 0.3);
    const balanceNeeded = Math.max(0, targetAmt - nwContribution);
    
    // 10% expected return on investment compounding offset
    const rateMonthly = 0.1 / 12;
    let monthlySavingsNeeded = balanceNeeded / monthsRemaining;
    if (monthsRemaining > 12) {
      // Compounded ordinary annuity formula: S = PMT * [((1+r)^n - 1) / r]
      const factor = (Math.pow(1 + rateMonthly, monthsRemaining) - 1) / rateMonthly;
      monthlySavingsNeeded = balanceNeeded / factor;
    }

    monthlySavingsNeeded = Math.round(monthlySavingsNeeded);

    // Strategize recommendation
    let strategy = '';
    if (goal_type === 'FIRE') {
      strategy = `Set up a heavy index SIP compounding. Keep discretionary shopping rate below 15% and reinvest the differences.`;
    } else if (goal_type === 'house') {
      strategy = `Create a debt mutual fund allocation to preserve principal capital. Target ₹${monthlySavingsNeeded.toLocaleString('en-IN')}/month savings.`;
    } else if (goal_type === 'car') {
      strategy = `Allocate to dynamic equity arbitrage structures to compound money steadily over ${monthsRemaining} months.`;
    } else {
      strategy = `Optimize current expenses to free up cash. Fund the target using auto-recurring monthly reallocations.`;
    }

    const saveGoal = await db.query(
      'INSERT INTO coach_goals (user_id, goal_type, target_amount, target_date, monthly_savings_needed, strategy) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [userId, goal_type, targetAmt, target_date, monthlySavingsNeeded, strategy]
    );

    res.status(201).json(saveGoal.rows[0]);
  } catch (err) {
    console.error('Save Goal Error:', err.message);
    res.status(500).json({ message: 'Error planning goal details.' });
  }
});

// @route   GET api/coach/insights
// @desc    Retrieves Briefs, Reviews, Smart Alerts, and Health Scores
// @access  Private
router.get('/insights', auth, async (req, res) => {
  const userId = req.user.id;

  try {
    const context = await getUserCoachContext(userId);
    const {
      income,
      currentSpent,
      lastSpent,
      categories,
      lastMonthCategories,
      discretionarySpent,
      budgets,
      retirementScore,
      projection,
      prevProjection,
      cluster
    } = context;

    // 1. Calculate dynamic Financial Health Score (0-100)
    // - Budget Discipline: limits vs spent (Max 25)
    // - Savings Rate: income vs spent (Max 25)
    // - Investment Rate: investment category vs income (Max 20)
    // - Retirement Progress: retirement readiness (Max 20)
    // - Spending Consistency: MoM spend stability (Max 10)
    let scoreBudget = 25;
    let breachesCount = 0;
    budgets.forEach(b => {
      const spent = categories[b.category] || 0;
      if (spent > b.limit) breachesCount++;
    });
    if (breachesCount > 0) {
      scoreBudget = Math.max(5, 25 - breachesCount * 8);
    }

    const currentSavingsRate = income > 0 ? ((income - currentSpent) / income) * 100 : 0;
    let scoreSavings = Math.min(25, Math.max(5, (currentSavingsRate / 30) * 25));

    const investmentsTotal = categories['Investments'] || 0;
    const currentInvestmentRate = income > 0 ? (investmentsTotal / income) * 100 : 0;
    let scoreInvest = Math.min(20, Math.max(2, (currentInvestmentRate / 15) * 20));

    let scoreRetirement = 10;
    if (retirementScore) {
      scoreRetirement = Math.round((retirementScore.score / 100) * 20);
    }

    let scoreConsistency = 10;
    if (lastSpent > 0) {
      const diffPercent = Math.abs((currentSpent - lastSpent) / lastSpent) * 100;
      if (diffPercent > 30) scoreConsistency = 4;
      else if (diffPercent > 15) scoreConsistency = 7;
    }
    
    const financialHealthScore = Math.max(10, Math.min(100, Math.round(scoreBudget + scoreSavings + scoreInvest + scoreRetirement + scoreConsistency)));

    // 2. Generate Smart Alerts
    const alerts = [];
    // Alert A: Spend growth trigger
    if (lastSpent > 0 && currentSpent > lastSpent) {
      const change = Math.round(((currentSpent - lastSpent) / lastSpent) * 100);
      if (change > 15) {
        alerts.push(`Your spending is ${change}% higher than last month. Consider reducing food/shopping discretionary leaks.`);
      }
    }
    // Alert B: Category limit crossing
    budgets.forEach(b => {
      const spent = categories[b.category] || 0;
      if (spent > b.limit) {
        alerts.push(`Budget limit exceeded in ${b.category}! Spent ₹${Math.round(spent)} vs limit ₹${Math.round(b.limit)}.`);
      }
    });
    // Alert C: FIRE warnings
    if (projection) {
      const fireResults = projection.fire_results;
      if (fireResults.expectedFireAge >= 55) {
        alerts.push(`You may reach your FIRE target late (Age ${fireResults.expectedFireAge}). Increase your monthly investment rate to speed up timeline.`);
      }
    }
    // Baseline backup alerts if none compiled
    if (alerts.length === 0) {
      alerts.push('All budget limits are holding safe.');
      alerts.push('Keep compounding your SIPs at 12% to secure early retirement milestones.');
      alerts.push(`Personality Cluster segment holds steady on "${cluster}".`);
    }

    // 3. Compile Daily Financial Brief
    const todayHealthLabel = financialHealthScore >= 80 ? 'Excellent' : financialHealthScore >= 60 ? 'Strong' : financialHealthScore >= 40 ? 'Moderate' : 'Poor';
    const fireProgressVal = projection ? Math.min(100, Math.round((projection.inputs.netWorth / projection.fire_results.fireNumber) * 100)) : 0;
    
    const topRecommendation = financialHealthScore < 60
      ? 'Critical: Limit shopping/food spends by 20% to avoid structural budget breaches.'
      : 'Optimize: Move lazy cash savings into active compounding mutual funds.';

    const dailyBrief = {
      health: todayHealthLabel,
      budgetStatus: breachesCount === 0 ? 'All Safe' : `${breachesCount} Breaches`,
      spendingRisk: discretionarySpent > (income * 0.4) ? 'High' : discretionarySpent > (income * 0.2) ? 'Medium' : 'Low',
      fireProgress: `${fireProgressVal}%`,
      topRecommendation
    };

    // 4. Compile Weekly Financial Review
    const weeklyReview = {
      spendingChange: lastSpent > 0 ? `${Math.round(((currentSpent - lastSpent) / lastSpent) * 100)}%` : '0%',
      savingsChange: currentSavingsRate > 0 ? `${Math.round(currentSavingsRate)}%` : '0%',
      budgetBreaches: breachesCount,
      retirementProgress: retirementScore ? `${retirementScore.score}/100` : 'Not computed',
      wealthProjectionChange: prevProjection && projection
        ? `₹${Math.round((projection.projection_data.retirementCorpus - prevProjection.projection_data.retirementCorpus) / 100000)}L`
        : '₹0'
    };

    // Save insights to database
    await db.query(
      'INSERT INTO coach_insights (user_id, brief_data, review_data, alerts_data, health_score_data) VALUES ($1, $2, $3, $4, $5)',
      [
        userId,
        JSON.stringify(dailyBrief),
        JSON.stringify(weeklyReview),
        JSON.stringify(alerts),
        JSON.stringify({ score: financialHealthScore })
      ]
    );

    res.json({
      healthScore: financialHealthScore,
      dailyBrief,
      weeklyReview,
      alerts,
      topRecommendation,
      biggestRisk: breachesCount > 0 ? 'Discretionary Budget Breached' : discretionarySpent > (income * 0.3) ? 'Lifestyle Inflation Creep' : 'Low Active Yields',
      nextAction: breachesCount > 0 ? 'Rebalance category budgets' : 'Increase SIP contributions by ₹500'
    });

  } catch (err) {
    console.error('Insights compile error:', err.message);
    res.status(500).json({ message: 'Error loading agentic advisor insights.' });
  }
});

// @route   GET api/coach/tasks
// @desc    Get Action Center tasks and populate default baseline items if none exist
// @access  Private
router.get('/tasks', auth, async (req, res) => {
  const userId = req.user.id;

  try {
    const tasksQuery = await db.query(
      'SELECT id, description, category, status, created_at, completed_at FROM coach_tasks WHERE user_id = $1 ORDER BY created_at ASC',
      [userId]
    );

    if (tasksQuery.rows.length === 0) {
      // Populate dynamic baseline checklist items
      const defaults = [
        { description: 'Reduce Food spending by ₹1000 this week', category: 'expenses' },
        { description: 'Increase SIP investments by ₹500', category: 'investments' },
        { description: 'Review unused premium app subscriptions', category: 'expenses' },
        { description: 'Move excess cash savings to active portfolios', category: 'savings' }
      ];

      const inserted = [];
      for (const t of defaults) {
        const ins = await db.query(
          'INSERT INTO coach_tasks (user_id, description, category, status) VALUES ($1, $2, $3, $4) RETURNING *',
          [userId, t.description, t.category, 'pending']
        );
        inserted.push(ins.rows[0]);
      }
      return res.json(inserted);
    }

    res.json(tasksQuery.rows);
  } catch (err) {
    console.error('Load Tasks Error:', err.message);
    res.status(500).json({ message: 'Error fetching Action Center tasks.' });
  }
});

// @route   POST api/coach/tasks/:id/complete
// @desc    Mark task as completed
// @access  Private
router.post('/tasks/:id/complete', auth, async (req, res) => {
  const userId = req.user.id;
  const taskId = req.params.id;

  try {
    const completeQuery = await db.query(
      'UPDATE coach_tasks SET status = $1, completed_at = $2 WHERE id = $3 AND user_id = $4 RETURNING *',
      ['completed', new Date().toISOString(), taskId, userId]
    );

    if (completeQuery.rows.length === 0) {
      return res.status(404).json({ message: 'Action task not found.' });
    }

    res.json(completeQuery.rows[0]);
  } catch (err) {
    console.error('Complete Task Error:', err.message);
    res.status(500).json({ message: 'Error completing Action Center task.' });
  }
});

module.exports = router;
