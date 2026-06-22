

from __future__ import annotations

import argparse
import csv
import io
import json
import os
import re
import sys
from dataclasses import dataclass, field, asdict
from typing import Optional

import openpyxl
import requests


# ----------------------------------------------------------------------------
# .env auto-loader (so credentials are stored once, never re-entered)
# ----------------------------------------------------------------------------

def load_dotenv(path: Optional[str] = None) -> None:
    """
    Load KEY=VALUE pairs from a .env file (next to this script by default) into
    os.environ. Existing environment variables are NOT overwritten, so you can
    still override any value on the command line. No external dependency needed.
    """
    if path is None:
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
    if not os.path.exists(path):
        return
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, value = line.partition("=")
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = value


load_dotenv()

# ----------------------------------------------------------------------------
# Configuration
# ----------------------------------------------------------------------------

# Exact header labels to locate (case-insensitive, whitespace-normalised).
HDR_SUGGESTIVE_TEST = "suggestive test performed"
HDR_EVIDENCE = "evidence"
HDR_SR_NO = "sr no"
HDR_CONTROL_NO = "control#"
HDR_TEST_PROCEDURE = "test procedure"   # the *baseline* procedure (stable row identity)

VALID_SCORES = {"matched", "partial", "unmatched"}

HTTP_TIMEOUT = 60
USER_AGENT = "Mozilla/5.0 (RCM-Validator)"


# ----------------------------------------------------------------------------
# Data model
# ----------------------------------------------------------------------------

@dataclass
class TestRow:
    row_index: int                  # 1-based row number in the sheet
    sr_no: str = ""                 # forward-filled "Sr No"
    control_no: str = ""            # forward-filled "Control #"
    test_procedure: str = ""        # baseline test procedure (stable identity)
    suggestive_test: str = ""       # "Suggestive Test Performed"
    evidence_link: str = ""         # URL from the Evidence column (hyperlink or text)

    def identity_key(self) -> str:
        """Stable key used to align the same logical row across two files."""
        return _norm(f"{self.control_no}||{self.test_procedure}")

    def content_signature(self) -> str:
        """What we treat as 'the validated content'. A change here => re-validate."""
        return _norm(f"{self.suggestive_test}||{self.evidence_link}")


@dataclass
class ValidationResult:
    row: TestRow
    score: str = "unmatched"        # matched | partial | unmatched | error
    reasoning: str = ""
    evidence_chars: int = 0
    evidence_error: str = ""

    def to_record(self) -> dict:
        return {
            "row_index": self.row.row_index,
            "sr_no": self.row.sr_no,
            "control_no": self.row.control_no,
            "score": self.score,
            "reasoning": self.reasoning,
            "evidence_link": self.row.evidence_link,
            "evidence_chars": self.evidence_chars,
            "evidence_error": self.evidence_error,
            "suggestive_test": self.row.suggestive_test,
        }


# ----------------------------------------------------------------------------
# Helpers
# ----------------------------------------------------------------------------

def _norm(s: Optional[str]) -> str:
    if s is None:
        return ""
    return re.sub(r"\s+", " ", str(s)).strip().lower()


def _cell_text(value) -> str:
    if value is None:
        return ""
    return str(value).strip()


# ----------------------------------------------------------------------------
# Excel parsing
# ----------------------------------------------------------------------------

def _find_columns(ws, header_scan_rows: range) -> dict:
    """
    Locate columns by their header label. RCM headers are spread across a few
    merged header rows (typically rows 4-6), so we concatenate the candidate
    header cells per column and match by substring.
    Returns a dict mapping a logical name -> 1-based column index.
    """
    wanted = {
        "suggestive_test": HDR_SUGGESTIVE_TEST,
        "evidence": HDR_EVIDENCE,
        "sr_no": HDR_SR_NO,
        "control_no": HDR_CONTROL_NO,
        "test_procedure": HDR_TEST_PROCEDURE,
    }
    # Build per-column concatenated header text.
    col_header = {}
    for ci in range(1, ws.max_column + 1):
        parts = []
        for ri in header_scan_rows:
            v = ws.cell(ri, ci).value
            if v is not None and str(v).strip():
                parts.append(_norm(v))
        col_header[ci] = parts

    found: dict[str, int] = {}
    for key, label in wanted.items():
        # Prefer an exact match of a header segment; fall back to substring.
        exact = [ci for ci, parts in col_header.items() if label in parts]
        if exact:
            found[key] = exact[0]
            continue
        sub = [ci for ci, parts in col_header.items()
               if any(label in p for p in parts)]
        if sub:
            found[key] = sub[0]
    return found


def _find_header_band(ws) -> range:
    """Find the rows that contain the 'Sr No' header to anchor the header band."""
    for ri in range(1, min(ws.max_row, 30) + 1):
        for ci in range(1, min(ws.max_column, 5) + 1):
            if _norm(ws.cell(ri, ci).value) == HDR_SR_NO:
                # Header band spans this row and the two below (merged headers).
                return range(max(1, ri - 1), ri + 2)
    return range(4, 7)  # sensible default for these RCM files


def parse_rcm(path: str) -> list[TestRow]:
    """Parse an RCM workbook into a list of test rows (rows with a suggestive test)."""
    wb = openpyxl.load_workbook(path, data_only=True)
    ws = wb[wb.sheetnames[0]]

    band = _find_header_band(ws)
    cols = _find_columns(ws, band)

    missing = [k for k in ("suggestive_test", "evidence") if k not in cols]
    if missing:
        raise ValueError(
            f"{path}: could not locate column(s): {missing}. "
            f"Detected columns: {cols}"
        )

    data_start = band.stop  # first row after the header band
    c_test = cols["suggestive_test"]
    c_evi = cols["evidence"]
    c_sr = cols.get("sr_no")
    c_ctrl = cols.get("control_no")
    c_proc = cols.get("test_procedure")

    rows: list[TestRow] = []
    cur_sr = ""
    cur_ctrl = ""
    for ri in range(data_start, ws.max_row + 1):
        if c_sr:
            v = _cell_text(ws.cell(ri, c_sr).value)
            if v:
                cur_sr = v
        if c_ctrl:
            v = _cell_text(ws.cell(ri, c_ctrl).value)
            if v:
                cur_ctrl = v

        suggestive = _cell_text(ws.cell(ri, c_test).value)
        if not suggestive:
            continue  # only rows that actually have a performed test

        evi_cell = ws.cell(ri, c_evi)
        link = ""
        if evi_cell.hyperlink and evi_cell.hyperlink.target:
            link = evi_cell.hyperlink.target.strip()
        else:
            link = _cell_text(evi_cell.value)

        rows.append(TestRow(
            row_index=ri,
            sr_no=cur_sr,
            control_no=cur_ctrl,
            test_procedure=_cell_text(ws.cell(ri, c_proc).value) if c_proc else "",
            suggestive_test=suggestive,
            evidence_link=link,
        ))
    return rows


# ----------------------------------------------------------------------------
# Evidence fetching (Google Drive / Docs / Sheets + generic URLs)
# ----------------------------------------------------------------------------

_DRIVE_FILE = re.compile(r"/file/d/([A-Za-z0-9_-]+)")
_DOC_ID = re.compile(r"/document/d/([A-Za-z0-9_-]+)")
_SHEET_ID = re.compile(r"/spreadsheets/d/([A-Za-z0-9_-]+)")
_SLIDE_ID = re.compile(r"/presentation/d/([A-Za-z0-9_-]+)")
_ID_PARAM = re.compile(r"[?&]id=([A-Za-z0-9_-]+)")

_evidence_cache: dict[str, tuple[str, str]] = {}  # link -> (text, error)


def _extract_text_from_bytes(data: bytes, content_type: str, filename: str) -> str:
    ct = (content_type or "").lower()
    head = data[:8]

    # PDF
    if head.startswith(b"%PDF") or "pdf" in ct or filename.lower().endswith(".pdf"):
        import fitz  # PyMuPDF
        text_parts = []
        with fitz.open(stream=data, filetype="pdf") as doc:
            for page in doc:
                text_parts.append(page.get_text())
        return "\n".join(text_parts)

    # DOCX / XLSX share the zip magic 'PK'
    if head.startswith(b"PK"):
        if "spreadsheet" in ct or filename.lower().endswith(".xlsx"):
            wb = openpyxl.load_workbook(io.BytesIO(data), data_only=True, read_only=True)
            out = []
            for sh in wb.sheetnames:
                out.append(f"# Sheet: {sh}")
                for row in wb[sh].iter_rows(values_only=True):
                    cells = [str(c) for c in row if c is not None and str(c).strip()]
                    if cells:
                        out.append("\t".join(cells))
            return "\n".join(out)
        # default: try docx
        try:
            import docx
            d = docx.Document(io.BytesIO(data))
            return "\n".join(p.text for p in d.paragraphs if p.text.strip())
        except Exception:
            pass

    # CSV / plain text
    if "csv" in ct or "text/plain" in ct or filename.lower().endswith((".csv", ".txt")):
        return data.decode("utf-8", errors="replace")

    # Images -> we can't OCR here; signal so the caller can note it.
    if ct.startswith("image/") or head[:3] == b"\xff\xd8\xff" or head[:8].startswith(b"\x89PNG"):
        return ""  # empty text; caller records "image evidence (no text)"

    # Fallback: best-effort decode.
    return data.decode("utf-8", errors="replace")


def _http_get(url: str) -> requests.Response:
    return requests.get(
        url, timeout=HTTP_TIMEOUT, allow_redirects=True,
        headers={"User-Agent": USER_AGENT},
    )


def _drive_download(file_id: str) -> requests.Response:
    """Download a Drive binary file, handling the virus-scan confirm interstitial."""
    sess = requests.Session()
    sess.headers["User-Agent"] = USER_AGENT
    url = f"https://drive.google.com/uc?export=download&id={file_id}"
    resp = sess.get(url, timeout=HTTP_TIMEOUT, stream=True)
    ct = resp.headers.get("content-type", "")
    if "text/html" in ct:
        # Large-file confirmation page: find the confirm token.
        token = None
        for k, v in resp.cookies.items():
            if k.startswith("download_warning"):
                token = v
        m = re.search(r"confirm=([0-9A-Za-z_-]+)", resp.text)
        if m:
            token = m.group(1)
        if token:
            resp = sess.get(
                f"https://drive.google.com/uc?export=download&confirm={token}&id={file_id}",
                timeout=HTTP_TIMEOUT,
            )
    return resp


def fetch_evidence(link: str) -> tuple[str, str]:
    """
    Return (text, error). On success error == "". Cached by link.
    Handles Google Drive files, Google Docs, Google Sheets, and generic URLs.
    """
    if not link:
        return "", "no evidence link"
    if link in _evidence_cache:
        return _evidence_cache[link]

    try:
        text, err = _fetch_evidence_uncached(link)
    except Exception as e:  # noqa: BLE001
        text, err = "", f"{type(e).__name__}: {e}"

    text = (text or "").strip()
    if not err and not text:
        err = "fetched but no extractable text (e.g. image/scanned evidence)"
    _evidence_cache[link] = (text, err)
    return text, err


def _fetch_evidence_uncached(link: str) -> tuple[str, str]:
    # Google Docs -> plain text export
    m = _DOC_ID.search(link)
    if m:
        r = _http_get(f"https://docs.google.com/document/d/{m.group(1)}/export?format=txt")
        r.raise_for_status()
        return r.content.decode("utf-8", errors="replace"), ""

    # Google Sheets -> csv export
    m = _SHEET_ID.search(link)
    if m:
        r = _http_get(f"https://docs.google.com/spreadsheets/d/{m.group(1)}/export?format=csv")
        r.raise_for_status()
        return r.content.decode("utf-8", errors="replace"), ""

    # Google Slides -> plain text export
    m = _SLIDE_ID.search(link)
    if m:
        r = _http_get(f"https://docs.google.com/presentation/d/{m.group(1)}/export/txt")
        r.raise_for_status()
        return r.content.decode("utf-8", errors="replace"), ""

    # Google Drive binary file
    m = _DRIVE_FILE.search(link) or _ID_PARAM.search(link)
    if m:
        r = _drive_download(m.group(1))
        r.raise_for_status()
        fname = ""
        cd = r.headers.get("content-disposition", "")
        fm = re.search(r'filename="?([^"]+)"?', cd)
        if fm:
            fname = fm.group(1)
        return _extract_text_from_bytes(r.content, r.headers.get("content-type", ""), fname), ""

    # Generic URL
    r = _http_get(link)
    r.raise_for_status()
    return _extract_text_from_bytes(r.content, r.headers.get("content-type", ""), link), ""


# ----------------------------------------------------------------------------
# LLM scoring (GPT-5)
# ----------------------------------------------------------------------------

_SYSTEM_PROMPT = (
    "You are an audit-evidence validator. You compare the auditor's stated "
    "'Suggestive Test Performed' description against the actual content of the "
    "evidence document they linked. Decide how well the evidence supports the "
    "stated test.\n\n"
    "Return STRICT JSON: {\"score\": \"matched|partial|unmatched\", "
    "\"reasoning\": \"<=60 words\"}.\n"
    "Definitions:\n"
    "- matched: the evidence clearly demonstrates the described test was performed "
    "and its content is consistent with the description.\n"
    "- partial: the evidence is related and supports some of the description, but "
    "key elements are missing, weak, or only loosely consistent.\n"
    "- unmatched: the evidence is unrelated, contradicts the description, or does "
    "not demonstrate the stated test."
)

_USER_TEMPLATE = (
    "SUGGESTIVE TEST PERFORMED:\n{test}\n\n"
    "EVIDENCE DOCUMENT CONTENT (truncated):\n{evidence}\n\n"
    "Score the match and reply with the JSON object only."
)

EVIDENCE_CHAR_LIMIT = 12000


class LLMClient:
    """Thin wrapper supporting OpenAI, Azure OpenAI, or a dry-run stub."""

    def __init__(self):
        self.mode = None
        self.client = None
        self.model = None

        if os.getenv("LLM_DRY_RUN"):
            self.mode = "dry_run"
            return

        if os.getenv("AZURE_OPENAI_API_KEY"):
            from openai import AzureOpenAI
            self.mode = "azure"
            self.model = os.getenv("AZURE_OPENAI_DEPLOYMENT", "gpt-5")
            self.client = AzureOpenAI(
                api_key=os.environ["AZURE_OPENAI_API_KEY"],
                azure_endpoint=os.environ["AZURE_OPENAI_ENDPOINT"],
                api_version=os.getenv("AZURE_OPENAI_API_VERSION", "2024-12-01-preview"),
            )
        elif os.getenv("OPENAI_API_KEY"):
            from openai import OpenAI
            self.mode = "openai"
            self.model = os.getenv("OPENAI_MODEL", "gpt-5")
            kwargs = {"api_key": os.environ["OPENAI_API_KEY"]}
            if os.getenv("OPENAI_BASE_URL"):
                kwargs["base_url"] = os.environ["OPENAI_BASE_URL"]
            self.client = OpenAI(**kwargs)
        else:
            raise RuntimeError(
                "No LLM credentials found. Set OPENAI_API_KEY (or AZURE_OPENAI_*), "
                "or set LLM_DRY_RUN=1 to test the pipeline without an LLM."
            )

    def score(self, test: str, evidence: str) -> tuple[str, str]:
        evidence = (evidence or "")[:EVIDENCE_CHAR_LIMIT]
        if self.mode == "dry_run":
            return self._dry_run(test, evidence)

        user = _USER_TEMPLATE.format(test=test, evidence=evidence or "(no extractable content)")
        resp = self.client.chat.completions.create(
            model=self.model,
            messages=[
                {"role": "system", "content": _SYSTEM_PROMPT},
                {"role": "user", "content": user},
            ],
            response_format={"type": "json_object"},
        )
        content = resp.choices[0].message.content or "{}"
        try:
            data = json.loads(content)
        except json.JSONDecodeError:
            m = re.search(r"\{.*\}", content, re.DOTALL)
            data = json.loads(m.group(0)) if m else {}
        score = str(data.get("score", "")).strip().lower()
        if score not in VALID_SCORES:
            score = "unmatched"
        return score, str(data.get("reasoning", "")).strip()

    @staticmethod
    def _dry_run(test: str, evidence: str) -> tuple[str, str]:
        """Heuristic stand-in so the pipeline can be tested without an API key."""
        if not evidence:
            return "unmatched", "[dry-run] no evidence text"
        t = set(re.findall(r"[a-z]{4,}", test.lower()))
        e = set(re.findall(r"[a-z]{4,}", evidence.lower()))
        if not t:
            return "unmatched", "[dry-run] empty test"
        overlap = len(t & e) / len(t)
        if overlap >= 0.5:
            return "matched", f"[dry-run] token overlap {overlap:.0%}"
        if overlap >= 0.2:
            return "partial", f"[dry-run] token overlap {overlap:.0%}"
        return "unmatched", f"[dry-run] token overlap {overlap:.0%}"


# ----------------------------------------------------------------------------
# Validation driver
# ----------------------------------------------------------------------------

def validate_rows(rows: list[TestRow], llm: LLMClient, label: str) -> list[ValidationResult]:
    results: list[ValidationResult] = []
    total = len(rows)
    for i, row in enumerate(rows, 1):
        print(f"  [{label}] {i}/{total} row {row.row_index} "
              f"(Sr {row.sr_no}, Ctrl {row.control_no}) ...", end="", flush=True)
        text, err = fetch_evidence(row.evidence_link)
        res = ValidationResult(row=row, evidence_chars=len(text), evidence_error=err)
        try:
            res.score, res.reasoning = llm.score(row.suggestive_test, text)
        except Exception as e:  # noqa: BLE001
            res.score = "error"
            res.reasoning = f"LLM error: {type(e).__name__}: {e}"
        results.append(res)
        print(f" {res.score.upper()}")
    return results


def print_summary(results: list[ValidationResult], header: str):
    counts = {"matched": 0, "partial": 0, "unmatched": 0, "error": 0}
    for r in results:
        counts[r.score] = counts.get(r.score, 0) + 1
    print("\n" + "=" * 70)
    print(header)
    print("=" * 70)
    print(f"Rows validated : {len(results)}")
    print(f"  MATCHED      : {counts['matched']}")
    print(f"  PARTIAL      : {counts['partial']}")
    print(f"  UNMATCHED    : {counts['unmatched']}")
    if counts["error"]:
        print(f"  ERROR        : {counts['error']}")
    print("-" * 70)
    for r in results:
        flag = " (!)" if r.evidence_error else ""
        print(f"  row {r.row.row_index:>4} | Sr {r.row.sr_no:<3} Ctrl {r.row.control_no:<4} "
              f"| {r.score.upper():<9}{flag} | {r.reasoning[:70]}")
    print("=" * 70 + "\n")


def write_report(results: list[ValidationResult], out_path: str):
    with open(out_path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=[
            "row_index", "sr_no", "control_no", "score", "reasoning",
            "evidence_link", "evidence_chars", "evidence_error", "suggestive_test",
        ])
        w.writeheader()
        for r in results:
            w.writerow(r.to_record())
    print(f"Report written: {out_path}")


# ----------------------------------------------------------------------------
# Change detection between two files
# ----------------------------------------------------------------------------

def detect_changed_rows(baseline: list[TestRow], revised: list[TestRow]) -> tuple[list[TestRow], dict]:
    """
    Align revised rows against baseline by identity key (Control # + baseline test
    procedure). A revised row is 'affected' (needs re-validation) when it is new,
    or when its Suggestive-Test / Evidence content signature differs from baseline.
    Falls back to positional alignment if identity keys are not usable.
    """
    base_by_key: dict[str, TestRow] = {}
    keyed_ok = all(r.identity_key().strip("|") for r in baseline) if baseline else False
    if keyed_ok:
        for r in baseline:
            base_by_key.setdefault(r.identity_key(), r)

    affected: list[TestRow] = []
    stats = {"new": 0, "changed": 0, "unchanged": 0}

    for i, rev in enumerate(revised):
        base = None
        if keyed_ok and rev.identity_key() in base_by_key:
            base = base_by_key[rev.identity_key()]
        elif i < len(baseline) and not keyed_ok:
            base = baseline[i]  # positional fallback

        if base is None:
            stats["new"] += 1
            affected.append(rev)
        elif base.content_signature() != rev.content_signature():
            stats["changed"] += 1
            affected.append(rev)
        else:
            stats["unchanged"] += 1
    return affected, stats


# ----------------------------------------------------------------------------
# CLI
# ----------------------------------------------------------------------------

def cmd_validate(args):
    rows = parse_rcm(args.file)
    print(f"Parsed {len(rows)} test rows from: {args.file}")
    llm = LLMClient()
    print(f"LLM mode: {llm.mode} (model: {llm.model})")
    results = validate_rows(rows, llm, label="FULL")
    print_summary(results, f"FULL VALIDATION — {os.path.basename(args.file)}")
    write_report(results, args.out or "validation_report.csv")


def cmd_revalidate(args):
    base_rows = parse_rcm(args.baseline)
    rev_rows = parse_rcm(args.revised)
    print(f"Baseline rows: {len(base_rows)}  ({args.baseline})")
    print(f"Revised  rows: {len(rev_rows)}  ({args.revised})")

    affected, stats = detect_changed_rows(base_rows, rev_rows)
    print("\nChange detection (Suggestive Test Performed + Evidence):")
    print(f"  new rows     : {stats['new']}")
    print(f"  changed rows : {stats['changed']}")
    print(f"  unchanged    : {stats['unchanged']}")
    print(f"  => {len(affected)} affected row(s) will be re-validated.\n")

    if not affected:
        print("No affected rows. Nothing to re-validate.")
        return

    llm = LLMClient()
    print(f"LLM mode: {llm.mode} (model: {llm.model})")
    results = validate_rows(affected, llm, label="REVALIDATE")
    print_summary(
        results,
        f"INCREMENTAL RE-VALIDATION — {os.path.basename(args.revised)} "
        f"({len(results)} of {len(rev_rows)} rows validated)",
    )
    write_report(results, args.out or "revalidation_report.csv")


def main(argv=None):
    p = argparse.ArgumentParser(description="RCM evidence validator (GPT-5)")
    sub = p.add_subparsers(dest="cmd", required=True)

    pv = sub.add_parser("validate", help="full validation of one file")
    pv.add_argument("file")
    pv.add_argument("--out", help="CSV report path")
    pv.set_defaults(func=cmd_validate)

    pr = sub.add_parser("revalidate", help="validate only rows changed vs a baseline")
    pr.add_argument("--baseline", required=True)
    pr.add_argument("--revised", required=True)
    pr.add_argument("--out", help="CSV report path")
    pr.set_defaults(func=cmd_revalidate)

    args = p.parse_args(argv)
    args.func(args)


if __name__ == "__main__":
    main()
