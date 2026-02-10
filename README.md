# VFX Shot Logger

On-set VFX shot logging with equipment management and smart focal length constraints.

## Quick Start

```bash
# Start both servers
./start-dev.sh

# Or manually:
./.venv/bin/python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000 &
cd frontend && python3 -m http.server 3000 &
```

```powershell
# Start both servers (PowerShell)
.\start-dev.ps1

# Or manually (Windows):
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
cd frontend
.\.venv\Scripts\python -m http.server 3000
```

- **App**: http://localhost:3000
- **API Docs**: http://localhost:8000/docs

## Features

- **Shot Logging** — Sequence/number tracking, camera & lens data, physical measurements, reference objects, notes
- **Equipment Management** — Project-scoped cameras and lenses with prime/zoom support
- **Smart Focal Length** — Prime lenses lock to fixed value; zoom lenses constrain to defined range
- **Responsive UI** — Modal forms, tab navigation (Shots | Gear), search, session persistence

## Project Structure

```
├── main.py              # FastAPI endpoints
├── models.py            # SQLAlchemy database models
├── schemas.py           # Pydantic validation schemas
├── database.py          # Database connection setup
├── start-dev.sh         # Development startup script
├── test-servers.sh      # Server health check
├── shell.nix            # Nix development environment
└── frontend/
    ├── index.html       # Application markup & modals
    ├── main.js          # Client-side logic
    └── style.css        # Styling
```

## Architecture

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Frontend | Vanilla JS, HTML, CSS | UI with zero dependencies |
| Backend | FastAPI + Uvicorn | REST API with auto-generated docs |
| Database | SQLite + SQLAlchemy | Local data persistence |

### Database Schema

```
Project (1) ──→ (Many) Shot
         ├──→ (Many) Camera
         └──→ (Many) Lens
```

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/projects/` | Create project |
| `GET` | `/projects/` | List projects |
| `GET` | `/projects/{id}` | Get project with shots |
| `PUT` | `/projects/{id}` | Update project |
| `DELETE` | `/projects/{id}` | Delete project (cascades) |
| `POST` | `/projects/{id}/cameras/` | Create camera |
| `GET` | `/projects/{id}/cameras/` | List project cameras |
| `PUT` | `/cameras/{id}` | Update camera |
| `DELETE` | `/cameras/{id}` | Delete camera |
| `POST` | `/projects/{id}/lenses/` | Create lens |
| `GET` | `/projects/{id}/lenses/` | List project lenses |
| `PUT` | `/lenses/{id}` | Update lens |
| `DELETE` | `/lenses/{id}` | Delete lens |
| `POST` | `/projects/{id}/shots/` | Create shot |
| `GET` | `/projects/{id}/shots/` | List project shots |
| `GET` | `/shots/{id}` | Get shot |
| `PUT` | `/shots/{id}` | Update shot |
| `DELETE` | `/shots/{id}` | Delete shot |
| `GET` | `/projects/{id}/shots/search/{term}` | Search shots |

## Workflow

1. **Create a Project** — Name and optional description
2. **Add Equipment** (Gear tab) — Cameras and lenses (prime or zoom)
3. **Log Shots** (+ Add Shot) — Select equipment from dropdowns; focal length auto-constrains
4. **Edit & Manage** — Click any shot card to edit; search to filter

## Troubleshooting

| Problem | Fix |
|---------|-----|
| API not responding | `ps aux \| grep uvicorn` — restart if needed |
| Frontend won't load | `ps aux \| grep "http.server"` — restart if needed |
| Port already in use | `lsof -i :8000` or `lsof -i :3000` then `kill -9 <PID>` |
| Empty dropdowns | Add equipment in Gear tab first, then refresh |

## Documentation

See [`docs/`](docs/) for detailed guides:

- [Getting Started](docs/getting-started.md) — First-time setup and basic workflow
- [Architecture](docs/architecture.md) — How the backend is built
- [API Endpoints](docs/api-endpoints.md) — Complete endpoint reference with examples
- [Adding Fields](docs/adding-fields.md) — How to extend the data model
- [Concepts](docs/concepts.md) — Models vs Schemas, what is an API

## Contributing

1. **Add a field**: Update `models.py` → `schemas.py` (3 places) → delete `vfx_data.db`
2. **Add an endpoint**: Update `main.py`
3. **Change the UI**: Update files in `frontend/`

## Data & Backups

All data is stored locally in `vfx_data.db` (SQLite). No external servers.

```bash
cp vfx_data.db vfx_data.db.backup.$(date +%Y%m%d)
```
