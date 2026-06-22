# AI-powered audit evidence validator.
#
# Ported from the Evidence Validation System (EVS) project and adapted to be
# provider-agnostic: if AZURE_OPENAI_ENDPOINT is set it talks to Azure OpenAI,
# otherwise it falls back to the standard OpenAI API. The system prompt and
# JSON contract are kept intact — that grading rubric is the valuable part.

import os
import json
import time
import logging

logger = logging.getLogger("complieaze-backend")

SYSTEM_PROMPT = """You are an expert audit evidence validator specializing in internal controls and compliance auditing.

Your task is to determine whether an evidence document actually supports and proves the audit test procedure that was performed.

DEFINITIONS:
- "Suggestive Test Performed": Text describing what the auditor claims they did — e.g., reviewed documents, sampled records, checked a portal, verified approvals, etc.
- "Evidence": The actual document content extracted from the evidence file linked by the auditor

VALIDATION CRITERIA:
- matched (score 0.75–1.0): The evidence clearly demonstrates the test was performed as described. Key items tested are visibly present — sample sizes match, periods align, the right documents were reviewed, conclusions are documented.
- partial_match (score 0.40–0.74): Evidence partially supports the test. Some elements are demonstrated but others are missing, unclear, or inconsistent — e.g., wrong sample size, missing period, partial documentation.
- mismatched (score 0.00–0.39): Evidence does not support the test. Content is unrelated, contradicts the procedure, or is missing critical information that should be present.

RESPOND ONLY with a valid JSON object in this exact format:
{
  "match_status": "matched" | "partial_match" | "mismatched",
  "match_score": <float 0.0 to 1.0>,
  "reasoning": "<detailed 2-4 paragraph explanation of your assessment>",
  "key_findings": ["<finding 1>", "<finding 2>", "<finding 3>"],
  "matched_elements": "<what specifically aligned between test and evidence>",
  "missing_elements": "<what was expected based on the test but not found in evidence>",
  "extra_elements": "<what was in evidence but not mentioned in the test procedure>"
}"""


def _get_client():
    """Return (client, model_name, is_azure).

    Azure is preferred when AZURE_OPENAI_ENDPOINT is configured; otherwise the
    standard OpenAI API is used. Raises ValueError when no usable config exists.
    """
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise ValueError("OPENAI_API_KEY must be set")

    endpoint = os.getenv("AZURE_OPENAI_ENDPOINT")

    if endpoint:
        from openai import AzureOpenAI
        api_version = os.getenv("AZURE_OPENAI_API_VERSION", "2025-01-01-preview")
        deployment = os.getenv("AZURE_OPENAI_DEPLOYMENT", "gpt-4o")
        client = AzureOpenAI(
            azure_endpoint=endpoint,
            api_key=api_key,
            api_version=api_version,
        )
        return client, deployment, True

    from openai import OpenAI
    model = os.getenv("OPENAI_MODEL", "gpt-4o")
    client = OpenAI(api_key=api_key)
    return client, model, False


def is_configured() -> bool:
    """True when the AI provider has the minimum credentials to run."""
    return bool(os.getenv("OPENAI_API_KEY"))


def validate_row(suggestive_test_performed: str, evidence_content: str,
                 control_description: str = None) -> dict:
    """Compare a 'Suggestive Test Performed' description against extracted
    evidence content and return a structured validation verdict."""

    try:
        client, model, is_azure = _get_client()
    except ValueError as e:
        logger.error(f"AI validator not configured: {e}")
        return {"success": False, "error": str(e), "match_status": "error", "match_score": 0}

    # Import errors here surface as RateLimit/Timeout from the active SDK.
    from openai import RateLimitError, APITimeoutError

    control_section = f"\nCONTROL DESCRIPTION:\n{control_description}\n" if control_description else ""

    user_prompt = f"""Please validate whether the evidence supports the audit test procedure.
{control_section}
SUGGESTIVE TEST PERFORMED (what the auditor claims they did):
{suggestive_test_performed}

EVIDENCE DOCUMENT CONTENT (extracted text from the linked evidence file):
{evidence_content}

Assess whether the evidence proves the test was actually performed as described."""

    max_retries = 3
    backoff = 2

    for attempt in range(max_retries):
        try:
            response = client.chat.completions.create(
                model=model,
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": user_prompt},
                ],
                response_format={"type": "json_object"},
                max_completion_tokens=8000,
            )

            raw_json = response.choices[0].message.content
            result = json.loads(raw_json)

            required_keys = ["match_status", "match_score", "reasoning", "key_findings",
                             "matched_elements", "missing_elements", "extra_elements"]
            for key in required_keys:
                if key not in result:
                    result[key] = None

            if result["match_status"] not in ["matched", "partial_match", "mismatched"]:
                result["match_status"] = "mismatched"

            return {
                "success": True,
                "match_status": result["match_status"],
                "match_score": float(result.get("match_score") or 0),
                "reasoning": result.get("reasoning", ""),
                "key_findings": result.get("key_findings", []),
                "matched_elements": result.get("matched_elements", ""),
                "missing_elements": result.get("missing_elements", ""),
                "extra_elements": result.get("extra_elements", ""),
                "ai_prompt_sent": user_prompt,
                "ai_response_raw": raw_json,
            }

        except (RateLimitError, APITimeoutError) as e:
            # An insufficient_quota 429 will never succeed on retry — fail fast
            # with a clear, actionable message instead of backing off 3 times.
            body = getattr(e, "body", None)
            err_code = body.get("code") if isinstance(body, dict) else None
            if err_code == "insufficient_quota":
                logger.error("AI provider quota exhausted (insufficient_quota).")
                return {
                    "success": False,
                    "error": "AI provider has no available quota/credits (insufficient_quota). "
                             "Add billing/credits to your OpenAI or Azure OpenAI account.",
                    "match_status": "error",
                    "match_score": 0,
                }
            if attempt < max_retries - 1:
                wait = backoff * (2 ** attempt)
                logger.warning(f"AI rate limit/timeout, retrying in {wait}s... (attempt {attempt+1})")
                time.sleep(wait)
            else:
                logger.error(f"AI validation failed after {max_retries} retries: {e}")
                return {"success": False, "error": str(e), "match_status": "error", "match_score": 0}
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse AI JSON response: {e}")
            return {"success": False, "error": f"Invalid JSON response from AI: {str(e)}",
                    "match_status": "error", "match_score": 0}
        except Exception as e:
            logger.error(f"AI API error: {e}")
            return {"success": False, "error": str(e), "match_status": "error", "match_score": 0}

    return {"success": False, "error": "Max retries exceeded", "match_status": "error", "match_score": 0}
