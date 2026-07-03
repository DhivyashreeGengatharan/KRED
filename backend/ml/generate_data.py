import numpy as np
import pandas as pd
import os

# Set seed for reproducibility
np.random.seed(42)

def generate_dataset(num_samples_per_cluster=50):
    data = []
    
    # 1. Wealth Builder (Persona 1)
    for _ in range(num_samples_per_cluster):
        income = np.random.normal(120000, 20000)
        expenses = np.random.normal(35000, 5000)
        savings_rate = ((income - expenses) / income) * 100
        investment_rate = np.random.normal(40, 5) # 40% of income goes to investments
        food_percent = np.random.normal(12, 2)
        shopping_percent = np.random.normal(7, 1.5)
        entertainment_percent = np.random.normal(7, 1.5)
        emergency_fund_ratio = np.random.normal(8, 1.5) # 8 months of expenses
        
        data.append([
            max(1000, income), max(500, expenses), 
            clip(savings_rate, 0, 100), clip(investment_rate, 0, 100),
            clip(food_percent, 0, 100), clip(shopping_percent, 0, 100), 
            clip(entertainment_percent, 0, 100), max(0, emergency_fund_ratio)
        ])
        
    # 2. Balanced Planner (Persona 2)
    for _ in range(num_samples_per_cluster):
        income = np.random.normal(70000, 10000)
        expenses = np.random.normal(48000, 5000)
        savings_rate = ((income - expenses) / income) * 100
        investment_rate = np.random.normal(15, 3) # 15% of income goes to investments
        food_percent = np.random.normal(20, 3)
        shopping_percent = np.random.normal(12, 2)
        entertainment_percent = np.random.normal(12, 2)
        emergency_fund_ratio = np.random.normal(4, 1.0) # 4 months of expenses
        
        data.append([
            max(1000, income), max(500, expenses), 
            clip(savings_rate, 0, 100), clip(investment_rate, 0, 100),
            clip(food_percent, 0, 100), clip(shopping_percent, 0, 100), 
            clip(entertainment_percent, 0, 100), max(0, emergency_fund_ratio)
        ])
        
    # 3. Impulsive Spender (Persona 3)
    for _ in range(num_samples_per_cluster):
        income = np.random.normal(45000, 8000)
        expenses = np.random.normal(43000, 7000) # near-equal to or exceeding income
        savings_rate = ((income - expenses) / income) * 100
        investment_rate = np.random.normal(2, 1) # little to no investments
        food_percent = np.random.normal(35, 4) # swiggy/restaurants heavy
        shopping_percent = np.random.normal(30, 4)
        entertainment_percent = np.random.normal(25, 3)
        emergency_fund_ratio = np.random.normal(0.4, 0.2) # less than 1 month
        
        data.append([
            max(1000, income), max(500, expenses), 
            clip(savings_rate, -50, 100), clip(investment_rate, 0, 100),
            clip(food_percent, 0, 100), clip(shopping_percent, 0, 100), 
            clip(entertainment_percent, 0, 100), max(0, emergency_fund_ratio)
        ])
        
    # 4. Lifestyle Maximizer (Persona 4)
    for _ in range(num_samples_per_cluster):
        income = np.random.normal(160000, 25000)
        expenses = np.random.normal(135000, 20000) # spends almost everything on lifestyle
        savings_rate = ((income - expenses) / income) * 100
        investment_rate = np.random.normal(5, 2)
        food_percent = np.random.normal(22, 3)
        shopping_percent = np.random.normal(38, 5) # luxury items, gadgets
        entertainment_percent = np.random.normal(28, 4) # travel, clubs
        emergency_fund_ratio = np.random.normal(1.5, 0.5) # 1.5 months
        
        data.append([
            max(1000, income), max(500, expenses), 
            clip(savings_rate, 0, 100), clip(investment_rate, 0, 100),
            clip(food_percent, 0, 100), clip(shopping_percent, 0, 100), 
            clip(entertainment_percent, 0, 100), max(0, emergency_fund_ratio)
        ])
        
    # 5. Risk Taker (Persona 5)
    for _ in range(num_samples_per_cluster):
        income = np.random.normal(65000, 10000)
        expenses = np.random.normal(55000, 7000)
        savings_rate = ((income - expenses) / income) * 100
        investment_rate = np.random.normal(45, 6) # high investment rate despite low safety net (leverage)
        food_percent = np.random.normal(18, 2.5)
        shopping_percent = np.random.normal(12, 2)
        entertainment_percent = np.random.normal(12, 2)
        emergency_fund_ratio = np.random.normal(0.5, 0.3) # 0.5 month
        
        data.append([
            max(1000, income), max(500, expenses), 
            clip(savings_rate, -20, 100), clip(investment_rate, 0, 100),
            clip(food_percent, 0, 100), clip(shopping_percent, 0, 100), 
            clip(entertainment_percent, 0, 100), max(0, emergency_fund_ratio)
        ])
        
    columns = [
        'income', 'expenses', 'savings_rate', 'investment_rate', 
        'food_percent', 'shopping_percent', 'entertainment_percent', 
        'emergency_fund_ratio'
    ]
    df = pd.DataFrame(data, columns=columns)
    
    # Save file
    os.makedirs(os.path.dirname(__file__), exist_ok=True)
    filepath = os.path.join(os.path.dirname(__file__), 'dataset.csv')
    df.to_csv(filepath, index=False)
    print(f"Generated synthetic training dataset containing {len(df)} records at: {filepath}")
    return df

def clip(val, min_val, max_val):
    return float(np.clip(val, min_val, max_val))

if __name__ == '__main__':
    generate_dataset()
