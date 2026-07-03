import sys
import os
import pickle
import json
import argparse
import numpy as np

def main():
    ml_dir = os.path.dirname(__file__)
    
    # Define arguments
    parser = argparse.ArgumentParser(description="Predict K-Means cluster for a user's financial profile.")
    parser.add_argument('--income', type=float, required=True)
    parser.add_argument('--expenses', type=float, required=True)
    parser.add_argument('--savings_rate', type=float, required=True)
    parser.add_argument('--investment_rate', type=float, required=True)
    parser.add_argument('--food_percent', type=float, required=True)
    parser.add_argument('--shopping_percent', type=float, required=True)
    parser.add_argument('--entertainment_percent', type=float, required=True)
    parser.add_argument('--emergency_fund_ratio', type=float, required=True)
    
    try:
        args = parser.parse_args()
    except Exception as e:
        print(json.dumps({"error": "Failed to parse arguments", "details": str(e)}))
        sys.exit(1)
        
    try:
        # Load scaler, model and metadata
        scaler_path = os.path.join(ml_dir, 'scaler.pkl')
        model_path = os.path.join(ml_dir, 'model.pkl')
        meta_path = os.path.join(ml_dir, 'cluster_metadata.json')
        
        if not os.path.exists(scaler_path) or not os.path.exists(model_path) or not os.path.exists(meta_path):
            # Model needs to be trained first
            print(json.dumps({"error": "Model files missing. Run train_model.py first."}))
            sys.exit(1)
            
        with open(scaler_path, 'rb') as f:
            scaler = pickle.load(f)
        with open(model_path, 'rb') as f:
            kmeans = pickle.load(f)
        with open(meta_path, 'r') as f:
            metadata = json.load(f)
            
        # Prepare input features vector
        features = np.array([[
            args.income, args.expenses, args.savings_rate, args.investment_rate,
            args.food_percent, args.shopping_percent, args.entertainment_percent,
            args.emergency_fund_ratio
        ]])
        
        # Scale features
        features_scaled = scaler.transform(features)
        
        # Predict cluster ID
        cluster_id = int(kmeans.predict(features_scaled)[0])
        
        # Resolve metadata
        meta = metadata[str(cluster_id)]
        
        # Return predicted result
        output = {
            "cluster": meta["name"],
            "cluster_id": cluster_id,
            "description": meta["description"],
            "recommendations": meta["recommendations"]
        }
        print(json.dumps(output))
        
    except Exception as e:
        print(json.dumps({"error": "Clustering prediction failed", "details": str(e)}))
        sys.exit(1)

if __name__ == '__main__':
    main()
