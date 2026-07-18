# MBBS Counselling Assist Tool — Build Plan

Status: **planning spec**, not yet implemented. Target: an AI/dev session picks this up and builds it phase by phase.

Supersedes the static, hardcoded version currently shipped at `frontend/src/pages/MBBSGuide.jsx`
(Screener tab + `COUNTRIES`/`INDIA_GOVT`/`INDIA_PRIVATE` arrays). That file stays as the
UI shell; its fake/placeholder data gets replaced by real, DB-backed, admin-maintained data
and a real backend scoring engine.

---

## 1. What this is for

Internal tool for the MBBS counselling team (not student-facing). A counsellor is on a call
with a lead, types in what the student told them, and instantly gets:

1. **Which India government/private colleges are realistically in reach**, given NEET score
   (or AIR) + category + home state — backed by **real verified closing-rank data**, not guesses.
2. If the score is borderline for a government seat (e.g. ~510, general category, wants govt
   only) — **how many MCC/state counselling rounds it typically takes**, and what actually
   changes round to round (Round 1 → Round 2 → Mop-Up → Stray), so the counsellor can set
   correct expectations instead of vague reassurance.
3. If abroad is in play — **the best-fit option from our own Products catalog** (the
   universities/countries we actually sell, already in the CRM's `products` table for the
   MBBS vertical), filtered by the student's budget and country preference, not a generic
   textbook list.
4. An **FMGL 2021 eligibility flag** for abroad candidates (same regulatory check
   vincitedupath.com's public eligibility checker does), so the counsellor doesn't recommend
   a path the student can't legally use to practice in India later.

Reference material used to write this plan:
- The pasted `mbbs-admissions-hub` JSX (already ported as v0 UI shell) — its `runScreener()`
  logic, `INDIA_GOVT`/`INDIA_PRIVATE` tables, and the Team Playbook counselling-rounds content
  are the starting point for the *shape* of the output, but its numbers are illustrative, not
  verified.
- **vincitedupath.com** (same brand family — Vincit EduPath) already runs a production version
  of this idea:
  - College predictor: input = AIR, output = list of colleges tagged "within reach ✓" or not,
    each backed by a cited verified closing rank (e.g. "2024 AIQ closing AIR 3,803 — verified
    vs MCC"). Site claims **196 closing ranks verified vs official MCC & state PDFs, 813
    colleges cross-checked**.
  - Cost calculator: country-level all-in 6-year cost bands (e.g. Georgia ₹25–50L) built from
    actual university fee structures, itemized (tuition w/ FX adjustment, living, one-time fees).
  - Eligibility checker: 5-question **FMGL 2021** compliance check — minimum 54-month study
    duration, full English-medium instruction, same-institution internship, WDOMS listing.
  - Public site does **not** expose its full underlying dataset (only example rows) — so the
    real closing-rank dataset has to be sourced/rebuilt from official sources (see §6), or
    obtained directly if this is genuinely the same company's data.

**Since this is an internal tool, "confidence" language must stay honest** — real closing
ranks move year to year and by category/state, so output is "X students got in via this route
last year at this rank" not a guaranteed promise.

---

## 2. Primary user story

> Counsellor is on a call. Student says: "My NEET score is around 510, General category,
> from Maharashtra. I want a government college if possible, budget is flexible for private
> up to ₹60L, otherwise open to abroad."

Tool should return, in one screen:
- **India — govt**: realistic tier (e.g. "at 510 general, AIQ govt is unlikely in round 1;
  state-quota Maharashtra govt colleges below rank X are possible in round 2/mop-up") with the
  actual counselling-round breakdown pulled from real MCC/state timeline data + rank movement
  patterns.
- **India — private/deemed**: colleges realistically reachable at that score/budget from our
  own price list.
- **Abroad**: top 2–3 matches from `products` (vertical=MBBS) filtered by budget ≤ ₹60L,
  sorted by best fit, each showing FMGE pass-rate context and an FMGL 2021 eligibility flag.
- **Counsellor script cues**: what to say next (reuses the existing Playbook "Phase 2:
  Education" talking points, now parameterized with this student's actual numbers).

---

## 3. Inputs (the screener form)

| Field | Type | Notes |
|---|---|---|
| Expected/actual NEET score | int (0–720) | Score, not AIR — AIR isn't known pre-result for prospects. Need a score→AIR estimation step (see §6.3) since real cutoff data is published as AIR, not score. |
| Category | enum: General / OBC / SC / ST / EWS / PwD | Drives which cutoff column to read. |
| Home state | dropdown (28 states + UTs) | Required for state-quota matching; optional for AIQ-only view. |
| Budget (₹ lakhs, total) | int | Used for both India-private and abroad filtering. |
| Preference | enum: India govt only / India private OK / Abroad OK / Open to all | Controls which result sections render and the "how many rounds" logic (only shown when govt is the stated goal and score is borderline). |
| Country preference (optional) | multi-select from `products.country` distinct values | Narrows abroad results. |

---

## 4. Outputs

### 4.1 India — Government colleges
List of colleges where the student's estimated AIR is within reach, tagged by round:
- **Round 1 likely** (comfortably within last year's Round 1 closing rank for that
  category/quota/state, with margin)
- **Round 2 / Mop-up likely** (within Round 2 or Mop-up closing rank, not Round 1)
- **Stray-only** (only reachable in the final stray vacancy round)
- **Not likely this cycle** (below all recorded closing ranks for that profile)

Each row cites the real closing rank(s) it's based on and the year, same as the reference
site's "closing AIR X — verified vs MCC" pattern. No made-up percentages.

### 4.2 Borderline-govt guidance block (triggers when preference = "India govt only" AND
the score sits within a configurable band of the nearest achievable closing rank, e.g.
within 15% above it)

Renders a **round-by-round explainer**, keyed off real MCC/state timeline data:

| Round | What happens | What changes for this student |
|---|---|---|
| AIQ Round 1 | Initial allotment | Likely not allotted at this rank for [state]'s best govt colleges |
| AIQ Round 2 | Upgrades from Round 1 seats | Vacant seats from no-shows/upgrades reduce the effective cutoff — re-check |
| Mop-Up | Remaining AIQ seats opened to all | Best realistic shot for this rank band historically |
| Stray Vacancy | Final round, reporting defaults only | Last resort, availability is unpredictable |
| State counselling (parallel) | Runs simultaneously to AIQ | [Home state]'s own rounds — register separately, don't rely on AIQ alone |

Text is generated from a `counselling_rounds_playbook` reference table (static content,
admin-editable) parameterized with the student's category/state — not literally simulated
per-student (round outcomes are probabilistic; we're setting expectations, not promising).

### 4.3 India — Private / Deemed
Same reachability logic but budget-gated instead of (or in addition to) rank-gated, since
management-quota seats aren't rank-capped. Pulled from an `india_colleges` reference table
(fees, type, notes) — see §5.

### 4.4 Abroad
Filtered against the CRM's own **live `products` table** (vertical = MBBS), not a static
country list:
- Filter: `country` matches preference (if given) AND `budget_min ≤ student.budget ≤ budget_max`
  (see §5.2 — requires extending `products` with structured budget fields).
- Sort: best fit = closest to their stated budget, tie-break by FMGE pass-rate context if we
  store it.
- Each result: name, country, price (as currently stored), plus an **FMGL 2021 eligibility
  flag** (see §4.5).

This is a meaningful shift from the current static `COUNTRIES` array in `MBBSGuide.jsx` —
abroad recommendations become **our actual sellable inventory**, not generic textbook
countries. If a country/college isn't in `products`, it can't be recommended by the tool
(forces the catalog to be the single source of truth — also surfaces gaps: "we get asked
about Philippines a lot but don't have a Philippines product yet").

### 4.5 FMGL 2021 eligibility flag (abroad only)
Reuse the reference site's 5-question logic, but pre-answer what we can from the `products`
row and only ask the counsellor the rest:
1. Minimum 54-month study duration — from `products` (needs a `duration_months` field, see §5.2)
2. Full English-medium instruction — from `products` (`medium` field)
3. Same-institution internship — ask counsellor (varies by student's plan)
4. WDOMS-listed institution — from `products` (`wdoms_listed` boolean, admin-set once per college)
5. NMC/NMC-equivalent recognition — from `products` (`nmc_recognized` boolean)

Verdict: **Meets** / **Does not meet** / **Verify further** (same 3-state output as the
reference site). Flag is informational for the counsellor, not a hard block on recommending.

---

## 5. Data model changes

### 5.1 New table: `india_college_cutoffs`
The core dataset this whole feature depends on. Mirrors what the reference site verifies
against MCC/state PDFs.

```sql
CREATE TABLE india_college_cutoffs (
  id SERIAL PRIMARY KEY,
  college_name VARCHAR(200) NOT NULL,
  college_type VARCHAR(30) NOT NULL,   -- 'central_govt' | 'state_govt' | 'deemed' | 'state_private'
  state VARCHAR(60),                    -- NULL for central institutions (AIIMS etc.)
  quota VARCHAR(30) NOT NULL,           -- 'AIQ' | 'state' | 'management' | 'nri'
  category VARCHAR(10) NOT NULL,        -- 'General' | 'OBC' | 'SC' | 'ST' | 'EWS' | 'PwD'
  round VARCHAR(20) NOT NULL,           -- 'round1' | 'round2' | 'mopup' | 'stray'
  year INT NOT NULL,
  closing_rank INT,                     -- AIR — primary sort/filter key
  closing_score INT,                    -- NEET score if published (not all sources give both)
  annual_fee VARCHAR(60),
  seats INT,
  source_url TEXT,                      -- link to the MCC/state PDF this row was verified against
  source_note TEXT,                     -- e.g. "2024 AIQ Round 2, verified vs MCC counselling brochure"
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX ix_cutoffs_lookup ON india_college_cutoffs (category, quota, year, closing_rank);
CREATE INDEX ix_cutoffs_state ON india_college_cutoffs (state);
```

Every row must carry `source_url`/`source_note` — non-negotiable, this is what makes the tool
trustworthy instead of another set of guessed numbers like the current placeholder data.

### 5.2 Extend `products` table (MBBS abroad + India private/deemed catalog)
Current schema (`backend/app/models.py:114`): `name, country, price (free text), details,
active`. Add structured fields so the screener can actually filter/sort numerically:

```sql
ALTER TABLE products ADD COLUMN IF NOT EXISTS budget_min_lakh INT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS budget_max_lakh INT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS duration_months INT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS medium VARCHAR(60);          -- 'English' | 'English + Russian' etc.
ALTER TABLE products ADD COLUMN IF NOT EXISTS fmge_pass_rate VARCHAR(20);  -- '15-25%' free text, or split min/max ints later
ALTER TABLE products ADD COLUMN IF NOT EXISTS nmc_recognized BOOLEAN DEFAULT true;
ALTER TABLE products ADD COLUMN IF NOT EXISTS wdoms_listed BOOLEAN DEFAULT true;
```

`price` (existing free-text field) stays for display; the new `budget_min_lakh`/
`budget_max_lakh` are what the screener actually filters on. Existing MBBS products need
backfilling with these values once added (admin task, not code).

### 5.3 Reference table: `counselling_rounds_playbook`
Small, mostly-static, admin-editable table backing §4.2's round-by-round explainer —
replaces hardcoding that text into the frontend (as the current `MBBSGuide.jsx` Playbook tab
does). One row per round, generic (not per-student), the API just picks the right rows and
fills in {state} placeholders:

```sql
CREATE TABLE counselling_rounds_playbook (
  id SERIAL PRIMARY KEY,
  round_key VARCHAR(20) NOT NULL,   -- 'round1' | 'round2' | 'mopup' | 'stray' | 'state_parallel'
  round_label VARCHAR(60) NOT NULL,
  typical_window VARCHAR(40),       -- 'July-August' etc.
  what_happens TEXT NOT NULL,
  what_changes_template TEXT NOT NULL,  -- may contain {state}, {category} placeholders
  order_index INT NOT NULL
);
```

### 5.4 India private/deemed college list
Reuse `products` (vertical = MBBS, but these aren't "abroad" — either add a
`kind` enum column to `products` — `'abroad_university' | 'india_private_college' |
'visa_type'` — so one table serves both India-private and abroad, or keep a second small
table `india_private_colleges` mirroring `india_college_cutoffs`'s shape but budget-keyed
instead of rank-keyed. **Recommend the `kind` column on `products`** — less duplication,
consistent with "products = our catalog" framing, and Products admin page (already built)
just needs a type filter added.

---

## 6. Data sourcing plan (the hard part — this is not a coding problem, it's a data-acquisition one)

### 6.1 Where real closing-rank data comes from
- **MCC** (mcc.nic.in) publishes official AIQ round-wise closing rank PDFs after each
  counselling cycle — public, free, but PDF-locked (needs manual/OCR extraction).
- **State counselling authorities** (one per state, e.g. Maharashtra's state CET cell,
  Gujarat's ACPUGMEC, TN's state selection committee) publish their own closing ranks —
  format varies per state, no unified feed.
- **If vincitedupath.com is genuinely the same company** (name overlap: "Vincit EduPath" /
  "Vincit Pathfinders LLP", same MBBS-counselling business) — check internally whether that
  site's verified dataset can just be reused/exported directly instead of re-deriving from
  scratch. This is the fastest path if true. **Needs a direct answer from the user before
  starting §6.2** — don't assume, don't scrape their private data without confirming it's
  the same org's own asset.

### 6.2 Ingestion mechanism
Reuse the existing Excel/CSV import pattern already in the codebase
(`backend/app/services/excel.py`, `backend/app/routers/imports.py` — currently used for lead
imports) as the template: build an equivalent `POST /admin/cutoffs/import` that takes a CSV
with columns matching `india_college_cutoffs`, previews, then commits. Same UX pattern as the
existing Import page, new target table instead of `leads`. Admin-only, per-year re-upload
(cutoffs change every NEET cycle).

### 6.3 Score → AIR estimation
Published cutoffs are in **AIR**, but a counsellor on an early call usually only has an
**expected NEET score** (or an old year's score if re-attempting), not a rank — ranks aren't
known until NTA publishes them alongside results. Need a `neet_score_to_air_estimate(score,
year)` helper using the previous year's official score-vs-rank distribution (NTA publishes a
percentile/rank table each year) — this is an *estimate*, must be labeled as such in the UI
("estimated rank band, not official"). Store as a small lookup table
`neet_score_air_map(year, score, estimated_air_low, estimated_air_high)`, refreshed once a
year when NTA data is available.

### 6.4 Scope decision needed from user
Building a full 28-state, multi-year, all-category dataset is a large one-time data-entry
project. Recommend starting narrow and expanding:
- **Phase 1 data scope**: AIQ only (15% seats, uniform nationwide) + the student's actual
  home state if it's one of the top 3-4 states by lead volume (check `leads.location` /
  existing lead data for which states your students actually come from — build data for
  those first, not all 28).
- **Phase 2**: expand state coverage based on demand.

---

## 7. Backend API design

```
POST /counselling/screen
  body: { score, category, home_state, budget_lakh, preference, country_preference[] }
  → {
      india_govt: [ { college, type, quota, round_tag, closing_rank, closing_score, year, source_url, fee } ],
      india_private: [ { college, fee_range, notes } ],
      india_guidance: { band: "borderline"|"comfortable"|"unlikely", rounds: [ ...from counselling_rounds_playbook... ] } | null,
      abroad: [ { product_id, name, country, price, budget_min_lakh, budget_max_lakh, duration_months, fmge_pass_rate, eligibility: "meets"|"does_not_meet"|"verify_further" } ],
      talking_points: [ ...parameterized strings from the Playbook content... ]
    }

GET  /counselling/cutoffs           (admin — list/filter, for review)
POST /counselling/cutoffs/import    (admin — CSV import, mirrors /import/preview + /import/commit)
GET  /counselling/rounds-playbook   (admin — view/edit round guidance text)
PUT  /counselling/rounds-playbook/:round_key
```

All screener logic server-side (not client-side like the current `runScreener()` in
`MBBSGuide.jsx`) — the dataset shouldn't ship to the browser as a JS bundle, and this lets
admins update cutoffs without a frontend redeploy.

---

## 8. Frontend changes

- `MBBSGuide.jsx` Screener tab: replace local `runScreener()` + static `COUNTRIES`/
  `INDIA_GOVT` arrays with a call to `POST /counselling/screen`. Keep the existing UI
  shell/styling — just swap the data source.
- Add `home_state` and `country_preference` inputs to the screener form (currently only has
  score/budget/category).
- India results: add round-tag badges (Round 1 / Round 2 / Mop-up / Stray / Not likely) and a
  "verified vs [source]" citation per row, matching the reference site's trust pattern.
- Borderline-govt guidance block: new UI section, renders the round-by-round table from
  `india_guidance.rounds`.
- Abroad results: swap static country cards for `products`-backed cards, add the FMGL
  eligibility badge.
- New admin page (or extend existing Products page): manage `india_college_cutoffs` (CSV
  import) and `counselling_rounds_playbook` (inline edit, same pattern as StageManager).

---

## 9. Phased rollout

1. **Phase 0 (done)**: static UI shell shipped (`MBBSGuide.jsx`, current state) — placeholder
   data, no backend.
2. **Phase 1**: confirm data source (§6.1 — same-company question), build
   `india_college_cutoffs` + `products` extension migrations, build CSV import endpoint,
   load AIQ-only + top 3-4 home states for the most recent NEET year.
3. **Phase 2**: build `POST /counselling/screen` with real India-govt + India-private logic
   (no abroad yet), swap frontend Screener tab to call it.
4. **Phase 3**: add abroad matching against extended `products`, FMGL eligibility flag, wire
   into frontend.
5. **Phase 4**: borderline-govt round-by-round guidance block + `counselling_rounds_playbook`
   admin editor.
6. **Phase 5**: expand state/year coverage based on real usage/demand.

---

## 10. Open questions for the user (answer before Phase 1 starts)

1. **Is vincitedupath.com the same company's own data/site?** If yes — can that verified
   closing-rank dataset be exported/reused directly instead of rebuilding from MCC/state PDFs
   from scratch? This changes the entire timeline of §6.
2. **Which states to prioritize first** for state-quota data — pull from actual lead data
   (`leads.location`) once decided, or do you already know the top states your students
   come from?
3. **Who maintains this data going forward?** Cutoffs change every NEET cycle (~annually) —
   is there a team member who owns re-uploading the CSV each year, or should this be a
   recurring task assigned now?
4. **Products catalog backfill** — who fills in the new `budget_min_lakh`/`budget_max_lakh`/
   `duration_months`/`medium`/`nmc_recognized`/`wdoms_listed` fields for existing MBBS
   products? Needed before abroad matching (§4.4) can work at all.
