# Dobie's Xmas Proggy

This folder contains the modern replacement for the legacy ASPX/VB/FoxPro
"Dobie's Xmas Proggy". It lives as a module inside the `wicky.tv` app.

- **Live URLs**
  - Gift registry / family home: `https://xmas.wicky.tv`
  - Party join / host display: `https://proggy.wicky.tv`
  - Host TV display: `https://proggy.wicky.tv/display`

- **Knowledge Base documentation**
  - Technical reference: `~/ai/claude-knowledge-base/projects/web/wicky-tv-xmas-proggy-technical.md`
  - Family user guide: `~/ai/claude-knowledge-base/projects/web/wicky-tv-xmas-proggy-user-guide.md`
  - Backlog / design history: `~/ai/claude-knowledge-base/backlog/digital-estate/DE-22-reverse-engineer-and-modernize-xmas-proggy.md`

## Backend source

- `backend/app/models_xmas.py` — SQLAlchemy models
- `backend/app/routers/xmas.py` — API routes (`/api/xmas/*`)
- `backend/app/schemas_xmas.py` — Pydantic schemas
- `backend/app/services/xmas.py` — smart-random draw logic

## Frontend source

- `frontend/src/pages/XmasHome.jsx` — family landing / event list
- `frontend/src/pages/XmasGiftEntry.jsx` — add/edit gifts
- `frontend/src/pages/XmasAdmin.jsx` — admin dashboard
- `frontend/src/pages/XmasHost.jsx` — host TV display
- `frontend/src/pages/XmasJoin.jsx` — guest / phone join
- `frontend/src/pages/XmasDadMode.jsx` — retro ASCII roll animation
- `frontend/src/pages/XmasUnwrapped.jsx` — post-party recap
- `frontend/src/components/XmasGuide.jsx` — help modal
- `frontend/src/xmasDadFont.js` — block ASCII font

## Scripts

- `scripts/import_xmas_dbfs.py` — one-time legacy DBF import
- `scripts/seed_xmas_users.py` — seed roster users with PINs
- `scripts/duplicate_xmas_event.py` — clone an event for testing
- `scripts/migrate_xmas_*.py` — assorted schema migrations
