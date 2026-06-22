import os
import json
import time
import logging
from openai import AzureOpenAI, RateLimitError, APITimeoutError

logger = logging.getLogger(__name__)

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
    endpoint = os.getenv('AZURE_OPENAI_ENDPOINT')
    api_key = os.getenv('OPENAI_API_KEY')
    api_version = os.getenv('AZURE_OPENAI_API_VERSION', '2025-01-01-preview')

    if not endpoint or not api_key:
        raise ValueError("AZURE_OPENAI_ENDPOINT and OPENAI_API_KEY must be set")

    return AzureOpenAI(
        azure_endpoint=endpoint,
        api_key=api_key,
        api_version=api_version,
    )


def validate_row(suggestive_test_performed: str, evidence_content: str,
                 control_description: str = None) -> dict:
    deployment = os.getenv('AZURE_OPENAI_DEPLOYMENT', 'gpt-5')

    try:
        client = _get_client()
    except ValueError as e:
        logger.error(f"Azure OpenAI not configured: {e}")
        return {'success': False, 'error': str(e), 'match_status': 'error', 'match_score': 0}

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
                model=deployment,
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": user_prompt}
                ],
                response_format={"type": "json_object"},
                max_completion_tokens=8000,
            )

            raw_json = response.choices[0].message.content
            result = json.loads(raw_json)

            required_keys = ['match_status', 'match_score', 'reasoning', 'key_findings',
                             'matched_elements', 'missing_elements', 'extra_elements']
            for key in required_keys:
                if key not in result:
                    result[key] = None

            if result['match_status'] not in ['matched', 'partial_match', 'mismatched']:
                result['match_status'] = 'mismatched'

            return {
                'success': True,
                'match_status': result['match_status'],
                'match_score': float(result.get('match_score', 0)),
                'reasoning': result.get('reasoning', ''),
                'key_findings': result.get('key_findings', []),
                'matched_elements': result.get('matched_elements', ''),
                'missing_elements': result.get('missing_elements', ''),
                'extra_elements': result.get('extra_elements', ''),
                'ai_prompt_sent': user_prompt,
                'ai_response_raw': raw_json,
            }

        except (RateLimitError, APITimeoutError) as e:
            if attempt < max_retries - 1:
                wait = backoff * (2 ** attempt)
                logger.warning(f"Azure OpenAI rate limit/timeout, retrying in {wait}s... (attempt {attempt+1})")
                time.sleep(wait)
            else:
                logger.error(f"Azure OpenAI failed after {max_retries} retries: {e}")
                return {'success': False, 'error': str(e), 'match_status': 'error', 'match_score': 0}
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse Azure OpenAI JSON response: {e}")
            return {
                'success': False,
                'error': f'Invalid JSON response from AI: {str(e)}',
                'match_status': 'error',
                'match_score': 0,
            }
        except Exception as e:
            logger.error(f"Azure OpenAI API error: {e}")
            return {
                'success': False,
                'error': str(e),
                'match_status': 'error',
                'match_score': 0,
            }

    return {
        'success': False,
        'error': 'Max retries exceeded',
        'match_status': 'error',
        'match_score': 0,
    }
