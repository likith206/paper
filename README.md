# PaperTrail — Verified Research Paper Methodology & Limitation Comparator

PaperTrail is a full-stack AI research auditing platform that analyzes multiple PDF research papers, compares their methodologies, datasets, metrics, and limitations, detects cross-paper research gaps, and **independently verifies every author-stated limitation quote against the source PDF**.

## Key Features

- **Evidence Verification (RapidFuzz + PyMuPDF):** Every explicit limitation extracted by AI must include an exact verbatim quote and page number, which is independently verified against the extracted PDF pages (`verified_exact`, `verified_fuzzy`, or `unverified`).
- **Strict Fact vs. Inference Separation:** Author-stated limitations are strictly separated from AI-inferred methodological weaknesses.
- **Multi-Paper Comparison & Heatmaps:** Pandas-backed comparison matrix and Matplotlib limitation-coverage heatmaps.
- **Cross-Paper Research Gap Detection:** Synthesizes verified limitations and inferred weaknesses across 2+ papers using OpenAI Structured Outputs (validated by Pydantic).
- **Evaluation & Export:** Pipeline verification metrics, Recharts visualizations, and downloadable Markdown, CSV, and JSON reports.

## Local Setup

### 1. Backend (Flask + Python 3.12)

```bash
cd backend
python -m venv .venv
# Windows:
.\.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
# Add your OPENAI_API_KEY to backend/.env (or configure it in the UI Settings page)
python app.py
```

The backend runs at `http://localhost:5000`.

### 2. Frontend (Next.js + TypeScript + Tailwind CSS)

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

The frontend runs at `http://localhost:3000`.

## Deployment

- **Backend (Render):** Uses `backend/render.yaml` / `backend/Procfile` with `gunicorn app:app`. Set `OPENAI_API_KEY` and `CORS_ORIGINS` in Render environment variables.
- **Frontend (Vercel):** Deploy `frontend/` and set `NEXT_PUBLIC_API_URL` to your Render backend URL.
