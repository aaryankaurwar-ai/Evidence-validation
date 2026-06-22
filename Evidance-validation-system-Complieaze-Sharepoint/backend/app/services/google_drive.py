import re
import io
import requests


def extract_drive_file_id(url: str) -> str | None:
    if not url:
        return None
    patterns = [
        r'/file/d/([a-zA-Z0-9_-]+)',
        r'id=([a-zA-Z0-9_-]+)',
        r'/document/d/([a-zA-Z0-9_-]+)',
        r'/spreadsheets/d/([a-zA-Z0-9_-]+)',
        r'/presentation/d/([a-zA-Z0-9_-]+)',
    ]
    for pattern in patterns:
        match = re.search(pattern, url)
        if match:
            return match.group(1)
    return None


def check_link_accessibility(url: str) -> dict:
    if not url or not url.strip():
        return {'status': 'missing', 'error': None}
    try:
        headers = {
            'User-Agent': 'Mozilla/5.0 (compatible; EVS-Bot/1.0)',
        }
        response = requests.head(url, allow_redirects=True, timeout=15, headers=headers)
        if response.status_code == 200:
            return {'status': 'accessible', 'error': None}
        elif response.status_code in [401, 403]:
            # Google Drive sometimes returns 200 for public links even without auth
            # Try GET request to confirm
            get_resp = requests.get(url, timeout=15, headers=headers, stream=True)
            if get_resp.status_code == 200:
                return {'status': 'accessible', 'error': None}
            return {'status': 'inaccessible', 'error': 'Permission denied'}
        elif response.status_code == 404:
            return {'status': 'inaccessible', 'error': 'File not found'}
        else:
            return {'status': 'inaccessible', 'error': f'HTTP {response.status_code}'}
    except requests.Timeout:
        return {'status': 'inaccessible', 'error': 'Request timed out'}
    except requests.ConnectionError as e:
        return {'status': 'inaccessible', 'error': f'Connection error: {str(e)[:100]}'}
    except Exception as e:
        return {'status': 'inaccessible', 'error': str(e)[:200]}


def extract_document_content(url: str) -> str:
    file_id = extract_drive_file_id(url)
    if not file_id:
        return "[Could not extract file ID from URL]"

    headers = {'User-Agent': 'Mozilla/5.0 (compatible; EVS-Bot/1.0)'}

    # Try Google Docs text export first
    export_url = f"https://docs.google.com/document/d/{file_id}/export?format=txt"
    try:
        response = requests.get(export_url, timeout=30, headers=headers)
        if response.status_code == 200 and len(response.text) > 50:
            return response.text[:32000]
    except Exception:
        pass

    # Try direct download (PDF, DOCX, etc.)
    download_url = f"https://drive.google.com/uc?export=download&id={file_id}"
    try:
        response = requests.get(download_url, timeout=30, headers=headers)
        if response.status_code == 200:
            content_type = response.headers.get('content-type', '').lower()

            if 'pdf' in content_type:
                return _extract_pdf_text(response.content)

            elif 'word' in content_type or 'docx' in content_type or 'officedocument' in content_type:
                return _extract_docx_text(response.content)

            elif 'text' in content_type:
                return response.text[:32000]

            elif len(response.content) > 100:
                # Attempt PDF detection by magic bytes
                if response.content[:4] == b'%PDF':
                    return _extract_pdf_text(response.content)
                # Try as docx (ZIP-based)
                if response.content[:2] == b'PK':
                    return _extract_docx_text(response.content)

    except Exception as e:
        return f"[Content extraction failed: {str(e)[:200]}]"

    # Try Google Slides/Sheets export
    for export_type, fmt in [
        (f"https://docs.google.com/spreadsheets/d/{file_id}/export?format=csv", 'csv'),
        (f"https://docs.google.com/presentation/d/{file_id}/export?format=txt", 'txt'),
    ]:
        try:
            response = requests.get(export_type, timeout=20, headers=headers)
            if response.status_code == 200 and len(response.text) > 10:
                return response.text[:32000]
        except Exception:
            pass

    return "[Could not extract document content — file may require authentication or is unsupported format]"


def _extract_pdf_text(content: bytes) -> str:
    try:
        import fitz
        doc = fitz.open(stream=content, filetype="pdf")
        text = ""
        for page in doc:
            text += page.get_text()
        doc.close()
        return text[:32000]
    except Exception as e:
        return f"[PDF extraction failed: {str(e)[:100]}]"


def _extract_docx_text(content: bytes) -> str:
    try:
        from docx import Document
        doc = Document(io.BytesIO(content))
        text = "\n".join([para.text for para in doc.paragraphs if para.text.strip()])
        return text[:32000]
    except Exception as e:
        return f"[DOCX extraction failed: {str(e)[:100]}]"
