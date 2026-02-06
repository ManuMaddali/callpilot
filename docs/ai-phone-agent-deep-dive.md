AI Phone Agent Deep Dive (Plumber Vertical)
===========================================

This document is a technical and functional deep dive of the plumber AI phone
agent. It explains the full call pipeline, state machine, data persistence,
logging, and how to integrate SMS notifications for owners.

If you are looking for code, see these primary files:
- `backend/app/routers/phone_twilio.py`
- `backend/app/routers/phone_realtime_ws.py`
- `backend/app/services/openai_realtime_phone.py`
- `backend/app/services/call_graph/plumber_graph.py`
- `backend/app/services/verticals/plumber.py`
- `backend/app/services/call_state/*`
- `backend/app/services/call_repository.py`
- `backend/app/services/conversation_transcript.py`
- `backend/app/models.py`


1) High-Level Architecture
--------------------------

The plumber phone agent is a realtime voice system with two main halves:

1. Telephony layer (Twilio):
   - Inbound call hits `/api/phone/twilio/inbound`
   - TwiML returns `<Connect><Stream>` to a realtime WebSocket
   - Twilio sends inbound audio frames to our WS endpoint

2. AI realtime layer (OpenAI Realtime + Call Graph):
   - The WS endpoint (`/api/phone/realtime/ws/{call_id}`) loads business config
   - `PhoneRealtimeBridge` connects to OpenAI Realtime API
   - The call graph (`PlumberCallGraph`) decides the next question and tool calls


2) Inbound Call Pipeline (Exact Flow)
-------------------------------------

Step-by-step, end-to-end:

1) Twilio inbound webhook
   - Endpoint: `POST /api/phone/twilio/inbound`
   - File: `backend/app/routers/phone_twilio.py`
   - It validates Twilio signature, maps the Twilio number to a Business and
     PhoneAgentConfig, and creates/updates a `PhoneCall` DB row.
   - It returns TwiML with a WebSocket Stream URL:
     - `wss://<backend>/api/phone/realtime/ws/{call_id}`

2) Twilio Media Stream connects
   - Endpoint: `/api/phone/realtime/ws/{call_id}`
   - File: `backend/app/routers/phone_realtime_ws.py`
   - Loads business, agent config, and knowledge base entries (KB).
   - Builds system prompt via `build_system_prompt_for_call(...)`.
   - Creates `PhoneRealtimeBridge` with call context and starts `run()`.

3) PhoneRealtimeBridge starts bidirectional streaming
   - File: `backend/app/services/openai_realtime_phone.py`
   - `PhoneRealtimeBridge.run()` creates two async loops:
     - Twilio -> OpenAI: push inbound audio frames to OpenAI Realtime
     - OpenAI -> Twilio: stream generated audio responses back to caller

4) Real-time turn handling (per caller utterance)
   - OpenAI detects speech boundaries and returns transcripts
   - `PhoneRealtimeBridge._handle_plumber_turn()` runs
   - This calls `PlumberCallGraph.step(...)`, which:
     - Extracts structured fields (issue, address, phone, availability)
     - Updates call state
     - Computes missing fields
     - Returns next question + tool actions

5) Tools and persistence
   - Tool actions (e.g., `save_job_intake`, `create_service_request`) are executed
     by `PlumberProfile.handle_tool_call(...)` in
     `backend/app/services/verticals/plumber.py`
   - Call state patches are persisted via `update_call_state(...)` in
     `backend/app/services/call_repository.py`
   - Tool events are persisted via `append_tool_event(...)`

6) Call ends and final summary
   - On call end, the graph finalizes with `finalize(...)`
   - Summary stored in `PhoneCall.summary` + `metadata_json.final_summary`
   - `metadata_json.sms_payload` is stored (currently not sent)


3) Realtime Audio Pipeline Details
----------------------------------

Key mechanics (OpenAI Realtime + Twilio media):

- Twilio sends audio as 8kHz G.711 u-law frames.
- `PhoneRealtimeBridge` buffers, converts as needed, and forwards to OpenAI.
- OpenAI Realtime returns:
  - Audio response deltas
  - Text response deltas (optional)
  - Transcription events for caller speech

Key timing constants in `openai_realtime_phone.py`:
- `UTTERANCE_END_SILENCE_MS`: silence threshold for finalizing turns
- `MAX_RESPONSE_DURATION_MS` / `MAX_TURN_OPEN_MS` for safety caps


4) Plumber Call Graph (State Machine)
-------------------------------------

Main file: `backend/app/services/call_graph/plumber_graph.py`

The call graph is a state machine that:
- Extracts structured fields from each caller turn
- Tracks missing required fields
- Decides the next question
- Triggers tool calls when ready

Key flow:
- `PlumberCallGraph.step(turn_text, state, business_open, timezone)`
  1. Extract fields (fast regex / fallback, with LLM optional)
  2. Merge into `CallState`
  3. Determine urgency and missing required fields
  4. Ask next question or confirm details
  5. Trigger tool actions if dispatch-ready

Required fields:
- Emergency minimum: `issue_summary`, `service_address`, `callback_number`
- Routine: issue, address (or ZIP), callback, availability

Emergency logic:
- Keyword detection: leak, flood, burst pipe, water everywhere, etc.
- Immediate safety guidance is given
- Once minimum fields exist, it calls:
  - `save_job_intake`
  - `create_service_request`


5) State Model (What is tracked)
--------------------------------

Primary model: `CallState` in `backend/app/services/call_state/schema.py`

Key fields:
- Identity: `caller_name`, `callback_number`
- Address: `service_address` (street/city/state/zip), `address_freeform`
- Issue: `issue_summary`, `issue_details`, `symptoms_tags`
- Urgency: `urgency`, `emergency_triggers_detected`
- Scheduling: `availability_window`
- Progress: `missing_fields`, `dispatch_ready`, `last_confirmed_summary`
- Tools: `tool_events`

Persistence:
- `backend/app/services/call_repository.py` maps state into
  `PhoneCall` columns for reporting and filters.


6) Logging and Transcripts
--------------------------

Two log streams:

1) JSONL event log (low-level, per call)
   - `logs/phone_calls/{call_id}.jsonl`
   - Written by `log_call_event(...)` in `openai_realtime_phone.py`
   - Captures timing, audio events, transcript deltas, tool results

2) Human-readable conversation log
   - `logs/conversations/<timestamp>__call_<call_id>.log`
   - Written by `ConversationTranscriptRecorder`
   - Deduplicates repeated agent lines within 5 seconds


7) Tool Actions (Service Request + Job Intake)
----------------------------------------------

Tool calls are handled by `PlumberProfile`:
- `create_service_request`: stores structured service request payload in
  `PhoneCall.metadata_json["service_request"]`
- `save_job_intake`: stores emergency job intake payload in
  `PhoneCall.metadata_json["job_intake"]`

Payloads are built by the call graph:
- `_build_service_request_payload()` for routine/same-day
- `_build_job_intake_payload()` for emergency


8) Current Phone Pipeline (Today)
---------------------------------

Today, the phone pipeline is:

1) Twilio inbound webhook
2) WebSocket stream to realtime bridge
3) OpenAI Realtime transcription and audio responses
4) Plumber call graph (state machine)
5) Service request tool calls saved into PhoneCall metadata
6) Conversation logs + JSONL logs
7) Final summary stored in DB

SMS is NOT sent today. The system only stores an `sms_payload` in
`PhoneCall.metadata_json`:

```
metadata["sms_payload"] = {
  "to": "<caller callback number>",
  "body": "<final sms summary>"
}
```


9) SMS Integration (Owner Notification)
---------------------------------------

Goal: send the business owner a text message when a call is finalized. The message should include:
- Summary
- Caller name
- Callback number
- Service address

Suggested integration point (cleanest):

Option A: Send on service request creation
- Place SMS send inside `PlumberProfile._handle_create_service_request`
- At that moment, you have all core fields and a confirmed summary

Option B: Send after call finalization
- Place SMS send after `_finalize_call_graph(...)` in
  `openai_realtime_phone.py` once `final_summary` exists
- This is best if you want a single summary after full call completion

Recommended approach:
- Send from Option A (service request creation), because the owner wants
  near-real-time notifications.
- Optionally send a second "final" SMS after call end if you want a recap.

Implementation plan:

1) Add owner SMS fields to PhoneAgentConfig
   - Example fields:
     - `owner_sms_number`
     - `sms_enabled` boolean

2) Create a small SMS service
   - `backend/app/services/sms_notifications.py`
   - Use Twilio client (already imported in `openai_realtime_phone.py`)
   - Function: `send_owner_sms(owner_number, message_body)`

3) Build the SMS body from call state
   - Example body:
     "New service request: Burst pipe. Alex Rivera, 229-555-0101.
      123 Boggs Ln, Lilburn GA 30047. Urgency: emergency."

4) Trigger SMS when a service request is created
   - In `PlumberProfile._handle_create_service_request`, after writing metadata:
     - Build message from the stored payload
     - Call `send_owner_sms(...)`

5) Add tracking
   - Store SMS send result in `PhoneCall.metadata_json["sms_owner_status"]`

Pseudo-code:

```
if agent_config.sms_enabled and agent_config.owner_sms_number:
    message = build_owner_sms(call.metadata_json["service_request"])
    send_owner_sms(agent_config.owner_sms_number, message)
```


10) Summary of Key Data Artifacts
---------------------------------

DB:
- `PhoneCall`: core state, address, urgency, summary
- `PhoneTranscript`: final transcript & analysis (if enabled)

Files:
- `logs/phone_calls/{call_id}.jsonl`: raw events
- `logs/conversations/*.log`: human-readable call transcript

Metadata:
- `PhoneCall.metadata_json["service_request"]`
- `PhoneCall.metadata_json["job_intake"]`
- `PhoneCall.metadata_json["final_summary"]`
- `PhoneCall.metadata_json["sms_payload"]`


11) Known Behavior / Constraints
--------------------------------

- Address is confirmed before dispatch in routine calls
- Emergency flow bypasses full confirmation to speed dispatch
- Call graph defaults to a fast regex extractor unless LLM is necessary
- Repeated agent lines are suppressed in conversation logs


12) What "Everything" Means in Practice
---------------------------------------

This agent is a realtime voice pipeline with:
- Inbound call + Twilio media streaming
- Realtime transcription + response generation via OpenAI
- A deterministic state machine for intake
- Structured persistence into DB and metadata
- Post-call summary generation
- Optional handoff channel (SMS, webhook, email) once you wire it

If you want an actual SMS sending implementation, I can add the service,
database field, and trigger in the plumber profile with one follow-up.
