# RCM Evidence Validator

Validates **Risk Control Matrix (RCM)** Excel files by checking, for each test row,
whether the linked **evidence document actually supports the stated test**.

For every row it compares:

| Column | What it is |
|--------|-----------|
| **Suggestive Test Performed** | What the auditor says they did |
| **Evidence** | A link (Google Drive / Docs / Sheets) to the proof document |

The tool opens each evidence link, extracts the document text, and asks **GPT-5**
(Azure OpenAI) how well the document supports the stated test. The result is one of:

- ✅ **matched** — evidence clearly demonstrates the described test
- ⚠️ **partial** — related, but key elements missing/weak
- ❌ **unmatched** — unrelated, contradictory, or does not demonstrate the test

---

## Two modes

| Mode | Purpose |
|------|---------|
| **validate** | Validate **every** test row in a single file. |
| **revalidate** | Compare a *revised* file against a *baseline*, find rows whose `Suggestive Test Performed` or `Evidence` changed, and validate **only those affected rows**. |

---

## 1. Prerequisites

- **Python 3.10+**
- Python packages: `openpyxl`, `requests`, `pymupdf` (PDF text), `python-docx` (Word docs), `openai` (Azure GPT-5 client)

Install anything missing:

```bash
pip install openpyxl requests pymupdf python-docx openai
```

- The evidence links must be **shared / accessible** (the Google Drive/Docs/Sheets files
  need "anyone with the link" access, or be otherwise reachable).

---

## 2. Credentials (already configured)

GPT-5 (Azure OpenAI) credentials are stored once in a **`.env`** file next to the script
and loaded automatically — **you do not set environment variables every time.**

`.env` contents:

```ini
AZURE_OPENAI_API_KEY=<your-key>
AZURE_OPENAI_ENDPOINT=https://<your-resource>.openai.azure.com/
AZURE_OPENAI_DEPLOYMENT=gpt-5
AZURE_OPENAI_API_VERSION=2025-01-01-preview
```

To change a credential later, just **edit `.env`** — no code changes needed.

> ⚠️ **Security:** `.env` holds your API key in plain text. Keep it private. If this
> folder is ever put under git, add `.env` to `.gitignore`.

### Using OpenAI directly or a gateway instead of Azure

The script also supports standard OpenAI. Put these in `.env` instead:

```ini
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-5            # optional, defaults to gpt-5
OPENAI_BASE_URL=...           # optional, for OpenAI-compatible gateways/proxies
```

(If both Azure and OpenAI keys are present, Azure is used.)

---

## 3. How to run

```bash
cd /home/dataeaze/EVS_bot
```

### Full validation — every row of one file

```bash
python3 rcm_validator.py validate "Reimbuersement Policy (1).xlsx"
```

### Incremental re-validation — only changed rows

```bash
python3 rcm_validator.py revalidate \
  --baseline "rcm_test.xlsx" \
  --revised  "Reimbuersement Policy (1).xlsx"
```

- `--baseline` = the original file
- `--revised`  = the newer / edited file

### Choose the report filename

```bash
python3 rcm_validator.py validate "Reimbuersement Policy (1).xlsx" --out my_report.csv
```

### See all options

```bash
python3 rcm_validator.py -h
python3 rcm_validator.py validate -h
python3 rcm_validator.py revalidate -h
```

---

## 4. Where to see the output

**1. Terminal** — live progress per row, then a summary:

```
[REVALIDATE] 1/3 row 8 (Sr 1, Ctrl 1) ... MATCHED
...
======================================================================
INCREMENTAL RE-VALIDATION — Reimbuersement Policy (1).xlsx (3 of 9 rows validated)
======================================================================
Rows validated : 3
  MATCHED      : 3
  PARTIAL      : 0
  UNMATCHED    : 0
```

**2. CSV report** (in the project folder) — full per-row detail. Default names:

| Command | Default report |
|---------|----------------|
| `validate`   | `validation_report.csv` |
| `revalidate` | `revalidation_report.csv` |

CSV columns:

| Column | Meaning |
|--------|---------|
| `row_index` | Row number in the sheet |
| `sr_no`, `control_no` | Identifiers carried from the RCM |
| `score` | matched / partial / unmatched / error |
| `reasoning` | GPT-5's explanation of the score |
| `evidence_link` | The link that was opened |
| `evidence_chars` | Characters of text extracted from the document |
| `evidence_error` | Any problem fetching the evidence (blank if OK) |
| `suggestive_test` | The stated test text |

Open the CSV in Excel or any spreadsheet tool.

---

## 5. Test without using GPT-5 (no API cost)

Runs the full pipeline (parsing, link download, change detection) with a simple
keyword-overlap stub instead of the LLM:

```bash
LLM_DRY_RUN=1 python3 rcm_validator.py revalidate \
  --baseline "rcm_test.xlsx" \
  --revised  "Reimbuersement Policy (1).xlsx"
```

---

## 6. How it works (under the hood)

1. **Parse Excel** — auto-detects the `Suggestive Test Performed`, `Evidence`,
   `Sr No`, `Control#`, and `Test Procedure` columns by their header text, so it
   works even when columns sit in different positions across files.
2. **Fetch evidence** — opens each Evidence link and extracts text:
   - Google Drive files → downloaded; **PDF** (PyMuPDF), **Word** (.docx), **Excel** (.xlsx), CSV/text supported
   - Google **Docs** → exported as text
   - Google **Sheets** → exported as CSV
   - Generic URLs → fetched and text-extracted
   - Downloads are **cached** per link, so repeated links aren't re-fetched.
3. **Change detection** (`revalidate` only) — aligns each revised row to the baseline
   by a stable identity (`Control#` + baseline `Test Procedure`). A row is re-validated
   if it is **new** or if its `Suggestive Test Performed` / `Evidence` content **changed**.
4. **Score with GPT-5** — sends the stated test + the evidence text to the model,
   which returns `matched` / `partial` / `unmatched` plus a short reason.
5. **Report** — prints a summary and writes the CSV.

---

## 7. Notes & limitations

- **Image-only evidence** (scanned screenshots with no text layer) yields no extractable
  text; such rows are flagged in `evidence_error` and generally score as unmatched. (OCR
  is not enabled.)
- **Evidence text is truncated** to ~12,000 characters before being sent to GPT-5.
- **Inaccessible links** (permissions removed, deleted files) are recorded in
  `evidence_error` and scored conservatively.
- A **full run makes one API call per row**, so large files take several minutes. To run
  in the background and watch progress:
  ```bash
  python3 rcm_validator.py validate "Reimbuersement Policy (1).xlsx" > run.log 2>&1 &
  tail -f run.log
  ```

---

## 8. Troubleshooting

| Problem | Fix |
|---------|-----|
| `No LLM credentials found` | Check `.env` exists next to `rcm_validator.py` and has the Azure/OpenAI keys. |
| `could not locate column(s)` | The sheet's headers differ from expected; confirm it has `Suggestive Test Performed` and `Evidence` columns. |
| `evidence_error` filled for many rows | The evidence links aren't publicly shared — grant "anyone with the link" access. |
| Run is slow | Normal — one GPT-5 call per row. Use `revalidate` to validate only changed rows. |
