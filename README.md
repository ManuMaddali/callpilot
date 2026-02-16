# SMBs Agent (Plumber AI Phone Agent)

An AI phone receptionist built specifically for plumbing businesses.

This product answers inbound calls, handles urgent intake, captures dispatch-ready details, and routes outcomes into a structured workflow so plumbing operators do not miss revenue after hours.

---

## Product focus

The current company focus is a single vertical:
- Plumbers

The core product is a voice-first AI front desk that:
- handles inbound calls in real time
- classifies urgency (emergency vs routine)
- gives safe first-step guidance for emergencies
- captures service address, callback number, caller name, and issue summary
- enforces activation gates (`paused`, `test`, `active`)
- supports allowlist-based testing before full activation
- ends calls cleanly with structured summaries

---

## Pivot narrative

This started as a broader multi-workflow SMB suite (reviews, social, and phone).

We intentionally narrowed the go-to-market scope to **Plumber AI phone operations first** because:
- call handling is a direct revenue bottleneck for plumbing businesses
- after-hours miss rate is painful and measurable
- a vertical-first workflow allows tighter reliability and safety controls

The roadmap is now execution-first: prove repeatable plumber outcomes in staging and production before expanding scope.

---

## How the plumber workflow works

1. Business owner receives invite link and activates account.
2. Owner completes plumber setup and activation state.
3. Twilio inbound call hits protected webhook endpoints.
4. Realtime WS auth/gating is enforced before agent acceptance.
5. Agent handles intake and contextual caller questions.
6. Structured job data is persisted for dispatch follow-up.

Guardrails in flow:
- invite-only auth path for plumber onboarding
- signature-validated webhooks
- allowlist + activation controls
- global kill switch
- rate limiting + request/WS gating

---

## Why this is investable now

- Clear ICP and wedge: plumbing front desk automation
- Production-minded architecture with staged rollout discipline
- Security hardening and call-quality iteration informed by live transcripts
- Measurable operational outcomes (captured calls, reduced missed leads, faster intake)

---

## Current state

Actively shipping toward staging then production for the full plumber call funnel:
- frontend activation and dashboard experience
- backend invite/onboarding/activation workflow
- Twilio inbound/status/realtime voice path
- call graph robustness and adversarial safety behavior

---

## Technical foundation (brief)

- Backend: FastAPI + SQLAlchemy + Alembic
- Frontend: Next.js
- Voice + AI: Twilio + OpenAI Realtime
- Infra direction: Railway (backend), Vercel (frontend), isolated staging/prod resources

---

## Operator docs

- `docs/staging-production-rollout.md`
- `docs/plumber-ops-runbook.md`
- `docs/deployment.md`
