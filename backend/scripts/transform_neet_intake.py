"""One-off transform: neet-rank-intake.xlsx -> CSV matching /counselling/cutoffs/import schema.

Source sheets (Vincit EduPath internal database):
  - "AIQ Category Cutoffs": category-level final-round summary (AIR+score, 2024 & 2025)
    and 2025 round-wise AIR progression (Round 1..5) per category.
  - "AIIMS Cutoffs": 20 AIIMS campuses, General category closing rank, 2024 vs 2025.
  - "Elite State & Deemed": top state govt colleges (Round 1 close AIR) and top
    deemed/private universities (Round 1 close AIR), General category, 2024 vs 2025.

Run: backend/.venv/Scripts/python.exe backend/scripts/transform_neet_intake.py
Writes: backend/scripts/neet_cutoffs_import.csv
"""
import csv
from pathlib import Path

import pandas as pd

SRC = Path(__file__).resolve().parent.parent.parent / "neet-rank-intake.xlsx"
OUT = Path(__file__).resolve().parent / "neet_cutoffs_import.csv"

COLS = [
    "college_name", "college_type", "state", "quota", "category", "round",
    "year", "closing_rank", "closing_score", "annual_fee", "seats",
    "source_url", "source_note",
]

CATEGORY_MAP = {"UR (General)": "General", "OBC": "OBC", "EWS": "EWS", "SC": "SC", "ST": "ST"}
ROUND_PROGRESSION_COLS = {
    "Round 1 AIR": "round1",
    "Round 2 AIR": "round2",
    "Round 3 AIR": "round3",
    "Round 4 (Stray)": "stray",
    "Round 5 (Spl Stray)": "special_stray",
}

SRC_NOTE_AIQ = "Vincit EduPath internal database — sheet: AIQ Category Cutoffs"
SRC_NOTE_AIIMS = "Vincit EduPath internal database — sheet: AIIMS Cutoffs"
SRC_NOTE_ELITE = "Vincit EduPath internal database — sheet: Elite State & Deemed"


def row(**kw):
    r = {c: kw.get(c) for c in COLS}
    return r


def parse_aiq(xl, rows):
    df = xl.parse("AIQ Category Cutoffs", header=None)

    # Final-round 2-year summary (rows 5-9, 0-indexed 5..9 -> iloc)
    for i in range(5, 10):
        raw_cat = df.iat[i, 0]
        cat = CATEGORY_MAP.get(raw_cat)
        if not cat:
            continue
        for year, air_col, score_col in [(2024, 1, 2), (2025, 3, 4)]:
            air = df.iat[i, air_col]
            score = df.iat[i, score_col]
            rows.append(row(
                college_name="AIQ Combined Pool (All Govt Colleges)",
                college_type="central_govt",
                state=None,
                quota="AIQ",
                category=cat,
                round="final",
                year=year,
                closing_rank=int(air) if pd.notna(air) else None,
                closing_score=int(score) if pd.notna(score) else None,
                source_note=f"{SRC_NOTE_AIQ} — final round closing AIR/score",
            ))

    # 2025 round-wise progression (header row 13, data rows 14-18)
    header = df.iloc[13].tolist()
    for i in range(14, 19):
        raw_cat = df.iat[i, 0]
        cat = CATEGORY_MAP.get(raw_cat, raw_cat)
        if cat not in {"General", "OBC", "EWS", "SC", "ST"}:
            continue
        for col_idx, col_name in enumerate(header):
            if col_name not in ROUND_PROGRESSION_COLS:
                continue
            round_key = ROUND_PROGRESSION_COLS[col_name]
            air = df.iat[i, col_idx]
            if pd.isna(air):
                continue
            rows.append(row(
                college_name="AIQ Combined Pool (All Govt Colleges)",
                college_type="central_govt",
                state=None,
                quota="AIQ",
                category=cat,
                round=round_key,
                year=2025,
                closing_rank=int(air),
                closing_score=None,
                source_note=f"{SRC_NOTE_AIQ} — 2025 round-wise progression",
            ))


def parse_aiims(xl, rows):
    df = xl.parse("AIIMS Cutoffs", header=None)
    for i in range(5, 25):
        name = df.iat[i, 1]
        if pd.isna(name):
            continue
        for year, col in [(2024, 2), (2025, 3)]:
            rank = df.iat[i, col]
            if pd.isna(rank):
                continue
            rows.append(row(
                college_name=str(name).strip(),
                college_type="central_govt",
                state=None,
                quota="AIQ",
                category="General",
                round="round1",
                year=year,
                closing_rank=int(rank),
                closing_score=None,
                source_note=f"{SRC_NOTE_AIIMS} — closing rank (round not split in source)",
            ))


def parse_elite(xl, rows):
    df = xl.parse("Elite State & Deemed", header=None)

    # Section A: state govt colleges, rows 6-10
    for i in range(6, 11):
        name = df.iat[i, 1]
        if pd.isna(name):
            continue
        state = df.iat[i, 2]
        for year, col in [(2024, 3), (2025, 4)]:
            rank = df.iat[i, col]
            if pd.isna(rank):
                continue
            rows.append(row(
                college_name=str(name).strip(),
                college_type="state_govt",
                state=str(state).strip() if pd.notna(state) else None,
                quota="state",
                category="General",
                round="round1",
                year=year,
                closing_rank=int(rank),
                closing_score=None,
                source_note=f"{SRC_NOTE_ELITE} — Section A, Round 1 close AIR",
            ))

    # Section B: deemed/private universities, rows 14-23
    for i in range(14, 24):
        name = df.iat[i, 1]
        if pd.isna(name):
            continue
        for year, col in [(2024, 3), (2025, 4)]:
            rank = df.iat[i, col]
            if pd.isna(rank):
                continue
            rows.append(row(
                college_name=str(name).strip(),
                college_type="deemed",
                state=None,
                quota="AIQ",
                category="General",
                round="round1",
                year=year,
                closing_rank=int(rank),
                closing_score=None,
                source_note=f"{SRC_NOTE_ELITE} — Section B, Round 1 close AIR",
            ))


def main():
    xl = pd.ExcelFile(SRC)
    rows = []
    parse_aiq(xl, rows)
    parse_aiims(xl, rows)
    parse_elite(xl, rows)

    with open(OUT, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=COLS)
        w.writeheader()
        w.writerows(rows)

    print(f"Wrote {len(rows)} rows to {OUT}")


if __name__ == "__main__":
    main()
