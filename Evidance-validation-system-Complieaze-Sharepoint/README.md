# Evidence Validation System (EVS)

AI-powered audit evidence validation platform that compares "Suggestive Test Performed" descriptions against linked Google Drive evidence documents using GPT-4o.

## Prerequisites

- [Miniconda](https://docs.conda.io/en/latest/miniconda.html) or Anaconda (manages Python 3.12 + Node 20 automatically)
- PostgreSQL 15+ with an `evs_user` user and `evs_db` database
- Microsoft Azure AD application (for SSO)
- OpenAI API key (or Azure OpenAI)

## Project Structure

```
Evidence_validation_system/
├── backend/          # Flask API
│   ├── app/
│   │   ├── models/   # SQLAlchemy ORM models
│   │   ├── routes/   # API blueprints
│   │   ├── services/ # Business logic
│   │   └── utils/    # Decorators, helpers
│   ├── uploads/      # File storage (gitignored)
│   ├── .env          # Environment variables
│   ├── requirements.txt
│   ├── run.py
│   └── setup_db.py
└── frontend/         # React + Vite + Tailwind
    └── src/
        ├── api/      # Axios API clients
        ├── components/
        ├── hooks/
        ├── pages/
        └── types/
```

## Setup

### 1. Create the Conda Environment

All Python and Node.js dependencies are captured in `environment.yml`. This keeps the project fully isolated from other projects on your machine.

```bash
# Create the environment (first time only)
conda env create -f environment.yml

# Activate it
conda activate evidence-validation-system

# To update an existing environment after pulling changes:
conda env update -f environment.yml --prune
```

> **Note:** If you don't have conda, install [Miniconda](https://docs.conda.io/en/latest/miniconda.html) first.

### 2. PostgreSQL Database

```bash
# Connect as postgres superuser and run:
CREATE USER evs_user WITH PASSWORD 'EVS2026secure';
CREATE DATABASE evs_db OWNER evs_user;
\c evs_db
CREATE SCHEMA evs AUTHORIZATION evs_user;
GRANT ALL ON SCHEMA evs TO evs_user;
```

### 3. Backend

```bash
# Make sure the conda env is active
conda activate evidence-validation-system

cd backend

# Copy the environment template and fill in your values
cp .env.example .env
# Edit .env and set:
# - DATABASE_URL
# - MICROSOFT_CLIENT_ID, CLIENT_SECRET, TENANT_ID
# - GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
# - OPENAI_API_KEY / AZURE_OPENAI_ENDPOINT
# - MAIL_USERNAME, MAIL_PASSWORD, MAIL_SENDER
# - FRONTEND_URL

# Initialize database and create admin user:
python setup_db.py --admin-email ketkibhale07@gmail.com --admin-name "Admin User"

# Run development server:
FLASK_APP=run.py flask run --port=5000
```

### 4. Frontend

The conda environment includes Node.js, so no separate Node installation is needed.

```bash
cd frontend
npm install
npm run dev      # Development on http://localhost:3000
npm run build    # Production build
```

## First Login Flow

1. Admin logs in at `http://localhost:3000/login` via Microsoft SSO
2. Admin invites users at `/admin/users` → "Invite User"
3. Users receive email with invitation link
4. Users click link → `/accept-invitation?token=...` → enter name → activate account
5. Users login via Microsoft SSO (same email as invitation)

## Application Flow

### User Flow
1. `/dashboard` — overview stats and recent sessions
2. `/upload` — drag & drop .xlsx RCM file
3. `/sessions/:id` — 3-phase workflow:
   - **Phase 1**: Parse → extracts "Suggestive Test Performed" + "Evidence" columns
   - **Phase 2**: Link Check → checks Google Drive URL accessibility, allows editing
   - **Phase 3**: AI Validation → GPT-4o compares test description vs evidence content

### Admin Flow
- `/admin/sessions` — view all sessions from all users
- `/admin/users` — manage users, send invitations

## API Endpoints

| Route | Description |
|-------|-------------|
| `POST /auth/microsoft/login` | Get Microsoft OAuth URL |
| `GET /auth/microsoft/callback` | OAuth callback, returns JWT |
| `POST /auth/accept-invitation` | Activate account from invitation |
| `GET /admin/users` | List all users (admin) |
| `POST /admin/users/invite` | Send invitation email |
| `GET /admin/sessions` | All sessions (admin) |
| `POST /upload/rcm` | Upload .xlsx file |
| `GET /upload/sessions/:id/rows` | Get parsed rows |
| `POST /upload/sessions/:id/check-links` | Start link accessibility check |
| `PUT /upload/rows/:id` | Edit evidence link |
| `POST /validation/sessions/:id/start` | Start AI validation |
| `GET /validation/sessions/:id/status` | Polling validation progress |
| `GET /report/sessions/:id/pdf` | Download PDF report |

## Environment Variables

```env
SECRET_KEY=...                    # Flask + JWT secret
DATABASE_URL=postgresql://...     # PostgreSQL connection
MICROSOFT_CLIENT_ID=...           # Azure AD app client ID
MICROSOFT_CLIENT_SECRET=...       # Azure AD app secret
MICROSOFT_TENANT_ID=...           # Azure AD tenant ID
OPENAI_API_KEY=...                # OpenAI API key
OPENAI_MODEL=gpt-4o               # Model name
FRONTEND_URL=http://localhost:3000
MAIL_SERVER=smtp.gmail.com        # Email for invitations
MAIL_USERNAME=...
MAIL_PASSWORD=...
```

## Microsoft Azure AD Setup

In your Azure portal app registration:
- Redirect URI: `http://localhost:5000/auth/microsoft/callback`
- API permissions: `User.Read` (Microsoft Graph)

## Excel File Format

The system expects RCM Excel files with:
- Header row containing "Suggestive Test Performed" and "Evidence" columns
- Row structure: section headers → column headers → description row → data rows
- Data rows may have merged/repeated context (Process, Sub Process) carried forward
