const express = require('express');
const router = express.Router();
const multer = require('multer');
const csvParser = require('csv-parser');
const xlsx = require('xlsx');
const pdfParse = require('pdf-parse');
const OpenAI = require('openai');
const db = require('../config/db');
const auth = require('../middleware/auth');

// Multer memory storage setup
const storage = multer.memoryStorage();
const upload = multer({ storage: storage }).single('file');

const CATEGORIES = [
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

// Helper to format date into YYYY-MM-DD
function formatDate(str) {
  if (!str) return new Date().toISOString().split('T')[0];
  str = str.trim();
  
  // Try matching DD-MM-YYYY or DD/MM/YYYY or DD.MM.YYYY
  const numericMatch = str.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})$/);
  if (numericMatch) {
    let day = parseInt(numericMatch[1]);
    let month = parseInt(numericMatch[2]);
    let year = parseInt(numericMatch[3]);
    if (year < 100) year += 2000;
    
    const yyyy = year.toString();
    const mm = month < 10 ? `0${month}` : month.toString();
    const dd = day < 10 ? `0${day}` : day.toString();
    return `${yyyy}-${mm}-${dd}`;
  }

  // Try parsing standard JS Date format
  const parsed = Date.parse(str);
  if (!isNaN(parsed)) {
    return new Date(parsed).toISOString().split('T')[0];
  }

  return new Date().toISOString().split('T')[0];
}

// Local rules categorizer for merchant terms
function localCategorize(description) {
  const desc = description.toLowerCase();
  
  if (desc.includes('swiggy') || desc.includes('zomato') || desc.includes('restaurant') || desc.includes('food') || desc.includes('cafe') || desc.includes('bakery')) {
    return 'Food';
  }
  if (desc.includes('uber') || desc.includes('ola') || desc.includes('taxi') || desc.includes('cab') || desc.includes('metro') || desc.includes('fuel') || desc.includes('petrol') || desc.includes('irctc') || desc.includes('railway')) {
    return 'Transport';
  }
  if (desc.includes('amazon') || desc.includes('flipkart') || desc.includes('myntra') || desc.includes('shopping') || desc.includes('grocery') || desc.includes('mart') || desc.includes('supermarket') || desc.includes('reliance digital') || desc.includes('croma')) {
    return 'Shopping';
  }
  if (desc.includes('apollo') || desc.includes('pharmacy') || desc.includes('hospital') || desc.includes('medical') || desc.includes('clinic') || desc.includes('doctor') || desc.includes('diagnostic')) {
    return 'Health';
  }
  if (desc.includes('netflix') || desc.includes('spotify') || desc.includes('hotstar') || desc.includes('prime video') || desc.includes('cinema') || desc.includes('movie') || desc.includes('playstation') || desc.includes('steam')) {
    return 'Entertainment';
  }
  if (desc.includes('bill') || desc.includes('electric') || desc.includes('water') || desc.includes('telecom') || desc.includes('recharge') || desc.includes('airtel') || desc.includes('jio') || desc.includes('rent') || desc.includes('insurance')) {
    return 'Bills';
  }
  if (desc.includes('udemy') || desc.includes('coursera') || desc.includes('school') || desc.includes('college') || desc.includes('tuition') || desc.includes('fees') || desc.includes('book')) {
    return 'Education';
  }
  if (desc.includes('zerodha') || desc.includes('groww') || desc.includes('mutual fund') || desc.includes('sip') || desc.includes('stock') || desc.includes('invest') || desc.includes('etf')) {
    return 'Investments';
  }
  
  return null;
}

// Full AI Categorizer with API Key fallback
async function categorizeTransaction(description) {
  const localMatch = localCategorize(description);
  if (localMatch) return localMatch;

  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey) {
    try {
      const openai = new OpenAI({ apiKey });
      const prompt = `You are a financial transaction categorizer. Categorize this merchant description: "${description}" into exactly one of these categories: ${CATEGORIES.join(', ')}. Reply with ONLY the category name.`;
      
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 10,
        temperature: 0
      });

      const responseCategory = completion.choices[0].message.content.trim();
      if (CATEGORIES.includes(responseCategory)) {
        return responseCategory;
      }
    } catch (err) {
      console.error('AI classification failed, falling back to Other:', err.message);
    }
  }

  return 'Other';
}

// File Parsing functions
function parseCSV(buffer) {
  const text = buffer.toString('utf8');
  const lines = text.split(/\r?\n/);
  const rawTransactions = [];
  let headersFound = false;
  let headerIndices = { date: -1, desc: -1, amount: -1, debit: -1, credit: -1 };

  for (let line of lines) {
    if (!line.trim()) continue;
    // Handle CSV with simple comma splits, skipping internal commas if double-quoted
    const columns = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(c => c.trim().replace(/^["']|["']$/g, ''));
    
    if (!headersFound) {
      const isHeader = columns.some(c => /date|desc|amount|narration|remarks|particulars|withdrawal|deposit|debit|credit/i.test(c));
      if (isHeader) {
        headersFound = true;
        columns.forEach((col, idx) => {
          const c = col.toLowerCase();
          if (c.includes('date')) headerIndices.date = idx;
          else if (c.includes('desc') || c.includes('narr') || c.includes('remark') || c.includes('particular')) headerIndices.desc = idx;
          else if (c.includes('amount') || c.includes('value')) headerIndices.amount = idx;
          else if (c.includes('debit') || c.includes('withdraw')) headerIndices.debit = idx;
          else if (c.includes('credit') || c.includes('deposit')) headerIndices.credit = idx;
        });
      }
      continue;
    }

    if (headersFound) {
      let dateStr = '';
      let description = '';
      let amount = 0;

      if (headerIndices.date !== -1) dateStr = columns[headerIndices.date];
      if (headerIndices.desc !== -1) description = columns[headerIndices.desc];
      
      if (headerIndices.amount !== -1) {
        amount = parseFloat(columns[headerIndices.amount].replace(/,/g, ''));
      } else if (headerIndices.debit !== -1 || headerIndices.credit !== -1) {
        const debVal = headerIndices.debit !== -1 && columns[headerIndices.debit] ? parseFloat(columns[headerIndices.debit].replace(/,/g, '')) : 0;
        const credVal = headerIndices.credit !== -1 && columns[headerIndices.credit] ? parseFloat(columns[headerIndices.credit].replace(/,/g, '')) : 0;
        amount = isNaN(debVal) || debVal === 0 ? credVal : debVal;
      }

      if (dateStr && description && !isNaN(amount) && amount !== 0) {
        rawTransactions.push({
          date: formatDate(dateStr),
          description,
          amount: Math.abs(amount)
        });
      }
    }
  }
  return rawTransactions;
}

function parseXLSX(buffer) {
  const workbook = xlsx.read(buffer, { type: 'buffer' });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rawData = xlsx.utils.sheet_to_json(sheet, { header: 1 });
  
  const rawTransactions = [];
  let headersFound = false;
  let headerIndices = { date: -1, desc: -1, amount: -1, debit: -1, credit: -1 };

  for (let row of rawData) {
    if (!row || row.length === 0) continue;
    const columns = row.map(cell => (cell !== undefined && cell !== null) ? cell.toString().trim() : '');
    
    if (!headersFound) {
      const isHeader = columns.some(c => /date|desc|amount|narration|remarks|particulars|withdrawal|deposit|debit|credit/i.test(c));
      if (isHeader) {
        headersFound = true;
        columns.forEach((col, idx) => {
          const c = col.toLowerCase();
          if (c.includes('date')) headerIndices.date = idx;
          else if (c.includes('desc') || c.includes('narr') || c.includes('remark') || c.includes('particular')) headerIndices.desc = idx;
          else if (c.includes('amount') || c.includes('value')) headerIndices.amount = idx;
          else if (c.includes('debit') || c.includes('withdraw')) headerIndices.debit = idx;
          else if (c.includes('credit') || c.includes('deposit')) headerIndices.credit = idx;
        });
      }
      continue;
    }

    if (headersFound) {
      let dateStr = '';
      let description = '';
      let amount = 0;

      if (headerIndices.date !== -1) dateStr = columns[headerIndices.date];
      if (headerIndices.desc !== -1) description = columns[headerIndices.desc];
      
      if (headerIndices.amount !== -1) {
        amount = parseFloat(columns[headerIndices.amount].replace(/,/g, ''));
      } else if (headerIndices.debit !== -1 || headerIndices.credit !== -1) {
        const debVal = headerIndices.debit !== -1 && columns[headerIndices.debit] ? parseFloat(columns[headerIndices.debit].replace(/,/g, '')) : 0;
        const credVal = headerIndices.credit !== -1 && columns[headerIndices.credit] ? parseFloat(columns[headerIndices.credit].replace(/,/g, '')) : 0;
        amount = isNaN(debVal) || debVal === 0 ? credVal : debVal;
      }

      if (dateStr && description && !isNaN(amount) && amount !== 0) {
        rawTransactions.push({
          date: formatDate(dateStr),
          description,
          amount: Math.abs(amount)
        });
      }
    }
  }
  return rawTransactions;
}

async function parsePDF(buffer) {
  const data = await pdfParse(buffer);
  const text = data.text;
  const lines = text.split(/\r?\n/);
  const rawTransactions = [];

  // Match date structures like 19-06-2026, 19/06/2026, 19 Jun 2026
  const dateRegex = /(\d{1,2}[\/\-\.\s](?:\d{1,2}|[A-Za-z]{3})[\/\-\.\s]\d{2,4})/;
  
  for (let line of lines) {
    if (!line.trim()) continue;
    
    const dateMatch = line.match(dateRegex);
    if (dateMatch) {
      const dateStr = dateMatch[1];
      const rest = line.replace(dateStr, '').trim();
      
      // Look for float monetary amounts (debits/credits) e.g., 250.00, 1,200.50
      const numbers = rest.match(/[\d,]+\.\d{2}/g);
      if (numbers && numbers.length > 0) {
        const amountVal = parseFloat(numbers[0].replace(/,/g, ''));
        const descEndIdx = rest.indexOf(numbers[0]);
        const description = rest.substring(0, descEndIdx).trim();

        if (description && !isNaN(amountVal) && amountVal !== 0) {
          rawTransactions.push({
            date: formatDate(dateStr),
            description: description.replace(/[\*\-\#]+/g, ' ').trim(),
            amount: Math.abs(amountVal)
          });
        }
      }
    }
  }
  return rawTransactions;
}

// @route   POST api/import/upload
// @desc    Upload file and parse transactions raw data
// @access  Private
router.post('/upload', auth, (req, res) => {
  upload(req, res, async (err) => {
    if (err) {
      console.error('File Upload Error:', err.message);
      return res.status(400).json({ message: 'File upload failed' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const filename = req.file.originalname;
    const extension = filename.split('.').pop().toLowerCase();
    let rawTransactions = [];

    try {
      if (extension === 'csv') {
        rawTransactions = parseCSV(req.file.buffer);
      } else if (extension === 'xlsx' || extension === 'xls') {
        rawTransactions = parseXLSX(req.file.buffer);
      } else if (extension === 'pdf') {
        rawTransactions = await parsePDF(req.file.buffer);
      } else {
        return res.status(400).json({ message: 'Unsupported file format. Must be CSV, XLSX, or PDF.' });
      }

      res.json({ filename, transactions: rawTransactions });
    } catch (parseErr) {
      console.error('Statement Parsing Error:', parseErr.message);
      res.status(500).json({ message: 'Error parsing the uploaded statement file.' });
    }
  });
});

// @route   POST api/import/process
// @desc    Suggest categories for parsed transactions
// @access  Private
router.post('/process', auth, async (req, res) => {
  const { transactions } = req.body;
  if (!transactions || !Array.isArray(transactions)) {
    return res.status(400).json({ message: 'Valid transactions list required' });
  }

  try {
    const processed = [];
    const promises = transactions.map(async (t) => {
      const category = await categorizeTransaction(t.description);
      processed.push({
        date: t.date,
        description: t.description,
        amount: parseFloat(t.amount) || 0,
        category
      });
    });

    await Promise.all(promises);
    res.json({ transactions: processed });
  } catch (err) {
    console.error('AI Processing Error:', err.message);
    res.status(500).json({ message: 'Error processing transactions with AI.' });
  }
});

// @route   POST api/import/confirm
// @desc    Save imported and verified transactions to the database
// @access  Private
router.post('/confirm', auth, async (req, res) => {
  const userId = req.user.id;
  const { transactions } = req.body;

  if (!transactions || !Array.isArray(transactions) || transactions.length === 0) {
    return res.status(400).json({ message: 'Non-empty transactions list required' });
  }

  try {
    const inserted = [];
    for (let t of transactions) {
      const { amount, category, description, date } = t;
      
      const insertQuery = await db.query(
        'INSERT INTO expenses (user_id, amount, category, description, date, source) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
        [userId, parseFloat(amount), category, description || '', date, 'imported']
      );
      inserted.push(insertQuery.rows[0]);
    }

    res.status(201).json({
      message: `Successfully imported ${inserted.length} transactions.`,
      count: inserted.length,
      transactions: inserted
    });
  } catch (err) {
    console.error('Import Confirm Error:', err.message);
    res.status(500).json({ message: 'Error confirming transactions import.' });
  }
});

// @route   GET api/import/history
// @desc    Retrieve recently imported items list
// @access  Private
router.get('/history', auth, async (req, res) => {
  const userId = req.user.id;

  try {
    const queryResult = await db.query(
      "SELECT * FROM expenses WHERE user_id = $1 AND source = 'imported' ORDER BY date DESC, id DESC LIMIT 50",
      [userId]
    );

    const expenses = queryResult.rows.map(row => ({
      ...row,
      amount: parseFloat(row.amount)
    }));

    res.json(expenses);
  } catch (err) {
    console.error('Import History Error:', err.message);
    res.status(500).json({ message: 'Error retrieving import history.' });
  }
});

module.exports = router;
