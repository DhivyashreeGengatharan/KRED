import pandas as pd
import numpy as np
import os
from sklearn.preprocessing import StandardScaler
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score

def analyze_clusters():
    filepath = os.path.join(os.path.dirname(__file__), 'dataset.csv')
    
    # Generate dataset if missing
    if not os.path.exists(filepath):
        from generate_data import generate_dataset
        df = generate_dataset()
    else:
        df = pd.read_csv(filepath)
        
    X = df.values
    
    # Scale features
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)
    
    print("=========================================")
    print("      K-MEANS CLUSTERING EVALUATION      ")
    print("=========================================")
    print("K\tInertia (WCSS)\tSilhouette Score")
    print("-----------------------------------------")
    
    best_k = 2
    best_silhouette = -1
    
    for k in range(2, 9):
        kmeans = KMeans(n_clusters=k, random_state=42, n_init=10)
        labels = kmeans.fit_predict(X_scaled)
        
        inertia = kmeans.inertia_
        sil_score = silhouette_score(X_scaled, labels)
        
        print(f"{k}\t{inertia:.2f}\t\t{sil_score:.4f}")
        
        if sil_score > best_silhouette:
            best_silhouette = sil_score
            best_k = k
            
    print("-----------------------------------------")
    print(f"Optimal Cluster count based on Silhouette Score: K = {best_k} (Score: {best_silhouette:.4f})")
    print("=========================================")

if __name__ == '__main__':
    analyze_clusters()
