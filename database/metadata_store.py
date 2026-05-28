import os
import json
import datetime
import threading

METADATA_FILE = os.path.join(os.path.dirname(__file__), "metadata.json")
_lock = threading.Lock()

# Standard seed data matching the UI wireframe mockup
DEFAULT_SEED = {
    "officers": [
        {"id": "rajan_mehta", "name": "Rajan Mehta", "email": "rajan@company.com", "role": "Officer"},
        {"id": "aaryan_kaurwar", "name": "Aaryan Kaurwar", "email": "aaryan@company.com", "role": "Admin"},
        {"id": "sonal_saxena", "name": "Sonal Saxena", "email": "sonal@company.com", "role": "Officer"}
    ],
    "audit_metadata": {
        "FY2025-Q2-Internal-Audit": {
            "description": "FY2025 Q2 Internal Compliance Audit across systems.",
            "assigned_officer": "rajan@company.com",
            "theme": "card-green"
        },
        "FY2025-Q1-SOX-Audit": {
            "description": "SOX Compliance Audit for financial and General IT Controls.",
            "assigned_officer": "rajan@company.com",
            "theme": "card-blue"
        },
        "FY2024-Q4-Operational": {
            "description": "IT and Operational Audit processes.",
            "assigned_officer": "rajan@company.com",
            "theme": "card-yellow"
        },
        "FY2024-Q3-IT-Controls": {
            "description": "Core IT Infrastructure Controls Inquest.",
            "assigned_officer": "rajan@company.com",
            "theme": "card-plain"
        }
    },
    "control_statuses": {
        "FY2025-Q2-Internal-Audit/CTRL-101-Access-Review": "Complete",
        "FY2025-Q2-Internal-Audit/CTRL-102-Segregation-of-Duties": "In Progress",
        "FY2025-Q2-Internal-Audit/CTRL-103-Change-Management": "Complete",
        "FY2025-Q2-Internal-Audit/CTRL-104-Incident-Response": "Pending",
        "FY2025-Q2-Internal-Audit/CTRL-105-Data-Backup": "Complete",
        "FY2025-Q2-Internal-Audit/CTRL-106-Vendor-Management": "In Progress",
        "FY2025-Q2-Internal-Audit/CTRL-107-Physical-Security": "Pending",
        "FY2025-Q2-Internal-Audit/CTRL- BUSINESS-CONTINUITY": "Not Started",
        "FY2025-Q1-SOX-Audit/SOX-201-Financial-Reporting": "Complete",
        "FY2025-Q1-SOX-Audit/SOX-202-General-IT-Controls": "In Progress",
        "FY2025-Q1-SOX-Audit/SOX-203-User-Access-Certification": "Pending"
    },
    "activity_logs": [
        {
            "timestamp": "2026-05-26T10:00:00",
            "action": "UPLOAD_FILE",
            "details": "Uploaded access-review-report-Q2.pdf into CTRL-101-Access-Review",
            "user_email": "rajan@company.com"
        },
        {
            "timestamp": "2026-05-26T10:15:00",
            "action": "CREATE_CONTROL",
            "details": "Created new control folder CTRL-108-Business-Continuity in FY2025-Q2-Internal-Audit",
            "user_email": "rajan@company.com"
        }
    ]
}

def load_data():
    with _lock:
        if not os.path.exists(METADATA_FILE):
            with open(METADATA_FILE, "w") as f:
                json.dump(DEFAULT_SEED, f, indent=2)
            return DEFAULT_SEED
        try:
            with open(METADATA_FILE, "r") as f:
                return json.load(f)
        except Exception:
            return DEFAULT_SEED

def save_data(data):
    with _lock:
        with open(METADATA_FILE, "w") as f:
            json.dump(data, f, indent=2)

def get_audit_meta(audit_id):
    data = load_data()
    return data.get("audit_metadata", {}).get(audit_id, {
        "description": "",
        "assigned_officer": "rajan@company.com",
        "theme": "card-plain"
    })

def set_audit_meta(audit_id, description, assigned_officer, theme="card-plain"):
    data = load_data()
    data.setdefault("audit_metadata", {})[audit_id] = {
        "description": description,
        "assigned_officer": assigned_officer,
        "theme": theme
    }
    save_data(data)

def get_control_status(audit_id, control_id):
    data = load_data()
    key = f"{audit_id}/{control_id}"
    return data.get("control_statuses", {}).get(key, "Not Started")

def set_control_status(audit_id, control_id, status):
    data = load_data()
    key = f"{audit_id}/{control_id}"
    data.setdefault("control_statuses", {})[key] = status
    save_data(data)

def log_activity(action, details, user_email):
    data = load_data()
    log_entry = {
        "timestamp": datetime.datetime.utcnow().isoformat(),
        "action": action,
        "details": details,
        "user_email": user_email
    }
    data.setdefault("activity_logs", []).insert(0, log_entry)  # newest first
    save_data(data)

def get_activity_logs():
    data = load_data()
    return data.get("activity_logs", [])

def get_officers():
    data = load_data()
    return data.get("officers", [])

def get_rcm_evidence_mappings(audit_id, rcm_id):
    data = load_data()
    mappings = data.get("rcm_evidence_mapping", [])
    tgt_audit = audit_id.strip().lower()
    tgt_rcm = rcm_id.strip().lower()
    return [m for m in mappings if str(m.get("audit_id", "")).strip().lower() == tgt_audit and str(m.get("rcm_id", "")).strip().lower() == tgt_rcm]

def set_rcm_evidence_mapping(audit_id, rcm_id, row_number, control_id, evidence_file_name, sharepoint_file_id, shareable_link, uploaded_by, replace_file_id=None):
    data = load_data()
    mappings = data.setdefault("rcm_evidence_mapping", [])
    
    tgt_audit = audit_id.strip().lower()
    tgt_rcm = rcm_id.strip().lower()
    
    # If replace_file_id is provided, find and remove that specific file's mapping
    if replace_file_id:
        existing = next((
            m for m in mappings 
            if str(m.get("audit_id", "")).strip().lower() == tgt_audit 
            and str(m.get("rcm_id", "")).strip().lower() == tgt_rcm 
            and m.get("row_number") == row_number 
            and m.get("sharepoint_file_id") == replace_file_id
        ), None)
        if existing:
            mappings.remove(existing)
            
    entry = {
        "audit_id": audit_id,
        "rcm_id": rcm_id,
        "row_number": row_number,
        "control_id": control_id,
        "evidence_file_name": evidence_file_name,
        "sharepoint_file_id": sharepoint_file_id,
        "shareable_link": shareable_link,
        "uploaded_by": uploaded_by,
        "timestamp": datetime.datetime.utcnow().isoformat()
    }
    
    mappings.append(entry)
    save_data(data)

def delete_rcm_evidence_mapping(audit_id, rcm_id, row_number, sharepoint_file_id=None):
    data = load_data()
    mappings = data.get("rcm_evidence_mapping", [])
    
    tgt_audit = audit_id.strip().lower()
    tgt_rcm = rcm_id.strip().lower()
    
    if sharepoint_file_id:
        filtered = [
            m for m in mappings 
            if not (str(m.get("audit_id", "")).strip().lower() == tgt_audit 
                    and str(m.get("rcm_id", "")).strip().lower() == tgt_rcm 
                    and m.get("row_number") == row_number 
                    and m.get("sharepoint_file_id") == sharepoint_file_id)
        ]
    else:
        filtered = [
            m for m in mappings 
            if not (str(m.get("audit_id", "")).strip().lower() == tgt_audit 
                    and str(m.get("rcm_id", "")).strip().lower() == tgt_rcm 
                    and m.get("row_number") == row_number)
        ]
        
    data["rcm_evidence_mapping"] = filtered
    save_data(data)

def clear_rcm_evidence_mappings(audit_id, rcm_id):
    data = load_data()
    mappings = data.get("rcm_evidence_mapping", [])
    
    tgt_audit = audit_id.strip().lower()
    tgt_rcm = rcm_id.strip().lower()
    
    filtered = [
        m for m in mappings 
        if not (str(m.get("audit_id", "")).strip().lower() == tgt_audit 
                and str(m.get("rcm_id", "")).strip().lower() == tgt_rcm)
    ]
    data["rcm_evidence_mapping"] = filtered
    save_data(data)

def add_officer(name, email, role="Officer"):
    data = load_data()
    officers = data.setdefault("officers", [])
    
    # Check if officer with same email already exists
    normalized_email = email.strip().lower()
    for o in officers:
        if o.get("email", "").strip().lower() == normalized_email:
            return False
            
    # Generate id from name
    import re
    officer_id = re.sub(r'[^a-zA-Z0-9_]', '_', name.strip().lower())
    
    new_officer = {
        "id": officer_id,
        "name": name.strip(),
        "email": normalized_email,
        "role": role
    }
    officers.append(new_officer)
    save_data(data)
    return True

