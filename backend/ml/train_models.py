"""
SMARTPARK AI — Model Training and Evaluation Pipeline
Reproducible training script adhering to approved dataset, submitted EDA,
and system architecture blueprint.
"""

import os
import json
import numpy as np
import pandas as pd
from datetime import datetime
import joblib

from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier, RandomForestRegressor, GradientBoostingRegressor
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score, roc_auc_score,
    confusion_matrix, mean_absolute_error, mean_squared_error, r2_score
)

# Paths
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
DATASET_PATH = os.path.join(BASE_DIR, "smartpark_synthetic_dataset.csv")
OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "saved_models")
os.makedirs(OUTPUT_DIR, exist_ok=True)

def load_and_preprocess_data():
    print(f"Loading official dataset from: {DATASET_PATH}")
    if not os.path.exists(DATASET_PATH):
        raise FileNotFoundError(f"Dataset not found at: {DATASET_PATH}")

    df = pd.read_csv(DATASET_PATH, low_memory=False)
    print(f"Dataset loaded: {df.shape[0]} rows, {df.shape[1]} columns")

    # EDA Step 8: Convert timestamp
    df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce")

    # EDA Step 9: Handle missing values
    df["event_type"] = df["event_type"].fillna("No Event")
    df["temperature"] = df["temperature"].fillna(df["temperature"].median())
    df["traffic_level"] = df["traffic_level"].fillna(df["traffic_level"].median())

    # EDA Step 11: Remove duplicates if any
    duplicates = df.duplicated().sum()
    if duplicates > 0:
        df = df.drop_duplicates().reset_index(drop=True)

    # EDA Step 18: Feature Engineering
    df["availability_ratio"] = df["available_spaces"] / df["total_spaces"]
    df["is_peak_hour"] = df["hour"].apply(
        lambda x: 1 if x in [8, 9, 10, 17, 18, 19, 20] else 0
    )

    # Cyclical temporal encoding for smoother cyclical transitions
    df["sin_hour"] = np.sin(2 * np.pi * df["hour"] / 24.0)
    df["cos_hour"] = np.cos(2 * np.pi * df["hour"] / 24.0)
    df["sin_day"] = np.sin(2 * np.pi * df["day_of_week"] / 7.0)
    df["cos_day"] = np.cos(2 * np.pi * df["day_of_week"] / 7.0)

    # Sort chronologically
    df = df.sort_values(by="timestamp").reset_index(drop=True)

    return df

def get_feature_sets():
    """
    Define input features available at inference time.
    Note: 'occupied_spaces', 'available_spaces', 'occupancy_rate', 'availability_ratio'
    are STRICTLY EXCLUDED from predictor features to prevent target leakage.
    """
    categorical_features = [
        "parking_name",
        "parking_type",
        "weather_condition",
        "event_type"
    ]

    numerical_features = [
        "latitude",
        "longitude",
        "total_spaces",
        "price_per_hour",
        "hour",
        "day_of_week",
        "is_weekend",
        "is_holiday",
        "is_peak_hour",
        "sin_hour",
        "cos_hour",
        "sin_day",
        "cos_day",
        "event_nearby",
        "event_size",
        "temperature",
        "rainfall",
        "traffic_level",
        "cctv_coverage",
        "lighting_score",
        "security_staff",
        "entry_monitoring",
        "exit_monitoring",
        "historical_incident_rate",
        "parking_isolated",
        "security_score"
    ]

    return categorical_features, numerical_features

def build_preprocessor(categorical_features, numerical_features):
    preprocessor = ColumnTransformer(
        transformers=[
            (
                "cat",
                OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                categorical_features
            ),
            (
                "num",
                StandardScaler(),
                numerical_features
            )
        ]
    )
    return preprocessor

def train_and_evaluate():
    df = load_and_preprocess_data()
    cat_feats, num_feats = get_feature_sets()
    all_features = cat_feats + num_feats

    X = df[all_features]
    y_avail = df["availability_target"].astype(int)
    y_occupancy = df["occupancy_rate"].astype(float)
    y_security = df["security_risk"].astype(str)

    # Chronological Time-Based Split (80% train, 20% test)
    split_idx = int(len(df) * 0.8)
    split_date = df["timestamp"].iloc[split_idx]
    print(f"Time-based split index: {split_idx} at timestamp: {split_date}")

    X_train, X_test = X.iloc[:split_idx], X.iloc[split_idx:]
    y_avail_train, y_avail_test = y_avail.iloc[:split_idx], y_avail.iloc[split_idx:]
    y_occ_train, y_occ_test = y_occupancy.iloc[:split_idx], y_occupancy.iloc[split_idx:]
    y_sec_train, y_sec_test = y_security.iloc[:split_idx], y_security.iloc[split_idx:]

    print(f"Training samples: {len(X_train)}, Testing samples: {len(X_test)}")

    results = {
        "metadata": {
            "training_timestamp": datetime.now().isoformat(),
            "total_records": len(df),
            "train_records": len(X_train),
            "test_records": len(X_test),
            "split_date": str(split_date),
            "categorical_features": cat_feats,
            "numerical_features": num_feats
        },
        "availability_models": {},
        "occupancy_models": {},
        "security_models": {}
    }

    # ==========================================
    # 1. AVAILABILITY CLASSIFIER COMPARISON
    # ==========================================
    print("\n--- Training Availability Classification Models ---")
    avail_candidates = {
        "LogisticRegression": LogisticRegression(max_iter=1000, random_state=42),
        "RandomForestClassifier": RandomForestClassifier(n_estimators=100, max_depth=12, random_state=42, n_jobs=-1),
        "GradientBoostingClassifier": GradientBoostingClassifier(n_estimators=100, learning_rate=0.1, max_depth=6, random_state=42)
    }

    best_avail_model = None
    best_avail_f1 = -1.0
    best_avail_name = ""

    for name, clf in avail_candidates.items():
        print(f"Training {name}...")
        pipeline = Pipeline(steps=[
            ("preprocessor", build_preprocessor(cat_feats, num_feats)),
            ("classifier", clf)
        ])
        pipeline.fit(X_train, y_avail_train)
        preds = pipeline.predict(X_test)
        proba = pipeline.predict_proba(X_test)[:, 1] if hasattr(clf, "predict_proba") else preds

        acc = float(accuracy_score(y_avail_test, preds))
        prec = float(precision_score(y_avail_test, preds, zero_division=0))
        rec = float(recall_score(y_avail_test, preds, zero_division=0))
        f1 = float(f1_score(y_avail_test, preds, zero_division=0))
        auc = float(roc_auc_score(y_avail_test, proba))
        cm = confusion_matrix(y_avail_test, preds).tolist()

        results["availability_models"][name] = {
            "accuracy": round(acc, 4),
            "precision": round(prec, 4),
            "recall": round(rec, 4),
            "f1_score": round(f1, 4),
            "roc_auc": round(auc, 4),
            "confusion_matrix": cm
        }
        print(f"  -> Acc: {acc:.4f}, Prec: {prec:.4f}, Rec: {rec:.4f}, F1: {f1:.4f}, AUC: {auc:.4f}")

        if f1 > best_avail_f1:
            best_avail_f1 = f1
            best_avail_model = pipeline
            best_avail_name = name

    print(f"Selected Best Availability Model: {best_avail_name} (F1: {best_avail_f1:.4f})")
    results["metadata"]["best_availability_model"] = best_avail_name

    # Save Best Availability Model
    avail_model_path = os.path.join(OUTPUT_DIR, "availability_model.joblib")
    joblib.dump(best_avail_model, avail_model_path)
    print(f"Saved availability model to {avail_model_path}")

    # ==========================================
    # 2. OCCUPANCY RATE REGRESSION COMPARISON
    # ==========================================
    print("\n--- Training Occupancy Rate Regression Models ---")
    occ_candidates = {
        "RidgeRegression": Ridge(alpha=1.0, random_state=42),
        "RandomForestRegressor": RandomForestRegressor(n_estimators=100, max_depth=12, random_state=42, n_jobs=-1),
        "GradientBoostingRegressor": GradientBoostingRegressor(n_estimators=100, learning_rate=0.1, max_depth=6, random_state=42)
    }

    best_occ_model = None
    best_occ_r2 = -999.0
    best_occ_name = ""

    for name, reg in occ_candidates.items():
        print(f"Training {name}...")
        pipeline = Pipeline(steps=[
            ("preprocessor", build_preprocessor(cat_feats, num_feats)),
            ("regressor", reg)
        ])
        pipeline.fit(X_train, y_occ_train)
        preds = pipeline.predict(X_test)
        # Clip occupancy predictions to valid [0.0, 1.0]
        preds = np.clip(preds, 0.0, 1.0)

        mae = float(mean_absolute_error(y_occ_test, preds))
        rmse = float(np.sqrt(mean_squared_error(y_occ_test, preds)))
        r2 = float(r2_score(y_occ_test, preds))

        results["occupancy_models"][name] = {
            "mae": round(mae, 4),
            "rmse": round(rmse, 4),
            "r2_score": round(r2, 4)
        }
        print(f"  -> MAE: {mae:.4f}, RMSE: {rmse:.4f}, R2: {r2:.4f}")

        if r2 > best_occ_r2:
            best_occ_r2 = r2
            best_occ_model = pipeline
            best_occ_name = name

    print(f"Selected Best Occupancy Model: {best_occ_name} (R2: {best_occ_r2:.4f})")
    results["metadata"]["best_occupancy_model"] = best_occ_name

    # Save Best Occupancy Model
    occ_model_path = os.path.join(OUTPUT_DIR, "occupancy_model.joblib")
    joblib.dump(best_occ_model, occ_model_path)
    print(f"Saved occupancy model to {occ_model_path}")

    # ==========================================
    # 3. SECURITY RISK CLASSIFIER
    # ==========================================
    print("\n--- Training Security Risk Classifier ---")
    sec_pipeline = Pipeline(steps=[
        ("preprocessor", build_preprocessor(cat_feats, num_feats)),
        ("classifier", RandomForestClassifier(n_estimators=60, max_depth=10, random_state=42, n_jobs=-1))
    ])
    sec_pipeline.fit(X_train, y_sec_train)
    sec_preds = sec_pipeline.predict(X_test)
    sec_acc = float(accuracy_score(y_sec_test, sec_preds))
    print(f"Security Risk Model Accuracy: {sec_acc:.4f}")

    results["security_models"]["RandomForestClassifier"] = {
        "accuracy": round(sec_acc, 4),
        "classes": list(sec_pipeline.classes_)
    }

    sec_model_path = os.path.join(OUTPUT_DIR, "security_model.joblib")
    joblib.dump(sec_pipeline, sec_model_path)
    print(f"Saved security model to {sec_model_path}")

    # ==========================================
    # 4. PARKING DURATION REGRESSOR
    # ==========================================
    print("\n--- Training Parking Duration Regressor ---")
    y_dur = df["average_parking_duration"].astype(float)
    y_dur_train, y_dur_test = y_dur.iloc[:split_idx], y_dur.iloc[split_idx:]

    dur_pipeline = Pipeline(steps=[
        ("preprocessor", build_preprocessor(cat_feats, num_feats)),
        ("regressor", GradientBoostingRegressor(n_estimators=80, max_depth=5, random_state=42))
    ])
    dur_pipeline.fit(X_train, y_dur_train)
    dur_preds = dur_pipeline.predict(X_test)
    dur_mae = float(mean_absolute_error(y_dur_test, dur_preds))
    dur_r2 = float(r2_score(y_dur_test, dur_preds))
    print(f"Duration Model -> MAE: {dur_mae:.2f} mins, R2: {dur_r2:.4f}")

    results["duration_model"] = {
        "mae_minutes": round(dur_mae, 2),
        "r2_score": round(dur_r2, 4)
    }

    dur_model_path = os.path.join(OUTPUT_DIR, "duration_model.joblib")
    joblib.dump(dur_pipeline, dur_model_path)
    print(f"Saved duration model to {dur_model_path}")

    # ==========================================
    # 5. FEATURE IMPORTANCE EXTRACTION
    # ==========================================
    print("\n--- Extracting Feature Importance ---")
    # Extract feature names from fitted preprocessor
    fitted_preprocessor = best_avail_model.named_steps["preprocessor"]
    cat_encoder = fitted_preprocessor.named_transformers_["cat"]
    encoded_cat_names = cat_encoder.get_feature_names_out(cat_feats).tolist()
    all_transformed_features = encoded_cat_names + num_feats

    classifier_step = best_avail_model.named_steps["classifier"]
    if hasattr(classifier_step, "feature_importances_"):
        importances = classifier_step.feature_importances_
        feature_ranking = sorted(
            zip(all_transformed_features, [float(x) for x in importances]),
            key=lambda x: x[1],
            reverse=True
        )
        results["feature_importance_top15"] = [
            {"feature": f, "importance": round(imp, 4)} for f, imp in feature_ranking[:15]
        ]
        print("Top 5 Features driving Availability:")
        for item in results["feature_importance_top15"][:5]:
            print(f"  {item['feature']}: {item['importance']}")

    # Save metrics JSON
    metrics_path = os.path.join(OUTPUT_DIR, "model_metrics.json")
    with open(metrics_path, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)
    print(f"Model metrics saved to {metrics_path}")

    # Save location baseline metadata for fast inference lookup
    lot_summary = df.groupby("parking_name").agg({
        "parking_id": "first",
        "parking_type": "first",
        "latitude": "first",
        "longitude": "first",
        "total_spaces": "first",
        "price_per_hour": "first",
        "cctv_coverage": "first",
        "lighting_score": "first",
        "security_staff": "first",
        "entry_monitoring": "first",
        "exit_monitoring": "first",
        "historical_incident_rate": "first",
        "parking_isolated": "first",
        "security_score": "mean"
    }).reset_index().to_dict(orient="records")

    lot_summary_path = os.path.join(OUTPUT_DIR, "known_lots_metadata.json")
    with open(lot_summary_path, "w", encoding="utf-8") as f:
        json.dump(lot_summary, f, indent=2)
    print(f"Known lots metadata saved to {lot_summary_path}")

    return results

if __name__ == "__main__":
    train_and_evaluate()
