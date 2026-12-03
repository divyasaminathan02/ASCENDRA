# ASCENDRA — AI Evaluation Report

This evaluation uses a small, reproducible labelled dataset executed directly against ASCENDRA's backend evaluation logic (`skillTaxonomy.service.js` and `interviewEngine.service.js`) in deterministic mode (`GEMINI_API_KEY` unset during this local benchmark).

## 1. Skill Extraction Precision & Recall

Measured over 5 labelled resume snippets (`R1`–`R5`, 24 ground-truth skills across Programming, Frontend, Backend, Databases, AI/ML, Data, Core CS, and DSA):

| Sample | Expected Canonical Skills | Predicted Canonical Skills | TP | FP | FN |
| --- | --- | --- | --- | --- | --- |
| `R1` | React, Node.js, Express, MongoDB | React, Node.js, Express, MongoDB | 4 | 0 | 0 |
| `R2` | REST APIs, Python, PostgreSQL, Dynamic Programming, Graphs | Python, REST APIs, PostgreSQL, Graphs, Dynamic Programming | 5 | 0 | 0 |
| `R3` | Pandas, NumPy, SQL, Power BI, Statistics | SQL, Pandas, NumPy, Power BI, Statistics | 5 | 0 | 0 |
| `R4` | RAG, LLMs, Embeddings, Prompt Engineering, TypeScript | TypeScript, LLMs, RAG, Embeddings, Prompt Engineering | 5 | 0 | 0 |
| `R5` | C++, DBMS, Operating Systems, Computer Networks, OOP | C++, DBMS, Operating Systems, Computer Networks, OOP | 5 | 0 | 0 |

- **True Positives (TP)**: `24`
- **False Positives (FP)**: `0`
- **False Negatives (FN)**: `0`
- **Precision** (`TP / (TP + FP)`): **1.0000** (`100.0%`)
- **Recall** (`TP / (TP + FN)`): **1.0000** (`100.0%`)

*Scope note*: This measures the deterministic taxonomy & alias matcher on skills inside the curated 8-domain catalog. Recall on uncatalogued/novel tools depends on Gemini ambiguous extraction when `GEMINI_API_KEY` is configured.

## 2. Rubric Evaluation Agreement

Measured over 4 labelled interview answer rubrics (`E1`–`E4`, comparing human reference total score out of 100 against `computeTurnScoreFromRubric`):

| Sample | Category | Human Reference Score | Rubric Computed Score | Absolute Diff | Within ±10 pts |
| --- | --- | --- | --- | --- | --- |
| `E1` | `technical` | 85 | 85 | 0 | Yes |
| `E2` | `technical` | 52 | 50 | 2 | Yes |
| `E3` | `hr` | 80 | 80 | 0 | Yes |
| `E4` | `behavioral` | 66 | 66 | 0 | Yes |

- **Agreement within ±10 points**: **100.0%** (`4/4`)
- **Mean Absolute Error (MAE)**: **0.50** points

*Scope note*: This verifies category-specific rubric aggregation (`technical` vs `hr`/`behavioral` dimensions). When `GEMINI_API_KEY` is configured, Gemini generates the individual 0–10 rubric dimension scores before `computeTurnScoreFromRubric` computes the final numeric score.
