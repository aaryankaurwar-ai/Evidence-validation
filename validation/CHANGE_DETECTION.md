# Evidence Change Detection & Re-Validation Queue

Backend-only feature that watches evidence documents already uploaded to
SharePoint, detects when one is actually changed, and queues that row for
re-validation — without any frontend.

---

## 1. Why this exists

Originally, evidence validation was **batch and manual**: an auditor uploaded
links across many RCM rows, then clicked a **Validate** button which ran the AI
validator over the whole sheet (`/rcm/{rcm_name}/validate` in `main.py`).

The new approach is **per-row and reactive**. Two triggers replace the single
batch button:

| Trigger | Who handles it | Where |
|---|---|---|
| A link is uploaded into a row | Upload-time validation | `upload_rcm_evidence` (existing) |
| A document **already uploaded** is later changed on SharePoint | **This feature** | `validation/change_detector.py` |

This document covers the second trigger only: *capturing changes to documents
through metadata, after some time, and feeding the changed rows to the row
validation process.*

---

## 2. The core idea: detect changes via `cTag`

Microsoft Graph returns several change signals on a `driveItem`. We use **`cTag`**:

| Field | Changes when… | Used? |
|---|---|---|
| `cTag` | the file's **binary content** changes | ✅ primary signal |
| `eTag` | content **or** metadata (rename/move) changes | ❌ too noisy |
| `lastModifiedDateTime` | any modification; also clock-sensitive | stored for reference only |

So a different `cTag` means the auditor genuinely **replaced or edited** the
evidence document — not merely renamed or moved it. That is exactly the event we
want to re-validate on.

The detector stores each file's `cTag` as a **baseline** in `metadata.json`.
On every pass it re-fetches the live `cTag` and compares. Different → change.

---

## 3. Architecture: Producer / Consumer

The feature is deliberately split into two decoupled halves that communicate
**only** through a queue in `metadata.json`. Neither half imports the other.

```
                        SharePoint (Microsoft Graph)
                                  │  GET /drive/items/{id}  → cTag
                                  ▼
   ┌───────────────────────────────────────────────┐
   │ PRODUCER  validation/change_detector.py        │
   │  • sweep every evidence mapping                │
   │  • compare live cTag vs stored baseline        │
   │  • on change → enqueue_revalidation(...)       │
   │  • refresh the stored baseline                 │
   └───────────────────────────────────────────────┘
                                  │ writes "pending" entries
                                  ▼
   ┌───────────────────────────────────────────────┐
   │ metadata.json → "revalidation_queue": [ ... ]  │   ← shared boundary
   └───────────────────────────────────────────────┘
                                  │ reads "pending" entries
                                  ▼
   ┌───────────────────────────────────────────────┐
   │ CONSUMER  (the row-validation process)         │
   │  • get_revalidation_queue("pending")           │
   │  • validate each row                           │
   │  • mark_revalidation_done(id, label)           │
   └───────────────────────────────────────────────┘
```

- **Producer** = this feature's deliverable (change detection).
- **Consumer** = the separate row-validation process, owned by another developer.

---

## 4. The hand-off contract

### Queue entry shape

Each change produces one entry under `metadata.json → "revalidation_queue"`:

```json
{
  "id": "f3c2a8e0-…",                       // unique id (uuid4)
  "audit_id": "FY2025-Q2-Internal-Audit",
  "rcm_id": "RCM-Access-Controls-Q2",
  "row_number": 7,                          // the RCM row to re-validate
  "control_id": "CTRL-101",
  "uploaded_by": "rajan@company.com",
  "changed_files": [                        // FULL info for each changed document
    {
      "sharepoint_file_id": "01ABC…",
      "file_name": "access-review.pdf",
      "shareable_link": "https://…/share/…",   // feed straight to evidence extractor
      "web_url": "https://…/web/…",            // open in browser
      "download_url": "https://…",             // short-lived direct download (Graph)
      "old_cTag": "\"c:{…},1\"",               // before the change
      "new_cTag": "\"c:{…},2\"",               // after the change (proof)
      "last_modified": "2026-06-18T09:00:00Z",
      "last_modified_by": "Rajan Mehta",       // who changed it
      "size": 20480
    }
  ],
  "old_cTag": "\"c:{…},1\"",                // first changed file's, for quick reference
  "new_cTag": "\"c:{…},2\"",
  "status": "pending",                      // consumer flips to "done"
  "detected_at": "2026-06-17T11:24:31",
  "processed_at": null,
  "result_label": null
}
```

> **`changed_files` carries the full descriptive info of each changed document**
> — id, name, shareable link, web URL, download URL, old/new `cTag`, last-modified
> time, who modified it, and size. The consumer can locate, download, and validate
> the changed file directly from this, without calling back into the detector.
> `shareable_link` is the durable handle — pass it to
> `validation/evidence_extractor.extract_evidence_text(...)`. `download_url` is a
> convenience but can expire, so prefer `shareable_link`.

The workbook path for writing results back is derivable from the entry:

```
Master Folder/Users/{uploaded_by}/{audit_id}/{rcm_id}/{rcm_id}.xlsx
```

### Consumer

The consumer is implemented as **`validation/revalidation_worker.py`** — it
drains the queue, re-validates each changed row with the integrated GPT-5
validator, writes the verdict into the RCM workbook (columns 45/46) and
`metadata.json`, and marks each job `done`. Run it alongside the detector:

```bash
python3 -m validation.revalidation_worker            # process pending jobs
python3 -m validation.revalidation_worker --dry-run  # score + log, no write-back
```

Under the hood it uses only the queue's public functions plus the integrated
validator:

```python
from database.metadata_store import get_revalidation_queue, mark_revalidation_done
from validation.evidence_extractor import extract_evidence_text   # SharePoint → text
from validation.rcm_validator import parse_rcm, validate_row      # GPT-5 engine

for job in get_revalidation_queue("pending"):
    # job["audit_id"], job["rcm_id"], job["row_number"] → which row to validate
    # changed_files[i]["shareable_link"] → feed to extract_evidence_text(...)
    ...
    mark_revalidation_done(job["id"], result_label="Valid")
```

`done` entries are retained as an audit trail (what changed, when, and the
resulting verdict).

---

## 5. API reference

### `database/metadata_store.py`

| Function | Purpose |
|---|---|
| `set_rcm_evidence_mapping(..., cTag=None, last_modified=None)` | Now also stores the change-detection baseline at upload time. Backward compatible. |
| `update_mapping_change_state(audit_id, rcm_id, file_id, cTag=None, last_modified=None)` | Refresh a file's stored baseline after a check/re-validation. |
| `get_all_rcm_evidence_mappings()` | Return every evidence mapping across all audits/RCMs (the detector's sweep input). |
| `enqueue_revalidation(audit_id, rcm_id, row_number, control_id, changed_files, old_cTag, new_cTag, uploaded_by)` | Append (or de-dup-update) a `pending` queue entry. Returns the entry id. |
| `get_revalidation_queue(status="pending")` | Return queue entries; `status=None` returns all. |
| `mark_revalidation_done(entry_id, result_label=None)` | Flip an entry to `done`. Returns `True` if found. |

### `validation/change_detector.py`

| Function | Purpose |
|---|---|
| `run(seed_only=False, dry_run=False)` | One detection pass. Returns the list of enqueued entry ids. |
| `main(argv=None)` | CLI entry point. |

---

## 6. Running it

```bash
# 1) FIRST TIME ONLY — record current cTag baselines, enqueue nothing.
#    Run this once so existing files aren't treated as "changed".
python3 -m validation.change_detector --seed-only

# 2) PREVIEW — show which rows changed, but don't enqueue.
python3 -m validation.change_detector --dry-run

# 3) NORMAL — detect changes and enqueue them. Put on a cron:
#    */10 * * * *  cd /path/to/app && venv/bin/python -m validation.change_detector
python3 -m validation.change_detector
```

The chosen runner is a **standalone script on a schedule** (cron / Task
Scheduler), independent of the FastAPI app — easy to test and operate in
isolation.

### Sample output

```
[INFO] Enqueued re-validation: RCM-Access-Controls-Q2 row 7 (queue id f3c2a8e0-…)
[INFO] Pass complete — files checked: 34, missing/deleted: 6, local-fallback skipped: 18, changed rows: 1, enqueued: 1
```

---

## 7. Detection logic & edge cases

For every RCM row (a row may map to several evidence files):

1. **Local-fallback mappings are skipped** before any network call. The offline
   upload path stores a `/temp/uploads/...` link with a random uuid id that never
   existed in SharePoint; querying Graph for those only produces noise.
2. For each remaining file, fetch live metadata.
   - **404 → "missing"**: the file was deleted/replaced on SharePoint. Skipped,
     counted, no warning spam.
3. Compare baselines:
   - **Baseline is `None` (new, never seen)** → the upload-time validation already
     covered it, so the baseline is **seeded silently and never enqueued**. This
     prevents a first-run flood.
   - **Baseline exists and differs** → genuine change to an already-validated
     document → **enqueue** + refresh baseline.
4. **De-duplication**: if a `pending` entry already exists for the same
   audit/rcm/row, its details are updated in place instead of adding a duplicate.
5. **Baseline refresh after enqueue** ensures the same change is not enqueued
   again on the next pass.

### Mode summary

| Mode | Seeds baselines | Enqueues |
|---|---|---|
| `--seed-only` | ✅ | ❌ |
| `--dry-run` | ❌ | ❌ (logs only) |
| (normal) | ✅ | ✅ |

---

## 8. Files in this feature

| File | Change |
|---|---|
| `validation/change_detector.py` | **New.** Producer: detect changes, enqueue rows. |
| `validation/revalidation_worker.py` | **New.** Consumer: drain the queue, re-validate, write back to workbook + metadata. |
| `validation/rcm_validator.py` | **New.** Integrated GPT-5 validator (vendored from the colleague's `rcm_validator.py`): `parse_rcm` + `LLMClient` + a drop-in `validate_row`. |
| `database/metadata_store.py` | **Modified.** Added `cTag`/`last_modified` to mappings, plus the queue functions (`enqueue_revalidation`, `get_revalidation_queue`, `mark_revalidation_done`, `update_mapping_change_state`, `get_all_rcm_evidence_mappings`). |
| `main.py` | **Modified.** Batch validator now imports `validate_row` from `validation.rcm_validator` (GPT-5) instead of the retired `ai_validator`. |
| `.env.example`, `requirements.txt` | **Modified.** Azure GPT-5 keys; `openai>=1.40`. |
| `metadata.json` | Gains a `revalidation_queue` list and `cTag`/`last_modified`/`last_checked` fields on each evidence mapping at runtime. |

No frontend changes.

### Validator integration

The change-detection trigger (this feature) and the GPT-5 validator brought by
the colleague are joined at the queue:

```
change_detector  →  revalidation_queue  →  revalidation_worker
 (SharePoint cTag)    (metadata.json)        │
                                             ├─ rcm_validator.parse_rcm   (robust column detection)
                                             ├─ evidence_extractor        (SharePoint share-link → text)
                                             └─ rcm_validator.validate_row (GPT-5 scoring)
```

The colleague's Google-Drive evidence fetcher and file-vs-file change detection
were **not** used — they are superseded by this app's SharePoint evidence
extractor and `cTag` detector. Only the robust Excel parser and the GPT-5
scoring engine were adopted, and the GPT-5 prompt was extended to return the
app's richer result fields (`key_findings`, matched/missing/extra elements).

---

## 9. Open / future items

- **Optional `workbook_path` field** on queue entries — currently the consumer
  derives the path from `uploaded_by`/`audit_id`/`rcm_id`; an explicit field can
  be added if preferred.
- **Capture `cTag` at upload time** — the Graph `PUT` response in
  `upload_rcm_evidence` already returns `cTag`; passing it into
  `set_rcm_evidence_mapping` would remove the need for an initial `--seed-only`
  pass.
- **Real-time option** — Graph change notifications (webhooks) + `/delta` could
  replace polling later, at the cost of a public HTTPS endpoint and subscription
  renewal. Polling was chosen for simplicity and zero extra infrastructure.

---

## 10. FAQ

**Q: What approach did we adopt?**
A polling-based, producer/consumer design. A standalone script
(`change_detector.py`) runs on a schedule, checks each evidence file's metadata
on SharePoint, and when a document has changed it drops a `pending` job into a
queue in `metadata.json`. A separate row-validation process reads that queue and
validates. The two halves never call each other — they only share the queue.

**Q: How do we detect that a document changed?**
Via Microsoft Graph's `cTag` on the file. `cTag` changes only when the file's
*content* changes (not on rename/move). We store each file's `cTag` as a
baseline and compare it on every pass — a different `cTag` means the auditor
edited/replaced the evidence.

**Q: Why polling and not real-time webhooks?**
The task was "capture changes after some time through metadata" — polling fits
that and needs zero extra infrastructure. Real-time (Graph change
notifications/webhooks) is possible later but needs a public HTTPS endpoint and
subscription renewal, so it was deferred.

**Q: Why a queue instead of validating in the detector?**
To keep the two responsibilities decoupled. Change detection and row validation
are owned by different developers. The queue lets each side ship independently —
the detector produces signals, the validator consumes them.

**Q: What info does the row-validation process receive?**
For each changed row: `audit_id`, `rcm_id`, `row_number`, `control_id`, and a
`changed_files` list where every entry carries the full document info —
`shareable_link`, `web_url`, `download_url`, old/new `cTag`, last-modified time,
who changed it, and size. Enough to fetch and validate the file directly.

**Q: How does the consumer use it?**
Three steps: `get_revalidation_queue("pending")` → validate each row (using the
`shareable_link` from `changed_files`) → `mark_revalidation_done(id, label)`.
Done jobs remain as an audit trail.

**Q: Why is it backend-only?**
Per the requirement — no UI. It's a CLI script meant to run on a cron, plus
functions in the metadata store. Nothing renders to a frontend.

**Q: Won't it re-validate everything on the first run / spam the queue?**
No. A brand-new file (no baseline) is seeded silently, never enqueued — only a
change to an *already-seen* document enqueues. Duplicate detections for the same
row update the existing entry instead of piling up.
