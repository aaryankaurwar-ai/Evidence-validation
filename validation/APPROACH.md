# Real-Time Evidence Validation — Why This Approach

A plain-language overview of *why* the validation system was redesigned, what it
does now, and the real-world audit problem it solves. For the technical detail of
the change-detection half, see [CHANGE_DETECTION.md](CHANGE_DETECTION.md).

---

## The problem with the old way

The original flow was **batch and manual**:

1. An auditor uploaded evidence across many RCM rows.
2. A human clicked **Validate**, which re-checked the *entire* sheet at once.

Two weaknesses fell out of this:

- **Nothing happened until someone clicked.** Evidence could sit unvalidated for
  days, and validation was an explicit, all-or-nothing chore.
- **It was blind to changes.** Once a row was validated, the system had no idea
  if the underlying evidence document was *later* edited or swapped. The "Valid"
  stamp could silently go stale while still showing green.

---

## What the new approach adds — two triggers

Instead of one manual, whole-sheet button, validation is now **per-row and
automatic**, driven by two independent triggers.

### 1. Row validation on upload

The moment an auditor drops an evidence file onto a row, **that one row is
validated immediately** and the verdict is written straight into the workbook
(columns *AI Validation Status* / *AI Validation Remarks*). No button, no
waiting, no whole-sheet re-run. Each row validates independently, in real time,
as evidence arrives.

*Implemented in `main.py` (`upload_rcm_evidence`), using the shared validation
core in `validation/row_validation.py`.*

### 2. Change detection via `cTag`

Microsoft Graph gives every SharePoint file a **`cTag`** — a fingerprint that
changes **only when the file's content changes** (not on rename or move). The
system stores each evidence file's `cTag` at validation time. A background job
periodically compares the live `cTag` against the stored one:

- **Same `cTag`** → nothing changed → skip.
- **Different `cTag`** → the document was edited or replaced → that row is queued
  and **automatically re-validated** against the new content.

*Implemented in `validation/change_detector.py` (detect + enqueue) and
`validation/revalidation_worker.py` (re-validate + write back).*

---

## The real-world audit use case

Picture a live compliance audit:

1. An auditor uploads `access-review-Q2.pdf` as evidence for control CTRL-101.
   It validates → **Valid**. Good.
2. A week later, someone **opens that same file in SharePoint and edits it** —
   corrects a date, removes a sampled user, or replaces it with a weaker
   version. The link in the RCM is unchanged, so nothing *looks* different. The
   row still says **Valid**.
3. **This is exactly the gap the old system missed.** A stale "Valid" on
   evidence that no longer supports the test is an audit-integrity problem — the
   workpaper now claims something the evidence no longer proves.
4. With `cTag` detection, the system notices the content changed,
   **automatically re-validates against the new content**, and updates the
   verdict. If the edit weakened the evidence, the row flips to **Partially
   Valid / Not Valid** on its own — nobody had to remember to re-check.

---

## Old vs. new at a glance

| | Old | New |
|---|---|---|
| When validation runs | manual click | automatically, on upload |
| Scope of a run | the whole sheet | just the affected row |
| Aware of later edits | ❌ no | ✅ yes, via `cTag` |
| Risk of a stale "Valid" | high | eliminated |

---

## The core idea in one line

Evidence in an audit isn't static — auditors update, correct, and replace
documents throughout an engagement. **This approach keeps every row's validation
verdict continuously in sync with the actual current content of its evidence,
instead of being a one-time snapshot that quietly rots.**

> Analogy: the old way took a *photo* of your evidence once and trusted it
> forever. The new way is a *live feed* that re-checks whenever the evidence
> actually changes.

---

## How the pieces fit together

```
  Auditor uploads evidence to a row
            │
            ▼
  upload_rcm_evidence ──► validate that row now ──► write AI columns + save result
            │                  (row_validation.py · GPT-5)
            │
            ▼
  cTag baseline stored per evidence file
            │
            │   ... later, the document is edited on SharePoint ...
            ▼
  change_detector  ──► cTag differs ──► enqueue row in revalidation_queue
            │
            ▼
  revalidation_worker ──► re-validate that row ──► update AI columns + result
```

Both paths share one validation engine (`validation/rcm_validator.py`, GPT-5 via
Azure) and one row-validation core (`validation/row_validation.py`), so an
on-upload verdict and an on-change verdict are always produced the same way.
