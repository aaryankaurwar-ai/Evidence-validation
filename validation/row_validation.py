# Shared single-row validation core.
#
# Used by BOTH triggers so they always produce identical results:
#   • on upload  → main.py upload_rcm_evidence (validate a row right after upload)
#   • on change  → validation.revalidation_worker (re-validate a changed row)
#
# A "row result" dict produced here has a stable schema that is written to the
# workbook (columns 45/46) and merged into metadata.json (rcm_validation_results).

import logging
from collections import defaultdict

from validation.evidence_extractor import extract_evidence_text
from validation.rcm_validator import parse_rcm, validate_row
from parsers.excel_parser import parse_audit_excel
from database.metadata_store import (
    get_rcm_evidence_mappings,
    get_validation_results,
    save_validation_results,
)

logger = logging.getLogger("complieaze-row-validation")

# Two NEW columns appended after the RCM template's existing data (which runs
# through column 53 / BA). Columns 45/46 are the template's TOD columns — we must
# NOT overwrite those. 54 = BB, 55 = BC.
STATUS_COLUMN = 54   # "AI Validation Status"
REMARKS_COLUMN = 55  # "AI Validation Remarks"
HEADER_ROW = 5       # RCM template header row (data starts at row 6)
STATUS_HEADER = "AI Validation Status"
REMARKS_HEADER = "AI Validation Remarks"

STATUS_LABEL = {
    "matched": "Valid",
    "partial_match": "Partially Valid",
    "mismatched": "Not Valid",
    "skipped": "Skipped",
    "error": "Error",
}


def get_row_test_texts(local_xlsx_path: str) -> dict:
    """Return {row_number: (suggestive_test, test_procedure)} for a workbook.

    Both parsers key on absolute physical sheet rows (== the app's row_number).
    The app parser guarantees coverage of every row_number; parse_rcm overrides
    with its robust header-based column detection where it has the row.
    """
    texts: dict = {}
    try:
        for r in parse_audit_excel(local_xlsx_path):
            texts[r["excel_row"]] = (r.get("suggestive_test", ""), r.get("test_procedure", ""))
    except Exception as e:
        logger.error(f"app parser failed on {local_xlsx_path}: {e}")
    try:
        for r in parse_rcm(local_xlsx_path):
            texts[r.row_index] = (r.suggestive_test, r.test_procedure)
    except Exception as e:
        logger.error(f"parse_rcm failed on {local_xlsx_path}: {e}")
    return texts


def validate_row_evidence(audit_id: str, rcm_id: str, row_number: int,
                          suggestive_test: str, test_procedure: str = "") -> dict:
    """Validate one RCM row against ALL evidence files mapped to it. Returns a
    row-result dict with the stable schema used for write-back and persistence."""
    row_mappings = [m for m in get_rcm_evidence_mappings(audit_id, rcm_id)
                    if m.get("row_number") == row_number]
    evidence_files = [m["evidence_file_name"] for m in row_mappings]

    base = {"row_number": row_number, "suggestive_test": suggestive_test,
            "evidence_files": evidence_files, "revalidated": False}

    if not row_mappings or not suggestive_test:
        reason = "No evidence uploaded" if not row_mappings else "No 'Suggestive Test Performed' text"
        return {**base, "status": "skipped", "label": "Skipped", "score": None,
                "remarks": reason, "detail": None}

    texts, errors = [], []
    for m in row_mappings:
        ex = extract_evidence_text(m.get("shareable_link", ""))
        if ex["success"]:
            texts.append(f"--- {ex['file_name']} ---\n{ex['text']}")
        else:
            errors.append(f"{m.get('evidence_file_name', 'file')}: {ex['error']}")

    if not texts:
        return {**base, "status": "error", "label": "Error", "score": None,
                "remarks": "Could not read evidence: " + "; ".join(errors), "detail": None}

    ai = validate_row(suggestive_test, "\n\n".join(texts), control_description=test_procedure or None)
    if not ai.get("success"):
        return {**base, "status": "error", "label": "Error", "score": None,
                "remarks": ai.get("error", "Validation failed"), "detail": None}

    status = ai["match_status"]
    return {
        **base,
        "status": status,
        "label": STATUS_LABEL.get(status, "Not Valid"),
        "score": round(ai["match_score"], 2),
        "remarks": ai.get("reasoning", ""),
        "detail": {
            "key_findings": ai.get("key_findings", []),
            "matched_elements": ai.get("matched_elements", ""),
            "missing_elements": ai.get("missing_elements", ""),
            "extra_elements": ai.get("extra_elements", ""),
        },
    }


def write_result_to_sheet(sheet, result: dict) -> None:
    """Write a row-result's verdict into the two AI-validation columns for
    result['row_number'], adding the column headers on first use."""
    # Label the new columns once (only if their header cell is still blank).
    if not sheet.cell(row=HEADER_ROW, column=STATUS_COLUMN).value:
        sheet.cell(row=HEADER_ROW, column=STATUS_COLUMN).value = STATUS_HEADER
    if not sheet.cell(row=HEADER_ROW, column=REMARKS_COLUMN).value:
        sheet.cell(row=HEADER_ROW, column=REMARKS_COLUMN).value = REMARKS_HEADER

    row_number = result["row_number"]
    sheet.cell(row=row_number, column=STATUS_COLUMN).value = result["label"]
    score = result.get("score")
    remarks = result.get("remarks", "") or ""
    sheet.cell(row=row_number, column=REMARKS_COLUMN).value = (
        f"[{score}] {remarks}" if score is not None else remarks)


def merge_row_results(audit_id: str, rcm_id: str, row_results: list) -> None:
    """Merge one or more row results into the saved validation run for the RCM,
    so the validator view reflects them without a full re-run."""
    saved = get_validation_results(audit_id, rcm_id) or {"summary": {}, "results": []}
    by_row = {r["row_number"]: r for r in row_results}
    results = [r for r in saved.get("results", []) if r.get("row_number") not in by_row]
    results.extend(row_results)
    results.sort(key=lambda r: r.get("row_number", 0))

    counts = defaultdict(int)
    for r in results:
        counts[r["status"]] += 1
    summary = {
        "total_evaluated": counts["matched"] + counts["partial_match"] + counts["mismatched"],
        "valid": counts["matched"],
        "partially_valid": counts["partial_match"],
        "not_valid": counts["mismatched"],
        "skipped": counts["skipped"],
        "error": counts["error"],
    }
    save_validation_results(audit_id, rcm_id, summary, results)
