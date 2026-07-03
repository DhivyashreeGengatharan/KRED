import pandas as pd
import numpy as np
import os
import pickle
import json
from sklearn.preprocessing import StandardScaler
from sklearn.cluster import KMeans

DESCRIPTIONS = {
    "Wealth Builder": "Maintains highly efficient savings and aggressively channels funds into productive investments with a solid financial cushion.",
    "Balanced Planner": "Maintains a healthy balance between savings, investments, and discretionary spending with an adequate emergency fund.",
    "Impulsive Spender": "Spends heavily on immediate discretionary categories (Food, Shopping, Entertainment) with little to no savings or emergency cushion.",
    "Lifestyle Maximizer": "Enjoys a high income but spends a large portion on premium shopping and lifestyle categories, leaving minimal long-term savings.",
    "Risk Taker": "Allocates a very high percentage of income to investments, but has critical vulnerability due to lacking an emergency liquid fund."
}

RECOMMENDATIONS = {
    "Wealth Builder": [
        "Consider tax-saving investment structures.",
        "Diversify into international index funds or real estate.",
        "Maintain your current high savings rate!"
    ],
    "Balanced Planner": [
        "Increase your investment rate by 5% through automatic SIPs.",
        "Audit your subscription services to find extra cash to save.",
        "Target building your emergency fund to 6 months."
    ],
    "Impulsive Spender": [
        "Cap discretionary food delivery and shopping budgets by 20%.",
        "Establish a 1-month basic cost emergency fund immediately.",
        "Set up automatic transfers to a savings account on salary day."
    ],
    "Lifestyle Maximizer": [
        "Track fixed bills and set limits on luxury shopping and travel.",
        "Automate savings of at least 15% of your income before spending.",
        "Establish a dedicated 3-month basic living emergency fund."
    ],
    "Risk Taker": [
        "Pause high-risk asset additions until you fund 3 months of emergency expenses.",
        "Diversify portfolio into low-volatility liquid instruments.",
        "Build a cash reserve to avoid premature liquidations during downturns."
    ]
}

def train():
    ml_dir = os.path.dirname(__file__)
    csv_path = os.path.join(ml_dir, 'dataset.csv')
    
    # Check if dataset exists, if not generate it
    if not os.path.exists(csv_path):
        from generate_data import generate_dataset
        df = generate_dataset()
    else:
        df = pd.read_csv(csv_path)
        
    X = df.values
    
    # Scale features
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)
    
    # Fit KMeans
    kmeans = KMeans(n_clusters=5, random_state=42, n_init=10)
    kmeans.fit(X_scaled)
    
    # Inverse transform centroids to assign labels dynamically
    raw_centroids = scaler.inverse_transform(kmeans.cluster_centers_)
    
    # Programmatically assign labels to centroids based on scores
    metrics = []
    for idx, c in enumerate(raw_centroids):
        metrics.append({
            'idx': idx,
            'income': float(c[0]),
            'expenses': float(c[1]),
            'savings_rate': float(c[2]),
            'investment_rate': float(c[3]),
            'food_percent': float(c[4]),
            'shopping_percent': float(c[5]),
            'entertainment_percent': float(c[6]),
            'emergency_fund_ratio': float(c[7])
        })
        
    cluster_assignments = {}
    
    # 1. Wealth Builder: Highest savings + investments
    wb_idx = sorted(metrics, key=lambda x: x['savings_rate'] + x['investment_rate'], reverse=True)[0]['idx']
    cluster_assignments[wb_idx] = "Wealth Builder"
    remaining = [m for m in metrics if m['idx'] not in cluster_assignments]
    
    # 2. Impulsive Spender: Highest discretionary spend - savings_rate
    imp_idx = sorted(remaining, key=lambda x: x['food_percent'] + x['shopping_percent'] + x['entertainment_percent'] - x['savings_rate'], reverse=True)[0]['idx']
    cluster_assignments[imp_idx] = "Impulsive Spender"
    remaining = [m for m in remaining if m['idx'] not in cluster_assignments]
    
    # 3. Risk Taker: High investments, low emergency fund ratio
    risk_idx = sorted(remaining, key=lambda x: x['investment_rate'] - x['emergency_fund_ratio'] * 15, reverse=True)[0]['idx']
    cluster_assignments[risk_idx] = "Risk Taker"
    remaining = [m for m in remaining if m['idx'] not in cluster_assignments]
    
    # 4. Lifestyle Maximizer: Highest expenses
    max_idx = sorted(remaining, key=lambda x: x['expenses'], reverse=True)[0]['idx']
    cluster_assignments[max_idx] = "Lifestyle Maximizer"
    remaining = [m for m in remaining if m['idx'] not in cluster_assignments]
    
    # 5. Balanced Planner: Remaining
    bp_idx = remaining[0]['idx']
    cluster_assignments[bp_idx] = "Balanced Planner"
    
    # Create cluster metadata map
    metadata = {}
    for idx, c in enumerate(raw_centroids):
        name = cluster_assignments[idx]
        metadata[str(idx)] = {
            "name": name,
            "description": DESCRIPTIONS[name],
            "recommendations": RECOMMENDATIONS[name],
            "centroid": {
                "income": float(c[0]),
                "expenses": float(c[1]),
                "savings_rate": float(c[2]),
                "investment_rate": float(c[3]),
                "food_percent": float(c[4]),
                "shopping_percent": float(c[5]),
                "entertainment_percent": float(c[6]),
                "emergency_fund_ratio": float(c[7])
            }
        }
        
    # Serialize scaler and model
    with open(os.path.join(ml_dir, 'scaler.pkl'), 'wb') as f:
        pickle.dump(scaler, f)
    with open(os.path.join(ml_dir, 'model.pkl'), 'wb') as f:
        pickle.dump(kmeans, f)
        
    # Write metadata to JSON
    with open(os.path.join(ml_dir, 'cluster_metadata.json'), 'w') as f:
        json.dump(metadata, f, indent=2)
        
    print("=========================================")
    print("      MODEL TRAINING PIPELINE COMPLETE   ")
    print("=========================================")
    print("Saved: scaler.pkl, model.pkl, cluster_metadata.json")
    for key, val in metadata.items():
        print(f"Cluster {key} -> {val['name']} (Centroid Savings: {val['centroid']['savings_rate']:.1f}%, Investments: {val['centroid']['investment_rate']:.1f}%)")
    print("=========================================")

if __name__ == '__main__':
    train()
