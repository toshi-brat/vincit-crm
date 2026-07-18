# CounselAI Data Engine

# Vision

Build a reusable data engineering platform that converts government counselling PDFs (MCC, KEA, State Counselling, Deemed Universities, NEET UG/PG) into structured, AI-ready knowledge.

The objective is **not** to convert PDFs into Markdown.

The objective is to build the canonical data source that powers Vincit's AI counselling platform.

---

# Problem

Current counselling data is distributed as large PDFs.

Problems:

- Thousands of pages
- Difficult to search
- Difficult to update
- High token cost for LLMs
- Poor retrieval accuracy
- Different states publish different formats

This makes it unsuitable for production AI systems.

---

# Goals

- One-click ingestion of counselling PDFs
- Automatic extraction of seat allotment tables
- Clean and normalize data
- Produce structured datasets
- Generate AI-friendly knowledge
- Build reusable indexes
- Support every counselling round and future years

---

# High-Level Architecture

```text
                PDF
                 │
                 ▼
          PDF Extraction
                 │
                 ▼
          Structured Tables
                 │
                 ▼
        Cleaning & Validation
                 │
                 ▼
         Canonical Database
                 │
        ┌────────┼────────┐
        ▼        ▼        ▼
      CSV      JSON     SQLite
        │
        ▼
 Knowledge Generation
        │
        ▼
 Markdown / Search Index
        │
        ▼
 Embeddings (Qdrant)
        │
        ▼
     AI Assistant
```

---

# Repository

```text
counsel-data-engine/

app/
    extractor/
    cleaner/
    normalizer/
    validator/
    generator/
    api/

data/
    raw/
    extracted/
    cleaned/
    knowledge/

database/

scripts/

tests/

README.md
```

---

# Pipeline

1. Import PDF
2. Extract tables
3. Normalize records
4. Validate records
5. Store canonical data
6. Generate knowledge artifacts
7. Build embeddings
8. Serve AI queries

---

# Canonical Data Model

Seat Allotment

- Year
- Round
- Rank
- Institute
- State
- City
- Course
- Quota
- Allotted Category
- Candidate Category
- Remarks

Every downstream artifact is generated from this model.

---

# Generated Outputs

## Data

- seats.csv
- seats.json
- SQLite database

## Knowledge

- institutes/
- states/
- quotas/
- categories/

## Search

- institutes_index.json
- states_index.json
- quota_index.json

## AI

- Vector embeddings
- Hybrid search
- Metadata filters

---

# Technology

- Python
- Pandas
- pdfplumber
- Camelot
- RapidFuzz
- Pydantic
- SQLite (later PostgreSQL)
- FastAPI
- Qdrant

---

# Milestones

## Phase 1
- Project scaffold
- PDF extraction
- CSV generation

## Phase 2
- Data cleaning
- Normalization
- Validation

## Phase 3
- Database
- Knowledge generation

## Phase 4
- Embeddings
- Retrieval

## Phase 5
- AI API
- Admin upload interface

---

# Guiding Principles

- CSV/Database is the single source of truth.
- Markdown is generated, never edited manually.
- Every ingestion should be reproducible.
- Modular pipeline with one responsibility per component.
- Designed for all future counselling rounds and authorities.

---

# Long-Term Vision

Create a production-grade counselling knowledge platform capable of ingesting any counselling publication and exposing accurate, explainable, low-latency answers through AI.
