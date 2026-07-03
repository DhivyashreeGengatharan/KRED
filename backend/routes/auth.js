const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const auth = require('../middleware/auth');

require('dotenv').config();
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_kred_token_secret_key_12345';

// @route   POST api/auth/signup
// @desc    Register a user
// @access  Public
router.post('/signup', async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Please enter all fields (name, email, password)' });
  }

  try {
    // Check if user exists
    const userQuery = await db.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
    if (userQuery.rows.length > 0) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }

    // Encrypt password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create user in DB
    const insertQuery = await db.query(
      'INSERT INTO users (name, email, password, income) VALUES ($1, $2, $3, $4) RETURNING id, name, email, income, created_at',
      [name, email.toLowerCase(), hashedPassword, 0.00]
    );

    const newUser = insertQuery.rows[0];

    // Create Token
    const payload = { id: newUser.id };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({
      token,
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        income: parseFloat(newUser.income),
        created_at: newUser.created_at
      }
    });
  } catch (err) {
    console.error('Signup Route Error:', err.message);
    res.status(500).json({ message: 'Server error during registration. Check database connection.' });
  }
});

// @route   POST api/auth/login
// @desc    Authenticate user & get token
// @access  Public
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Please enter all fields (email, password)' });
  }

  try {
    // Check for user
    const userQuery = await db.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
    if (userQuery.rows.length === 0) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const user = userQuery.rows[0];

    // Validate password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Create Token
    const payload = { id: user.id };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        income: parseFloat(user.income),
        created_at: user.created_at
      }
    });
  } catch (err) {
    console.error('Login Route Error:', err.message);
    res.status(500).json({ message: 'Server error during login. Check database connection.' });
  }
});

// @route   POST api/auth/google
// @desc    Sign in or sign up with Google details (Real verification & DEV_MODE fallback)
// @access  Public
router.post('/google', async (req, res) => {
  const { credential, email, name, googleId } = req.body;

  try {
    let resolvedEmail;
    let resolvedName;
    let resolvedGoogleId;
    let isMock = false;

    // Check if it's a mock login request
    if (!credential) {
      const isDevMode = process.env.DEV_MODE === 'true';
      if (!isDevMode) {
        return res.status(401).json({ message: 'Mock Google login is disabled in production mode.' });
      }

      if (!email || !name || !googleId) {
        return res.status(400).json({ message: 'Missing mock Google credentials' });
      }

      resolvedEmail = email;
      resolvedName = name;
      resolvedGoogleId = googleId;
      isMock = true;
    } else {
      // Real credential token verification
      try {
        const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${credential}`);
        if (!verifyRes.ok) {
          return res.status(401).json({ message: 'Invalid Google credential token signature or expired.' });
        }

        const payload = await verifyRes.json();

        // Verify audience if client ID is configured
        const backendClientId = process.env.GOOGLE_CLIENT_ID;
        if (backendClientId && payload.aud !== backendClientId) {
          console.warn(`Google Auth: Client ID mismatch. Expected: ${backendClientId}, got: ${payload.aud}`);
          return res.status(401).json({ message: 'Google Client ID verification failed.' });
        }

        // Verify issuer
        if (payload.iss !== 'accounts.google.com' && payload.iss !== 'https://accounts.google.com') {
          return res.status(401).json({ message: 'Google Token Issuer verification failed.' });
        }

        resolvedEmail = payload.email;
        resolvedName = payload.name || payload.given_name || 'Google User';
        resolvedGoogleId = payload.sub; // Google ID
      } catch (verifyErr) {
        console.error('Google token verification error:', verifyErr.message);
        return res.status(401).json({ message: 'Google token verification failed.' });
      }
    }

    if (!resolvedEmail || !resolvedName || !resolvedGoogleId) {
      return res.status(400).json({ message: 'Failed to resolve user information from Google' });
    }

    // Check if user already exists by google_id
    let userQuery = await db.query('SELECT * FROM users WHERE google_id = $1', [resolvedGoogleId]);
    let user;

    if (userQuery.rows.length === 0) {
      // Check if user exists by email
      userQuery = await db.query('SELECT * FROM users WHERE email = $1', [resolvedEmail.toLowerCase()]);

      if (userQuery.rows.length > 0) {
        // Link Google Account to existing user
        user = userQuery.rows[0];
        await db.query('UPDATE users SET google_id = $1 WHERE id = $2', [resolvedGoogleId, user.id]);
        user.google_id = resolvedGoogleId;
        console.log(`Linked Google Account for existing user: ${resolvedEmail}`);
      } else {
        // Create user with a dummy password
        const salt = await bcrypt.genSalt(10);
        const dummyPassword = Math.random().toString(36).substring(2) + resolvedGoogleId;
        const hashedPassword = await bcrypt.hash(dummyPassword, salt);

        const insertQuery = await db.query(
          'INSERT INTO users (name, email, password, income, google_id) VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, income, google_id, created_at',
          [resolvedName, resolvedEmail.toLowerCase(), hashedPassword, 0.00, resolvedGoogleId]
        );
        user = insertQuery.rows[0];
        console.log(`Created new user via Google Sign-in: ${resolvedEmail}`);
      }
    } else {
      user = userQuery.rows[0];
      console.log(`LoggedIn existing user via Google Sign-in: ${resolvedEmail}`);
    }

    // Create JWT token
    const payload = { id: user.id };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        income: parseFloat(user.income),
        google_id: user.google_id,
        created_at: user.created_at
      }
    });
  } catch (err) {
    console.error('Google Sign-in Route Error:', err.message);
    res.status(500).json({ message: 'Server error during Google OAuth authentication.' });
  }
});

// @route   GET api/auth/me
// @desc    Get user info
// @access  Private
router.get('/me', auth, async (req, res) => {
  try {
    const userQuery = await db.query('SELECT id, name, email, income, created_at FROM users WHERE id = $1', [req.user.id]);
    
    if (userQuery.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const user = userQuery.rows[0];
    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      income: parseFloat(user.income),
      created_at: user.created_at
    });
  } catch (err) {
    console.error('Auth/Me Route Error:', err.message);
    res.status(500).json({ message: 'Server error fetching user details.' });
  }
});

// @route   PUT api/auth/profile/update
// @desc    Update user profile / settings (name, email, income, optional password)
// @access  Private
router.put('/profile/update', auth, async (req, res) => {
  const { name, email, income, password } = req.body;

  try {
    // Find current user details
    const userQuery = await db.query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    if (userQuery.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const currentUser = userQuery.rows[0];
    
    const updatedName = name !== undefined ? name : currentUser.name;
    const updatedEmail = email !== undefined ? email.toLowerCase() : currentUser.email;
    const updatedIncome = income !== undefined ? parseFloat(income) : parseFloat(currentUser.income);
    
    let updatedPassword = currentUser.password;
    if (password && password.trim() !== '') {
      const salt = await bcrypt.genSalt(10);
      updatedPassword = await bcrypt.hash(password, salt);
    }

    // Check if new email conflicts with another user
    if (updatedEmail !== currentUser.email) {
      const emailConflict = await db.query('SELECT * FROM users WHERE email = $1 AND id != $2', [updatedEmail, req.user.id]);
      if (emailConflict.rows.length > 0) {
        return res.status(400).json({ message: 'Email is already taken by another user' });
      }
    }

    // Update DB
    const updateResult = await db.query(
      'UPDATE users SET name = $1, email = $2, income = $3, password = $4 WHERE id = $5 RETURNING id, name, email, income, created_at',
      [updatedName, updatedEmail, updatedIncome, updatedPassword, req.user.id]
    );

    const updatedUser = updateResult.rows[0];
    res.json({
      id: updatedUser.id,
      name: updatedUser.name,
      email: updatedUser.email,
      income: parseFloat(updatedUser.income),
      created_at: updatedUser.created_at
    });
  } catch (err) {
    console.error('Update Profile Route Error:', err.message);
    res.status(500).json({ message: 'Server error updating profile details.' });
  }
});

module.exports = router;
