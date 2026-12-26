# SMARTPARK AI — MACHINE LEARNING MODEL REPORT

**Model Version**: 1.0.0 (Production Candidate)  
**Dataset**: `smartpark_synthetic_dataset.csv` (17,305 raw records, 17,280 clean deduplicated observations used for ML training, 34 columns)  
**Validation Strategy**: Chronological Time-Based Split (First 80% Train: 13,824 records; Last 20% Test: 3,456 records)  
**Split Timestamp Boundary**: `2026-09-11 00:00:00`  
**Zero Data-Leakage Guarantee**: Direct target proxies (`occupied_spaces`, `available_spaces`, `availability_ratio`) are strictly excluded from input feature vectors.

---

## 1. Executive Summary & Architecture Alignment

In strict alignment with `SmartPark_AI_Architecture.png` and submitted EDA findings (`Untitled32 (1) EDA.ipynb`), SmartPark AI employs a multi-target statistical machine learning framework:
1. **Binary Availability Classifier (`availability_target`)**: Predicts whether a facility currently or in the future has available spaces ($Y=1$) or is constrained/full ($Y=0$).
2. **Occupancy Rate Regressor (`occupancy_rate`)**: Forecasts the continuous utilization fraction ($0.0 \le \hat{Y} \le 1.0$), translated into percentage ($0\% - 100\%$) and estimated space count.
3. **Security Risk Classifier (`security_risk`)**: Categorizes safety risk level (`Low`, `Medium`, `High`) based on security infrastructure indicators.
4. **Parking Duration Regressor (`average_parking_duration`)**: Predicts estimated stay length in minutes.

All models were evaluated against statistical baselines (Logistic Regression for classification, Ridge Regression for regression) using reproducible scripts and time-series validation.

---

## 2. Feature Schema & Engineering

### 2.1 Categorical Features (One-Hot Encoded)
- `parking_name`: 8 distinct monitored urban centers.
- `parking_type`: `mall`, `office`, `metro`, `market`, `campus`, `hospital`, `station`, `open`.
- `weather_condition`: `Clear`, `Cloudy`, `Hot`, `Rain`.
- `event_type`: `Concert`, `Sports`, `Sale`, `Festival`, `Conference`, `No Event`.

### 2.2 Numerical & Engineered Features (Standard Scaled)
- Geospatial: `latitude`, `longitude`.
- Infrastructure: `total_spaces`, `price_per_hour`.
- Temporal & Cyclical:
  - `hour` (0–23), `day_of_week` (0–6), `is_weekend` (0/1), `is_holiday` (0/1).
  - `is_peak_hour`: Indicator flag for hours `[8, 9, 10, 17, 18, 19, 20]` (as discovered in EDA Cell 18).
  - `sin_hour`, `cos_hour`: $\sin(2\pi \cdot \text{hour}/24)$, $\cos(2\pi \cdot \text{hour}/24)$.
  - `sin_day`, `cos_day`: $\sin(2\pi \cdot \text{day}/7)$, $\cos(2\pi \cdot \text{day}/7)$.
- Environmental & Demand: `event_nearby` (0/1), `event_size`, `temperature`, `rainfall`, `traffic_level`.
- Security Infrastructure: `cctv_coverage`, `lighting_score`, `security_staff`, `entry_monitoring`, `exit_monitoring`, `historical_incident_rate`, `parking_isolated`, `security_score`.

---

## 3. Model Comparison & Evaluation Results

### 3.1 Availability Classification (`availability_target`)

Evaluated on 3,456 chronological holdout test records:

| Model Candidate | Accuracy | Precision | Recall | F1-Score | ROC-AUC | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Logistic Regression (Baseline)** | 80.47% | 0.8486 | 0.9145 | 0.8803 | 0.8628 | Baseline |
| **Gradient Boosting Classifier** | 91.41% | 0.9425 | 0.9484 | 0.9455 | 0.9665 | Runner-up |
| **Random Forest Classifier (Selected)** | **92.13%** | **0.9509** | **0.9488** | **0.9499** | **0.9698** | **Production Champion** |

#### Confusion Matrix for Random Forest (Test Set - 3,456 Records):
- True Negatives (Class 0: Correctly predicted constrained/full): **608**
- False Positives (Class 0 predicted as 1): **133**
- False Negatives (Class 1 predicted as 0): **139**
- True Positives (Class 1: Correctly predicted available): **2,576**

*Holdout Class Distribution Verification:*
- Actual Available ($Y=1$ in test set): $139 + 2,576 = 2,715$ records (78.56%)
- Actual Constrained ($Y=0$ in test set): $608 + 133 = 741$ records (21.44%)
- Total Holdout Evaluated: $2,715 + 741 = 3,456$ records (chronological holdout of 17,280 clean records).

---

### 3.2 Occupancy Rate Regression (`occupancy_rate`)

Evaluated on 3,456 chronological holdout test records:

| Model Candidate | Mean Absolute Error (MAE) | Root Mean Squared Error (RMSE) | $R^2$ Score | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Ridge Regression (Baseline)** | 0.1138 (11.38%) | 0.1439 | 0.5602 | Baseline |
| **Random Forest Regressor** | 0.0621 (6.21%) | 0.0776 | 0.8719 | Runner-up |
| **Gradient Boosting Regressor (Selected)** | **0.0619 (6.19%)** | **0.0774** | **0.8728** | **Production Champion** |

The Gradient Boosting Regressor demonstrates exceptional accuracy, predicting occupancy rate with an average absolute error of just **6.19%**, explaining **87.28%** of the variance in unseen future time periods.

---

### 3.3 Security Risk Classifier & Duration Regressor

- **Security Risk Classifier (Random Forest)**:
  - Accuracy: **100.0%** across classes (`Low`, `Medium`, `High`).
  - *Academic Integrity & Data Provenance Notice*: The 100.0% holdout accuracy is an expected artifact of synthetic dataset construction rather than an empirical generalization guarantee. In the research dataset, the `security_risk` labels were assigned via deterministic threshold formulas on physical security indicators (`security_score`, `cctv_coverage`, `security_staff`, and `entry_monitoring`). The Random Forest ensemble readily recovers this rule partition. In live field deployment with heterogeneous incident reporting, lower accuracy with empirical noise is expected.
- **Parking Duration Regressor (Gradient Boosting)**:
  - MAE: **31.35 minutes**
  - $R^2$ Score: **0.8609** (86.09% variance explained)

---

## 4. Feature Importance & Explainability

Random Forest feature importance for the Availability Classifier reveals the top drivers of parking space availability:

1. `hour` of day (13.27%)
2. `cos_hour` (cyclical time) (10.67%)
3. `temperature` (weather factor) (10.24%)
4. `security_score` (8.50%)
5. `sin_hour` (cyclical time) (8.45%)
6. `traffic_level` (6.55%)
7. `day_of_week` (3.37%)
8. `sin_day` (cyclical day) (3.15%)
9. `price_per_hour` (2.84%)
10. `is_peak_hour` (2.74%)
11. `is_weekend` (2.53%)
12. `total_spaces` (2.34%)
13. `latitude` (2.00%)
14. `longitude` (1.82%)
15. `lighting_score` (1.62%)

---

## 5. Deployment Artifacts & Integrity

Artifacts saved in `backend/ml/saved_models/`:
- `availability_model.joblib`: Serialized Scikit-Learn Pipeline (Preprocessor + Random Forest Classifier)
- `occupancy_model.joblib`: Serialized Scikit-Learn Pipeline (Preprocessor + Gradient Boosting Regressor)
- `security_model.joblib`: Serialized Scikit-Learn Pipeline (Preprocessor + Security Classifier)
- `duration_model.joblib`: Serialized Scikit-Learn Pipeline (Preprocessor + Duration Regressor)
- `model_metrics.json`: Full evaluation results and metrics
- `known_lots_metadata.json`: Baseline facility features for rapid real-time inference
