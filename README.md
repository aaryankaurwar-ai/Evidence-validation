# Complieaze Evidence Manager

Enterprise-grade SharePoint-integrated evidence management system for audit and compliance workflows.

---

# Overview

Complieaze Evidence Manager is a compliance-focused evidence upload and validation platform integrated with Microsoft SharePoint using Microsoft Graph API.

The platform enables:

* Multi-user audit management
* RCM-based evidence uploads
* SharePoint folder automation
* Evidence URL generation
* Real-time upload workflows
* Audit evidence organization
* Future AI/LLM-based evidence validation

---

# Core Features

## SharePoint Integration

* Microsoft Graph API integration
* OAuth2 authentication
* Dynamic folder provisioning
* Evidence uploads/downloads
* Shareable evidence link generation

---

## Audit Session Management

* Create audit sessions dynamically
* Map multiple RCMs to audits
* User-based audit isolation
* Multi-officer support

---

## RCM-Based Workflow

* Interactive Excel RCM rendering
* Evidence uploads against controls
* AP/AQ/AR column mapping
* Row-level evidence assignment

---

## Evidence Management

* Drag-and-drop uploads
* Upload progress tracking
* Rename / move / delete evidence
* Bulk URL generation
* SharePoint synchronization

---

# System Architecture

User
↓
Complieaze Frontend (React)
↓
FastAPI Backend
↓
Microsoft Graph API
↓
SharePoint Storage

---

# SharePoint Folder Structure

Master Folder/
└── Users/
└── {user_email}/
└── {Audit_Session}/
└── {RCM_Name}/
├── RCM_File.xlsx
└── Evidence/
└── uploaded_files

---

# Tech Stack

## Frontend

* React.js
* Axios
* Tailwind CSS

## Backend

* FastAPI
* Python 3.13

## Storage

* Microsoft SharePoint
* Microsoft Graph API

## Parsing

* Pandas
* OpenPyXL

---

# Local Setup Guide

## 1. Clone Repository

```bash
git clone <repo_url>
cd complieaze-evidence-manager
```

---

## 2. Create Virtual Environment

### macOS/Linux

```bash
python3 -m venv venv
source venv/bin/activate
```

### Windows

```bash
python -m venv venv
venv\Scripts\activate
```

---

## 3. Install Dependencies

```bash
pip install -r requirements.txt
```

---

# Environment Variables Setup

Create a `.env` file in the root directory.

Example:

```env
CLIENT_ID=your_client_id
CLIENT_SECRET=your_client_secret
TENANT_ID=your_tenant_id
SITE_ID=your_site_id
SHAREPOINT_DOMAIN=dataeaze97.sharepoint.com
```

---

# Running The Project

## Start Backend

```bash
python3 main.py
```

OR

```bash
uvicorn main:app --reload
```

---

# Project Structure

```text
complieaze-evidence-manager/
│
├── auth/
│   └── auth_handler.py
│
├── config/
│   └── settings.py
│
├── parsers/
│
├── sharepoint/
│   ├── file_download.py
│   ├── file_list.py
│   ├── shared_link_resolver.py
│   ├── site_access.py
│
├── utils/
│   └── cleanup.py
│
├── temp/
├── tests/
│
├── main.py
├── requirements.txt
├── .env.example
├── .gitignore
└── README.md
```

---

# Current Workflow

## Audit Evidence Flow

1. User selects Audit Session
2. User selects RCM
3. Excel RCM opens inside UI
4. User uploads evidence against controls
5. Evidence uploads to SharePoint
6. Shareable link generated
7. Evidence mapped to RCM row
8. Ready for AI validation pipeline

---

# Evidence Change Detection (Backend)

Backend-only feature that detects when an evidence document already uploaded to
SharePoint is later changed, and queues that row for re-validation. Polls
Microsoft Graph `cTag` metadata, writes `pending` jobs to a re-validation queue
in `metadata.json`, and hands the changed-file info to the row-validation
process. See [validation/CHANGE_DETECTION.md](validation/CHANGE_DETECTION.md) for
the full design, hand-off contract, run commands, and FAQ.

---

# Upcoming Features

* LLM Evidence Validation
* Vector Database Integration
* Compliance Scoring
* Auto Evidence Classification
* Admin Monitoring Dashboard
* Audit Analytics

---

# Development Guidelines

## Important Notes

Do NOT commit:

* `.env`
* `venv`
* SharePoint credentials
* downloaded evidence files
* temp folders

---

# Git Workflow

## Create Feature Branch

```bash
git checkout -b feature/feature-name
```

## Push Changes

```bash
git add .
git commit -m "your message"
git push origin feature/feature-name
```

---

# Troubleshooting

## Virtual Environment Issues

Use:

```bash
python3
pip3
```

instead of:

```bash
python
pip
```

if default Python points to older versions.

---

## SharePoint Authentication Errors

Verify:

* CLIENT_ID
* CLIENT_SECRET
* TENANT_ID
* Graph API permissions
* SharePoint site access permissions

---

# Contributors

* Aaryan Kaurwar
* Complieaze Development Team


