# AI Phone Agent Overview

This document captures the current state of the AI Phone Agent experience across the backend (FastAPI) and the frontend (Next.js) so you can quickly understand what exists today and what still needs to be wired up.

---

## Backend (FastAPI)

### Data Model
- `phone_agent_configs` table (see `backend/app/models.py` & Alembic migration `202411190201_add_phone_agent_configs_table.py`).
- One-to-one with each `business`. Columns include language, voice style, greeting/closing text, fallback message, freeform instructions, and JSON serialized `knowledge`.

### Services
- `app/services/phone_agent.py` encapsulates all business logic:
  - `upsert_phone_agent_config` creates or updates the config for a business.
  - `get_phone_agent_config` fetches the saved context.
  - `simulate_phone_answer` assembles a system prompt from business profile, stored knowledge, and the 20 most recent reviews, then calls OpenAI (`gpt-4o-mini`) to answer a caller question.
  - Helper builders format the system prompt and conversation history.
  - Uses `OPENAI_API_KEY` (from env or settings) and gracefully raises if it’s missing.

### API Surface
- Router: `app/routers/phone.py`, registered under `/phone` with `require_phone_feature` to ensure only eligible plans access it.
- Endpoints:
  - `POST /phone/context` – upsert configuration (expects `PhoneAgentConfigCreate`).
  - `GET /phone/context` – read back the config (`PhoneAgentConfigOut`).
  - `POST /phone/simulate` – run the OpenAI-powered simulation (`PhoneSimulateRequest` ➜ `PhoneSimulateResponse`).
- Consistent error handling (404 when config missing, 400 for simulation issues).

### Supporting Schemas
- Defined in `app/schemas/__init__.py`:
  - `PhoneAgentKnowledge` (structured knowledge payload).
  - `PhoneAgentConfigCreate` / `PhoneAgentConfigOut`.
  - `PhoneSimulateRequest` / `PhoneSimulateResponse`.

### Feature Flags & Access Control
- `FEATURE_PHONE_ENABLED` in settings toggles the entire feature.
- `require_phone_feature` ensures the current business subscription (or local override) has phone access.
- All endpoints also require authentication (`get_current_user` + `get_current_business`).

### Missing Pieces / TODOs
- No background jobs or telephony integration yet; everything is synchronous simulation.
- No audit logging, rate limiting, or per-call persistence (call logs/transcripts are placeholders).

---

## Frontend (Next.js)

### Entry Point
- `/pages/phone.tsx` renders the “AI phone agent” workspace.
- Wrapped in `withProtectedPage` so it requires auth.
- Uses `useTenant` + `isFeatureEnabled(subscription, "phone")` to gate access.

### Locked vs. Unlocked States
- If the subscription lacks the phone feature, the page shows a locked card prompting the user to view pricing or return to the dashboard.
- When unlocked, it shows the “workspace” layout: configuration panel, knowledge base placeholder, recent calls, and transcript panel.

### Current UI Behaviour
- All inputs and CTAs are placeholder/disabled (no hooks to backend yet).
- There’s no React state for the phone config, no API calls to `/phone/context`, and no simulation UI hitting `/phone/simulate`.
- The layout is ready for future work but currently static, meant to showcase the intended UX while backend endpoints exist.

### Supporting Components / Hooks
- Reuses global primitives (card layout, buttons) but no dedicated components yet.
- Could later share form pieces with onboarding or business profile flows.

---

## Summary

| Layer     | What Exists Today                                                                 | What’s Missing |
|-----------|------------------------------------------------------------------------------------|----------------|
| Backend   | Full data model, CRUD + simulation endpoints, OpenAI integration, feature gating. | Telephony webhooks, persistence for calls, async workflows. |
| Frontend  | Protected page skeleton with locked state and UI placeholders.                    | Actual forms, knowledge editor, API wiring, simulation UI. |

Next steps typically include wiring the frontend inputs to the `/phone/context` endpoints, building a simulation playground that posts to `/phone/simulate`, and persisting call transcripts once a telephony provider (e.g., Twilio) is integrated.

---

Last updated: 2025-11-25.







