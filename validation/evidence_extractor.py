# Extracts plain text from a SharePoint-hosted evidence file so it can be fed
# to the AI validator.
#
# The Evidence Validation System pulled file bytes from Google Drive; here we
# reuse the existing SharePoint share-link resolver to obtain a Graph download
# URL, fetch the bytes, and extract text with libraries already vendored in
# requirements.txt (PyPDF2, python-docx, openpyxl).

import io
import os
import logging

import requests

from sharepoint.shared_link_resolver import resolve_share_link

logger = logging.getLogger("complieaze-backend")

MAX_CHARS = 32000  # keep prompt size bounded, matching the original EVS limit


def extract_evidence_text(shareable_link: str) -> dict:
    """Resolve a SharePoint shareable link, download the file, and return its
    text content.

    Returns a dict: {success, text, file_name, error}.
    Folders are reported as a skip (success False with a folder error) so the
    caller can mark the row skipped rather than failed.
    """
    if not shareable_link or not str(shareable_link).strip():
        return {"success": False, "text": "", "file_name": "", "error": "No evidence link"}

    try:
        resolved = resolve_share_link(shareable_link)
    except Exception as e:
        logger.error(f"Failed to resolve evidence link: {e}")
        return {"success": False, "text": "", "file_name": "", "error": f"Link resolve failed: {str(e)[:200]}"}

    if resolved.get("type") == "folder":
        return {"success": False, "text": "", "file_name": resolved.get("folder_name", ""),
                "error": "Evidence link points to a folder, not a file"}

    file_name = resolved.get("file_name", "")
    download_url = resolved.get("download_url")
    if not download_url:
        return {"success": False, "text": "", "file_name": file_name, "error": "No download URL resolved"}

    try:
        response = requests.get(download_url, timeout=60)
        response.raise_for_status()
        content = response.content
    except Exception as e:
        logger.error(f"Failed to download evidence file '{file_name}': {e}")
        return {"success": False, "text": "", "file_name": file_name, "error": f"Download failed: {str(e)[:200]}"}

    ext = os.path.splitext(file_name)[1].lower()
    text = _extract_by_type(content, ext)

    if not text or not text.strip():
        return {"success": False, "text": "", "file_name": file_name,
                "error": f"No extractable text from {ext or 'file'}"}

    return {"success": True, "text": text[:MAX_CHARS], "file_name": file_name, "error": None}


def _extract_by_type(content: bytes, ext: str) -> str:
    # Prefer the extension, but fall back to magic-byte sniffing for files
    # uploaded without a reliable extension.
    if ext == ".pdf" or content[:4] == b"%PDF":
        return _extract_pdf_text(content)
    if ext in (".docx",) or (ext == "" and content[:2] == b"PK"):
        return _extract_docx_text(content)
    if ext in (".xlsx", ".xlsm"):
        return _extract_xlsx_text(content)
    if ext in (".txt", ".csv", ".md", ".json", ".log"):
        try:
            return content.decode("utf-8", errors="ignore")
        except Exception:
            return ""
    # Unknown type: last-ditch attempt to decode as text
    try:
        decoded = content.decode("utf-8", errors="ignore")
        return decoded if decoded.strip() else ""
    except Exception:
        return ""


def _extract_pdf_text(content: bytes) -> str:
    try:
        from PyPDF2 import PdfReader
        reader = PdfReader(io.BytesIO(content))
        parts = []
        for page in reader.pages:
            try:
                parts.append(page.extract_text() or "")
            except Exception:
                continue
        return "\n".join(parts)
    except Exception as e:
        logger.error(f"PDF extraction failed: {e}")
        return ""


def _extract_docx_text(content: bytes) -> str:
    try:
        from docx import Document
        doc = Document(io.BytesIO(content))
        return "\n".join(p.text for p in doc.paragraphs if p.text.strip())
    except Exception as e:
        logger.error(f"DOCX extraction failed: {e}")
        return ""


def _extract_xlsx_text(content: bytes) -> str:
    try:
        from openpyxl import load_workbook
        wb = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
        lines = []
        for ws in wb.worksheets:
            lines.append(f"# Sheet: {ws.title}")
            for row in ws.iter_rows(values_only=True):
                cells = [str(c) for c in row if c is not None]
                if cells:
                    lines.append("\t".join(cells))
        wb.close()
        return "\n".join(lines)
    except Exception as e:
        logger.error(f"XLSX extraction failed: {e}")
        return ""
