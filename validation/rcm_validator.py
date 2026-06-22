# GPT-5 RCM evidence validator — vendored from the colleague's
# rcm-evidence-validator-main/rcm_validator.py and adapted for the SharePoint app.
#
# Kept from the original:
#   - parse_rcm()  : robust header-text column detection → TestRow list
#   - LLMClient    : Azure GPT-5 (or OpenAI) scoring client
#
# Dropped (superseded by app components):
#   - fetch_evidence()      → replaced by validation.evidence_extractor (SharePoint)
#   - detect_changed_rows() → replaced by validation.change_detector (cTag metadata)
#   - CSV report / CLI      → results go to the workbook + metadata.json instead
#
# Added for the app:
#   - the GPT-5 prompt is EXTENDED to return the richer JSON the app UI expects
#     (key_findings, matched/missing/extra elements), and validate_row() exposes
#     the same dict shape as the retired validation.ai_validator.validate_row, so
#     it is a drop-in replacement.

from __future__ import annotations

import io
import os
import re
import json
import logging
from dataclasses import dataclass
from typing import Optional

import openpyxl

logger = logging.getLogger("complieaze-rcm-validator")

# Ensure the app's root .env is loaded so the Azure/OpenAI credentials are
# present even when this module is imported by a standalone worker.
try:
    from dotenv import load_dotenv as _load_dotenv
    _load_dotenv()
except Exception:  # pragma: no cover - dotenv always present in requirements
    pass


# ----------------------------------------------------------------------------
# Excel parsing (verbatim from the colleague's parser)
# ----------------------------------------------------------------------------

HDR_SUGGESTIVE_TEST = "suggestive test performed"
HDR_EVIDENCE = "evidence"
HDR_SR_NO = "sr no"
HDR_CONTROL_NO = "control#"
HDR_TEST_PROCEDURE = "test procedure"


def _norm(s: Optional[str]) -> str:
    if s is None:
        return ""
    return re.sub(r"\s+", " ", str(s)).strip().lower()


def _cell_text(value) -> str:
    if value is None:
        return ""
    return str(value).strip()


@dataclass
class TestRow:
    row_index: int                  # 1-based physical row number in the sheet
    sr_no: str = ""
    control_no: str = ""
    test_procedure: str = ""
    suggestive_test: str = ""
    evidence_link: str = ""


def _find_columns(ws, header_scan_rows: range) -> dict:
    wanted = {
        "suggestive_test": HDR_SUGGESTIVE_TEST,
        "evidence": HDR_EVIDENCE,
        "sr_no": HDR_SR_NO,
        "control_no": HDR_CONTROL_NO,
        "test_procedure": HDR_TEST_PROCEDURE,
    }
    col_header = {}
    for ci in range(1, ws.max_column + 1):
        parts = []
        for ri in header_scan_rows:
            v = ws.cell(ri, ci).value
            if v is not None and str(v).strip():
                parts.append(_norm(v))
        col_header[ci] = parts

    found: dict = {}
    for key, label in wanted.items():
        exact = [ci for ci, parts in col_header.items() if label in parts]
        if exact:
            found[key] = exact[0]
            continue
        sub = [ci for ci, parts in col_header.items() if any(label in p for p in parts)]
        if sub:
            found[key] = sub[0]
    return found


def _find_header_band(ws) -> range:
    for ri in range(1, min(ws.max_row, 30) + 1):
        for ci in range(1, min(ws.max_column, 5) + 1):
            if _norm(ws.cell(ri, ci).value) == HDR_SR_NO:
                return range(max(1, ri - 1), ri + 2)
    return range(4, 7)


def parse_rcm(path: str) -> list:
    """Parse an RCM workbook into a list of TestRow (rows with a suggestive test).
    row_index is the absolute 1-based sheet row, matching the app's row_number."""
    wb = openpyxl.load_workbook(path, data_only=True)
    ws = wb[wb.sheetnames[0]]

    band = _find_header_band(ws)
    cols = _find_columns(ws, band)

    missing = [k for k in ("suggestive_test", "evidence") if k not in cols]
    if missing:
        raise ValueError(f"{path}: could not locate column(s): {missing}. Detected: {cols}")

    data_start = band.stop
    c_test = cols["suggestive_test"]
    c_evi = cols["evidence"]
    c_sr = cols.get("sr_no")
    c_ctrl = cols.get("control_no")
    c_proc = cols.get("test_procedure")

    rows: list = []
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
            continue

        evi_cell = ws.cell(ri, c_evi)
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
# GPT-5 scoring — prompt EXTENDED to the app's richer result contract
# ----------------------------------------------------------------------------

VALID_SCORES = {"matched", "partial", "unmatched"}

# Colleague vocabulary → app status vocabulary.
SCORE_TO_STATUS = {
    "matched": "matched",
    "partial": "partial_match",
    "unmatched": "mismatched",
}

EVIDENCE_CHAR_LIMIT = 12000

_SYSTEM_PROMPT = (
    "You are an expert audit-evidence validator. Compare the auditor's stated "
    "'Suggestive Test Performed' against the actual content of the evidence "
    "document they linked, and decide how well the evidence supports the test.\n\n"
    "Return STRICT JSON in exactly this shape:\n"
    "{\n"
    '  "score": "matched|partial|unmatched",\n'
    '  "match_score": <float 0.0-1.0>,\n'
    '  "reasoning": "<2-4 sentence explanation>",\n'
    '  "key_findings": ["<finding>", "..."],\n'
    '  "matched_elements": "<what aligned between test and evidence>",\n'
    '  "missing_elements": "<what the test implies but evidence lacks>",\n'
    '  "extra_elements": "<what is in evidence but not in the test>"\n'
    "}\n"
    "Definitions: matched (0.75-1.0) = evidence clearly demonstrates the test; "
    "partial (0.40-0.74) = related but key elements missing/weak; "
    "unmatched (0.0-0.39) = unrelated, contradictory, or does not demonstrate it."
)

_USER_TEMPLATE = (
    "{control_section}"
    "SUGGESTIVE TEST PERFORMED:\n{test}\n\n"
    "EVIDENCE DOCUMENT CONTENT (truncated):\n{evidence}\n\n"
    "Score the match and reply with the JSON object only."
)


class LLMClient:
    """Azure GPT-5 (preferred), OpenAI, or a dry-run stub."""

    def __init__(self):
        self.mode = None
        self.client = None
        self.model = None

        # supports_json_mode / uses max_completion_tokens are true only for real
        # OpenAI / Azure OpenAI endpoints; serverless model endpoints differ.
        self.supports_json_mode = True
        self.use_completion_tokens = True

        if os.getenv("LLM_DRY_RUN"):
            self.mode = "dry_run"
            return

        # Prefer Azure whenever an endpoint is configured. The key may be in
        # AZURE_OPENAI_API_KEY or (this app's convention) OPENAI_API_KEY.
        endpoint = os.getenv("AZURE_OPENAI_ENDPOINT")
        azure_key = os.getenv("AZURE_OPENAI_API_KEY") or os.getenv("OPENAI_API_KEY")

        if endpoint and azure_key and "openai.azure.com" in endpoint:
            # Azure OpenAI: api-key header, deployment-routed paths.
            from openai import AzureOpenAI
            self.mode = "azure"
            self.model = os.getenv("AZURE_OPENAI_DEPLOYMENT", "gpt-5")
            self.client = AzureOpenAI(
                api_key=azure_key,
                azure_endpoint=endpoint,
                api_version=os.getenv("AZURE_OPENAI_API_VERSION", "2025-01-01-preview"),
            )
        elif endpoint and azure_key:
            # Azure AI Foundry SERVERLESS / Model Inference endpoint, e.g.
            # *.models.ai.azure.com or *.services.ai.azure.com (Llama, etc.).
            # OpenAI-compatible but uses "Authorization: Bearer" and the /v1
            # path, and rejects json-mode / max_completion_tokens.
            from openai import OpenAI
            self.mode = "azure_serverless"
            self.supports_json_mode = False
            self.use_completion_tokens = False
            self.model = os.getenv("AZURE_OPENAI_DEPLOYMENT", "gpt-5")
            base = endpoint.rstrip("/")
            if not base.endswith("/v1"):
                base += "/v1"
            self.client = OpenAI(base_url=base, api_key=azure_key)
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
                "No LLM credentials found. Set AZURE_OPENAI_ENDPOINT + a key "
                "(AZURE_OPENAI_API_KEY or OPENAI_API_KEY), or LLM_DRY_RUN=1."
            )

    def validate(self, test: str, evidence: str, control_description: str = None) -> dict:
        """Return the app's rich validation dict for one test/evidence pair."""
        evidence = (evidence or "")[:EVIDENCE_CHAR_LIMIT]
        if self.mode == "dry_run":
            return self._dry_run(test, evidence)

        control_section = f"CONTROL DESCRIPTION:\n{control_description}\n\n" if control_description else ""
        user = _USER_TEMPLATE.format(
            control_section=control_section,
            test=test,
            evidence=evidence or "(no extractable content)",
        )
        create_kwargs = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": _SYSTEM_PROMPT},
                {"role": "user", "content": user},
            ],
        }
        # JSON mode and max_completion_tokens are OpenAI/Azure-OpenAI features;
        # serverless model endpoints (e.g. Llama on *.models.ai.azure.com) reject
        # them, so fall back to max_tokens and rely on the prompt + JSON parsing.
        if self.supports_json_mode:
            create_kwargs["response_format"] = {"type": "json_object"}
        if self.use_completion_tokens:
            create_kwargs["max_completion_tokens"] = 4000
        else:
            create_kwargs["max_tokens"] = 4000

        resp = self.client.chat.completions.create(**create_kwargs)
        content = resp.choices[0].message.content or "{}"
        try:
            data = json.loads(content)
        except json.JSONDecodeError:
            m = re.search(r"\{.*\}", content, re.DOTALL)
            data = json.loads(m.group(0)) if m else {}

        return self._to_app_result(data)

    @staticmethod
    def _to_app_result(data: dict) -> dict:
        score = str(data.get("score", "")).strip().lower()
        if score not in VALID_SCORES:
            score = "unmatched"
        try:
            match_score = float(data.get("match_score"))
        except (TypeError, ValueError):
            match_score = {"matched": 0.9, "partial": 0.55, "unmatched": 0.2}[score]
        return {
            "success": True,
            "match_status": SCORE_TO_STATUS[score],
            "match_score": match_score,
            "reasoning": str(data.get("reasoning", "")).strip(),
            "key_findings": data.get("key_findings", []) or [],
            "matched_elements": str(data.get("matched_elements", "")),
            "missing_elements": str(data.get("missing_elements", "")),
            "extra_elements": str(data.get("extra_elements", "")),
        }

    @staticmethod
    def _dry_run(test: str, evidence: str) -> dict:
        if not evidence:
            return LLMClient._to_app_result({"score": "unmatched", "reasoning": "[dry-run] no evidence text"})
        t = set(re.findall(r"[a-z]{4,}", test.lower()))
        e = set(re.findall(r"[a-z]{4,}", evidence.lower()))
        overlap = (len(t & e) / len(t)) if t else 0.0
        score = "matched" if overlap >= 0.5 else "partial" if overlap >= 0.2 else "unmatched"
        return LLMClient._to_app_result({
            "score": score, "match_score": round(overlap, 2),
            "reasoning": f"[dry-run] token overlap {overlap:.0%}",
        })


# ----------------------------------------------------------------------------
# App-facing API — drop-in replacement for validation.ai_validator
# ----------------------------------------------------------------------------

_client_singleton = None


def _get_client() -> LLMClient:
    global _client_singleton
    if _client_singleton is None:
        _client_singleton = LLMClient()
    return _client_singleton


def is_configured() -> bool:
    """True when the LLM has the minimum credentials to run."""
    return bool(os.getenv("AZURE_OPENAI_API_KEY") or os.getenv("OPENAI_API_KEY") or os.getenv("LLM_DRY_RUN"))


def validate_row(suggestive_test_performed: str, evidence_content: str,
                 control_description: str = None) -> dict:
    """Compare a 'Suggestive Test Performed' against extracted evidence content
    and return a structured verdict. Same contract as the retired
    validation.ai_validator.validate_row, so it is a drop-in replacement."""
    try:
        client = _get_client()
    except Exception as e:
        logger.error(f"GPT-5 validator not configured: {e}")
        return {"success": False, "error": str(e), "match_status": "error", "match_score": 0}

    try:
        return client.validate(suggestive_test_performed, evidence_content, control_description)
    except Exception as e:
        logger.error(f"GPT-5 validation error: {e}")
        return {"success": False, "error": str(e), "match_status": "error", "match_score": 0}
