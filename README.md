# CallPilot: an AI phone receptionist for plumbing businesses

CallPilot answers a plumber's phone when nobody else can. It talks to the caller in real time, works out whether the job is an emergency, collects what a dispatcher needs (issue, service address, callback number, name), reads it back to confirm, and hands the owner a structured summary.

Plumbers lose revenue on every missed call, and most misses happen after hours or while they're on a job. CallPilot targets that one problem for one vertical, so it can be held to a high bar for reliability and safety.

> **Status:** live on staging with a real Twilio number. Built solo: product, backend, frontend, telephony, and evals. I write most of the code by directing AI coding agents, then review, test, and debug it myself.

---

## What a call looks like

1. A customer calls the plumber's Twilio number.
2. CallPilot greets them with the business name and asks what's going on.
3. If they mention an emergency (flooding, burst pipe, gas smell, sewage backup), it gives safety guidance first, like shutting off the main water valve or leaving the house if they smell gas, then fast-tracks the intake.
4. It collects the issue, the service address, the callback number, and a name, one question at a time, and re-asks naturally if something is unclear.
5. It reads everything back: *"Just to confirm, I've noted a leaking water heater at 123 Main Street, and we'll call you back at four oh four, five five five, one two three four. Does that sound right?"*
6. The owner gets a structured, dispatch-ready job record in the dashboard (an SMS alert is being enabled).

It will not quote prices, promise arrival times, or make anything up about the business. Owner-provided notes and knowledge base text are treated as untrusted data inside the prompt.

---

## Architecture

```mermaid
flowchart LR
    Caller((Caller)) -->|PSTN| Twilio
    Twilio -->|signed webhook| API[FastAPI backend<br/>Railway]
    Twilio <-->|Media Stream<br/>8 kHz audio over WebSocket| Bridge[Realtime bridge]
    Bridge <-->|speech in, text out| OpenAI[OpenAI Realtime<br/>gpt-realtime]
    Bridge -->|reply text| TTS[ElevenLabs<br/>flash v2.5]
    TTS -->|μ-law audio| Bridge
    Bridge --> Graph[PlumberCallGraph<br/>deterministic state machine]
    Graph -->|background extraction<br/>gpt-4o-mini fallback| State[(Call state<br/>Postgres)]
    State --> CallTrace[CallTrace<br/>eval + debugger]
    State --> Dashboard[Owner dashboard<br/>Next.js on Vercel]
    API --> Redis[(Redis<br/>rate limits)]
```

| Layer | Choice | Why |
| --- | --- | --- |
| Telephony | Twilio Voice + Media Streams | Real phone numbers, bidirectional audio over WebSocket, signed webhooks |
| Conversation | OpenAI Realtime (`gpt-realtime`), text output | Low-latency turn-taking and understanding without a separate speech-to-text round trip |
| Voice | ElevenLabs (`eleven_flash_v2_5`, `ulaw_8000`) | More natural voice than built-in options, and it streams in the phone's native audio format |
| Call logic | `PlumberCallGraph`, a deterministic state machine | The model handles conversation; plain code decides what's still missing, what's urgent, and when the call is done. That keeps behavior testable. |
| Backend | FastAPI, SQLAlchemy, Alembic, Postgres, Redis | Async WebSockets and webhooks in one service |
| Frontend | Next.js on Vercel | Owner onboarding, settings, call history, CallTrace |

### Key design decisions

- **LLM for conversation, code for decisions.** The model keeps the conversation natural, but required fields, urgency, and "is this dispatch-ready?" are decided by the call graph. You can't unit-test a vibe, but you can unit-test a state machine.
- **Extraction off the voice path.** Field extraction runs in the background with its own timeout, so a slow model call never adds silence to the caller's experience.
- **Speak only when the caller has actually spoken.** An early bug: replies were dropped because the transcript arrived after the model's response. The gate now uses voice activity as well as transcripts.
- **Speech-friendly readback.** Phone numbers are read in groups, ZIP codes digit by digit, and "St" and "Ave" as full words, so confirmations are actually understandable on a phone line.
- **Isolated environments.** Staging and production have separate Twilio numbers, databases, Redis, and webhooks.

---

## CallTrace: evals and debugging for every call

**Why I built it:** the first live test calls "worked," but I couldn't answer basic questions. Did we capture the address? Where did that 6-second silence come from? Did the model or the code drop the callback number? Reading raw logs for every call doesn't scale, and an AI agent you can't measure isn't one you can safely put in front of a customer's customers.

**What it does:** CallTrace turns every call into one page, `/plumbers/app/calltrace`, with:

- **A timeline** of caller turns, agent turns, and runtime events (first response time, silences, TTS cutoffs, tool calls).
- **Structured extraction:** what the system believes it captured, including issue, urgency, address, callback number, name, and outcome.
- **An automatic evaluation** that checks required fields and scores the call.
- **Failure tags** that make patterns visible across calls:

| Tag | Meaning |
| --- | --- |
| `missing_callback_number`, `missing_address`, `missing_issue_summary`, `missing_urgency` | A required field wasn't captured |
| `slow_first_response` | More than 8 s before the agent's first reply |
| `long_silence` | A gap of more than 45 s in the conversation |
| `tool_failure` | A downstream action failed |
| `incomplete_capture` | The call ended before it was dispatch-ready |
| `unclear_outcome` | The call ended without a clear result |
| `short_call`, `insufficient_data` | Too little conversation to judge, so it isn't counted against the agent |

**Fairness rules matter.** Early versions punished the agent unfairly. A caller who hung up after 10 seconds was flagged for "missing address," and an address that wasn't needed (a pricing question) was still counted as required. The eval now decides per call which fields are *expected* before scoring, so the failure rate reflects real agent mistakes.

**How it's used:** after every batch of test calls, sort by failure tag, open the worst calls, fix the cause, and add the scenario to the test suite (`test_plumber_call_scenarios.py`) so it can't regress. The silence, lost-summary, and readback fixes all started as CallTrace tags.

---

## Deploying with a real plumbing business

Rollout is staged so a business never has a bad first call in front of a real customer.

1. **Invite.** The owner gets an invite-only link. There is no public sign-up.
2. **Configure.** Business name, service area, hours, emergency policy, and notes the agent may use, such as "we don't service commercial buildings."
3. **Test mode with an allowlist.** The line is live but only answers numbers on an allowlist: the owner, their dispatcher, and me. Everyone else hears a polite "this line isn't active yet."
4. **Scripted test calls.** We call with real scenarios: a burst pipe at 2 AM, a routine water heater quote, a caller who rambles, a caller who gives the address before the issue. Each call is reviewed in CallTrace together with the owner.
5. **Fix, then re-run.** Anything tagged gets fixed and re-tested before going live.
6. **Activate.** The line switches to `active`. For the first week, every call gets a CallTrace review and a quick check-in with the owner: "Did the jobs you got look right?"
7. **Monitor.** Failure tags are watched over time, not call by call. A rising `missing_address` rate is a prompt or flow problem, not a one-off.

**Safety switches:**
- Per-business activation states (`paused`, `test`, `active`).
- A global kill switch (`PLUMBER_AI_KILL_SWITCH`) that stops the AI from answering on every line at once.
- Signature-validated Twilio webhooks and an authenticated realtime WebSocket.
- Redis rate limiting on Twilio webhooks, the realtime WebSocket, and invite acceptance.

---

## Testing

104 backend tests, including:

- **Call scenarios:** full conversations through the call graph, such as emergencies, address-first callers, corrections, and pricing questions.
- **Realtime bridge:** GA API event compatibility, the speech gate that prevents dropped replies, and fallback behavior.
- **Security:** webhook signature validation, WebSocket auth, activation gates, allowlists, rate limits, and prompt-injection hardening.
- **Endpoint inventory snapshots,** so a new route can't be exposed without being reviewed.

```bash
cd backend
pip install -e ".[dev]"
USE_SQLITE_FOR_LOCAL=true pytest -q
```

---

## What I'd do next

- **Owner SMS alerts:** finish carrier registration and turn on texts to the owner for every captured job.
- **Model upgrades:** move to `gpt-realtime-2.1` before `gpt-realtime` retires on Jan 20, 2027, and re-run the CallTrace suite on the new model before switching.
- **Noise robustness:** background noise can trigger replies. Add a minimum speech-energy threshold and measure it with a new CallTrace tag.
- **Better name capture** when callers say their name and number in one breath.
- **An arrival-time guard,** so the agent can never imply "someone will be there in an hour."
- **Offline eval set:** replay recorded test calls against every prompt or model change, and ship only if failure rates don't go up.

---

## Repo layout

```
backend/    FastAPI app, realtime bridge, call graph, CallTrace eval, tests
frontend/   Next.js owner dashboard, onboarding, CallTrace UI
docs/       Rollout guide, ops runbook, security checklists
```

Operator docs: [`docs/staging-production-rollout.md`](docs/staging-production-rollout.md), [`docs/plumber-ops-runbook.md`](docs/plumber-ops-runbook.md), [`docs/deployment.md`](docs/deployment.md).
