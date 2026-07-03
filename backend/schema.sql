-- KRED Database Schema for PostgreSQL

-- Enable UUID extension if available (optional, serial/integer key used as primary otherwise)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Drop tables if they exist (for clean initialization)
DROP TABLE IF EXISTS future_projection_history CASCADE;
DROP TABLE IF EXISTS budget_limits CASCADE;
DROP TABLE IF EXISTS ai_insights CASCADE;
DROP TABLE IF EXISTS retirement_scores CASCADE;
DROP TABLE IF EXISTS expenses CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- Users Table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    income NUMERIC(15, 2) DEFAULT 0.00,
    google_id VARCHAR(255) UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Expenses Table
CREATE TABLE expenses (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount NUMERIC(15, 2) NOT NULL CHECK (amount >= 0),
    category VARCHAR(50) NOT NULL,
    description TEXT,
    date DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index on expenses user_id & date for performance
CREATE INDEX idx_expenses_user_id ON expenses(user_id);
CREATE INDEX idx_expenses_date ON expenses(user_id, date);

-- Retirement Scores Table
CREATE TABLE retirement_scores (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    score INTEGER NOT NULL CHECK (score >= 0 AND score <= 100),
    savings_rate NUMERIC(5, 2), -- Percentage (e.g. 25.50 for 25.5%)
    investment_rate NUMERIC(5, 2), -- Percentage
    emergency_fund_months NUMERIC(5, 2), -- Number of months of expenses covered
    spending_discipline_score INTEGER CHECK (spending_discipline_score >= 0 AND spending_discipline_score <= 100),
    explanation TEXT NOT NULL,
    suggestions JSONB NOT NULL, -- Array of recommendations
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_retirement_scores_user ON retirement_scores(user_id);

-- AI Insights Table
CREATE TABLE ai_insights (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    insight_type VARCHAR(100) NOT NULL, -- 'spending_pattern', 'opportunity_cost', etc.
    content TEXT NOT NULL,
    opportunity_cost_calc JSONB, -- Custom calculation data (amount, years, potential_return, value)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_ai_insights_user ON ai_insights(user_id);

-- Migration: Add source column to expenses table
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS source VARCHAR(50) DEFAULT 'manual';

-- Budget Limits Table
CREATE TABLE budget_limits (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category VARCHAR(50) NOT NULL,
    monthly_limit NUMERIC(15, 2) NOT NULL CHECK (monthly_limit >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_user_category UNIQUE (user_id, category)
);

CREATE INDEX idx_budget_limits_user ON budget_limits(user_id);

-- Future Projection History Table
CREATE TABLE future_projection_history (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    projection_data JSONB NOT NULL,
    fire_results JSONB NOT NULL,
    scenarios JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_future_projection_user ON future_projection_history(user_id);

-- Coach Conversations Table
CREATE TABLE coach_conversations (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL, -- 'user' or 'assistant'
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_coach_conversations_user ON coach_conversations(user_id);

-- Coach Goals Table
CREATE TABLE coach_goals (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    goal_type VARCHAR(50) NOT NULL,
    target_amount NUMERIC(15, 2) NOT NULL CHECK (target_amount >= 0),
    target_date VARCHAR(50) NOT NULL,
    monthly_savings_needed NUMERIC(15, 2) NOT NULL CHECK (monthly_savings_needed >= 0),
    strategy TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_coach_goals_user ON coach_goals(user_id);

-- Coach Insights Table
CREATE TABLE coach_insights (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    brief_data JSONB NOT NULL,
    review_data JSONB NOT NULL,
    alerts_data JSONB NOT NULL,
    health_score_data JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_coach_insights_user ON coach_insights(user_id);

-- Coach Tasks Table
CREATE TABLE coach_tasks (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    category VARCHAR(50) NOT NULL,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_coach_tasks_user ON coach_tasks(user_id);


